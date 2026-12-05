import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { MAX_ATTACHMENT_BYTES } from '../../../shared/conversations'
import { rasterArtifactMime } from './artifactService'
import type { StreamOptions } from './AIProvider'
import type { ThreadItem } from './codexProtocol/v2/ThreadItem'

type CodexImage = Extract<ThreadItem, { type: 'imageGeneration' }>
export const codexImageUnavailable = 'Athena could not retrieve or save this Codex image.'

export function isCompletedCodexImage(item: ThreadItem): item is CodexImage {
  return item.type === 'imageGeneration' && item.status === 'completed' && !item.failure
}

function inlineImage(item: CodexImage): Buffer | undefined {
  if (!('result' in item) || typeof item.result !== 'string' || item.result.length > 4 * Math.ceil(MAX_ATTACHMENT_BYTES / 3) + 64) return
  const base64 = item.result.trim().replace(/^data:image\/(?:png|jpeg|webp|gif);base64,/i, '')
  if (!base64 || base64.length % 4 === 1 || !/^[a-z0-9+/]+={0,2}$/i.test(base64)) return
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.length <= MAX_ATTACHMENT_BYTES && rasterArtifactMime(bytes)) return bytes
}

async function savedImage(path: string, threadId: string, signal?: AbortSignal): Promise<Buffer | undefined> {
  if (!isAbsolute(path) || !/^[a-z\d_-]{1,128}$/i.test(threadId) || !/\.(?:png|jpe?g|webp|gif)$/i.test(path)) return
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex')
  const root = await realpath(resolve(codexHome, 'generated_images'))
  const threadRoot = join(root, threadId)
  // The provider's receipt can contain an arbitrary path. Accept only this
  // thread's generated-image directory and refuse a symlink at either entry.
  if (await realpath(dirname(path)) !== threadRoot) return
  const target = join(threadRoot, basename(path))
  const file = await open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const before = await file.stat()
    if (!before.isFile() || !before.size || before.size > MAX_ATTACHMENT_BYTES) return
    const bytes = Buffer.alloc(before.size + 1)
    let read = 0
    while (read < bytes.length) {
      signal?.throwIfAborted()
      const { bytesRead } = await file.read(bytes, read, bytes.length - read, read)
      if (!bytesRead) break
      read += bytesRead
    }
    const after = await lstat(target)
    if (await realpath(threadRoot) !== threadRoot || !after.isFile() || before.dev !== after.dev ||
        before.ino !== after.ino || before.mtimeMs !== after.mtimeMs || before.size !== after.size || read !== before.size) return
    return bytes.subarray(0, read)
  } finally { await file.close() }
}

export async function importCodexImage(item: CodexImage, threadId: string, store: StreamOptions['storeArtifact'], signal?: AbortSignal) {
  if (!store || signal?.aborted) return
  try {
    const bytes = inlineImage(item) ?? (item.savedPath && await savedImage(item.savedPath, threadId, signal))
    const mimeType = bytes && rasterArtifactMime(bytes)
    if (!bytes || !mimeType || signal?.aborted) return
    const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1]
    return await store({ name: 'Generated image.' + extension, mimeType, bytes, provider: 'codex-subscription' })
  } catch {
    // A missing file, invalid receipt, or storage failure must not lose the turn text.
    return
  }
}
