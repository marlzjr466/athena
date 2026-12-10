import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { open, stat, statfs } from 'node:fs/promises'
import { dirname } from 'node:path'
import { modelFileSchema, repoSchema, type DownloadModel } from '../../../shared/managedLocal'

export async function fileHash(path: string, signal?: AbortSignal) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path, { signal })) hash.update(bytes)
  return hash.digest('hex')
}
export async function freeDisk(path: string) {
  const disk = await statfs(path)
  return disk.bavail * disk.bsize
}
export async function lookupModels(repo: string, token?: string, revision?: string): Promise<DownloadModel[]> {
  repoSchema.parse(repo)
  if (revision && !/^[0-9a-f]{40}$/.test(revision)) throw new Error('Invalid repository revision.')
  const response = await fetch(
    'https://huggingface.co/api/models/' + repo + (revision ? '/revision/' + revision : '') + '?blobs=true',
    {
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: token ? { Authorization: 'Bearer ' + token } : {},
    }
  )
  if (!response.ok)
    throw new Error(
      'Repository unavailable (HTTP ' +
        response.status +
        '). For gated models, obtain access on Hugging Face and configure a read token.'
    )
  const data = (await response.json()) as {
    sha: string
    cardData?: { license?: string }
    gguf?: { context_length?: number; total?: number }
    siblings?: Array<{ rfilename: string; lfs?: { sha256: string; size: number } }>
  }
  if (!/^[0-9a-f]{40}$/.test(data.sha)) throw new Error('This repository has no verified revision.')
  const files = data.siblings ?? []
  return files
    .flatMap((entry) => {
      const file = entry.rfilename
      if (
        !modelFileSchema.safeParse(file).success ||
        /mmproj|eagle3|mtp[-_.]/i.test(file) ||
        !entry.lfs ||
        !/^[a-f0-9]{64}$/.test(entry.lfs.sha256) ||
        !Number.isSafeInteger(entry.lfs.size) ||
        entry.lfs.size <= 0
      )
        return []
      const quantization =
        file.match(/(?:^|[-_.])((?:I?Q\d[\w-]*?|BF16|F16|F32|MXFP4))\.gguf$/i)?.[1]?.toUpperCase() ?? 'See model card'
      return [
        {
          repo,
          revision: data.sha,
          file,
          sha256: entry.lfs.sha256,
          bytes: entry.lfs.size,
          license: typeof data.cardData?.license === 'string' ? data.cardData.license : 'See repository license',
          label: file
            .split('/')
            .pop()!
            .replace(/\.gguf$/i, ''),
          quantization,
          parameters: data.gguf?.total ?? 0,
          context: data.gguf?.context_length ?? 0,
          reasoning: false,
          projector: files.some((x) => /mmproj.*\.gguf$/i.test(x.rfilename)),
        },
      ]
    })
    .slice(0, 500)
}

export async function downloadGguf(
  model: DownloadModel,
  path: string,
  token: string | undefined,
  signal: AbortSignal,
  progress: (bytes: number, speed: number) => void
) {
  let offset = (await stat(path).catch(() => null))?.size ?? 0
  if (offset > model.bytes) throw new Error('Invalid partial file. Cancel this transfer and download again.')
  if ((await freeDisk(dirname(path))) < model.bytes - offset + 64 * 1024 ** 2)
    throw new Error('There is insufficient disk space for this model.')
  if (offset === model.bytes) return
  let url = new URL(
    'https://huggingface.co/' +
      model.repo +
      '/resolve/' +
      model.revision +
      '/' +
      model.file.split('/').map(encodeURIComponent).join('/')
  )
  let response: Response
  for (let redirects = 0; ; redirects++) {
    signal.throwIfAborted()
    const headers: Record<string, string> = {}
    if (offset) headers.Range = 'bytes=' + offset + '-'
    if (token && url.origin === 'https://huggingface.co') headers.Authorization = 'Bearer ' + token
    response = await fetch(url, { headers, signal, redirect: 'manual' })
    if (![301, 302, 303, 307, 308].includes(response.status)) break
    await response.body?.cancel()
    const location = response.headers.get('location')
    if (!location || redirects >= 6) throw new Error('The model repository returned an invalid download redirect.')
    url = new URL(location, url)
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !/(^|\.)(huggingface\.co|hf\.co|xethub\.com)$/.test(url.hostname)
    )
      throw new Error('The repository redirected outside Hugging Face storage.')
  }
  if (!response.ok || !response.body)
    throw new Error('Model download failed (HTTP ' + response.status + '). Check the connection and repository access.')
  if (response.status === 206) {
    const range = response.headers.get('content-range')
    if (range !== 'bytes ' + offset + '-' + (model.bytes - 1) + '/' + model.bytes) {
      await response.body.cancel()
      throw new Error('The server returned an unexpected byte range.')
    }
  } else if (response.status === 200) offset = 0
  else {
    await response.body.cancel()
    throw new Error('The server did not return the model file.')
  }
  const output = await open(path, offset ? 'a' : 'w', 0o600)
  let completed = offset,
    last = 0
  const started = Date.now()
  try {
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      signal.throwIfAborted()
      if (completed + chunk.byteLength > model.bytes) throw new Error('The repository exceeded the verified file size.')
      await output.writeFile(chunk)
      completed += chunk.byteLength
      if (Date.now() - last > 200) {
        last = Date.now()
        progress(completed, ((completed - offset) * 1000) / Math.max(1, last - started))
      }
    }
    if (completed !== model.bytes)
      throw new Error('The transfer was interrupted. Resume to download the remaining bytes.')
    await output.sync()
    progress(completed, 0)
  } finally {
    await output.close()
  }
}
