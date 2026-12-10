import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const run = promisify(execFile)
const release = 'b12774'
const assets = {
  'darwin-arm64': ['macos-arm64.tar.gz', '70311c4751ed3221e63f47769327dd088d7400f76dcfb81c66ec843db165814d'],
  'win32-x64': ['win-vulkan-x64.zip', 'd29a16265d26ef7598209caaf1a544cbfa6abe2858c24b0ce4ae6bff87a76f22'],
}
const windowsCpu = ['win-cpu-x64.zip', '44b70b20f3374eec3d16a002beceefef33cc3565678caeb3eea5f6cacba61836']

async function sha(path) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  return hash.digest('hex')
}

async function verifiedArchive(asset) {
  const name = 'llama-' + release + '-bin-' + asset[0]
  const cache = join(tmpdir(), 'athena-llama-archives')
  await mkdir(cache, { recursive: true })
  const archive = join(cache, name)
  if ((await sha(archive).catch(() => '')) !== asset[1]) {
    const temp = await mkdtemp(join(cache, 'download-'))
    try {
      const file = join(temp, name)
      await run(process.platform === 'win32' ? 'curl.exe' : 'curl', [
        '--fail',
        '--location',
        '--retry',
        '3',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '--output',
        file,
        'https://github.com/ggml-org/llama.cpp/releases/download/' + release + '/' + name,
      ])
      if ((await sha(file)) !== asset[1]) throw new Error('llama.cpp archive integrity check failed.')
      await rename(file, archive)
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  }
  return archive
}

async function extractRuntime(archive, bundle, unpack, server) {
  await Promise.all([mkdir(unpack), mkdir(bundle)])
  await run('tar', ['-xf', archive, '-C', unpack])
  for (const file of await readdir(unpack, { recursive: true })) {
    const base = basename(file)
    if (base === server || /^(LICENSE|COPYING)/i.test(base) || /\.(dll|dylib|metal|metallib)$/i.test(base)) {
      await cp(join(unpack, file), join(bundle, base), { verbatimSymlinks: true })
    }
  }
  await access(join(bundle, server))
}

// Athena updates the verified native executables together with the signed app.
export async function prepareLlama(target, root = process.cwd()) {
  const asset = assets[target]
  if (!asset) throw new Error('Unsupported llama.cpp target ' + target)
  const windows = target === 'win32-x64'
  const archive = await verifiedArchive(asset)
  const parent = join(root, 'build', 'llama-runtime')
  await mkdir(parent, { recursive: true })
  const staging = await mkdtemp(join(parent, 'stage-'))
  const output = join(parent, target)
  try {
    const bundle = join(staging, 'runtime')
    const server = windows ? 'llama-server.exe' : 'llama-server'
    await extractRuntime(archive, bundle, join(staging, 'archive'), server)
    if (windows)
      await extractRuntime(await verifiedArchive(windowsCpu), join(bundle, 'cpu'), join(staging, 'cpu-archive'), server)
    await writeFile(
      join(bundle, 'manifest.json'),
      JSON.stringify({
        release,
        target,
        archiveSha256: asset[1],
        ...(windows ? { cpuArchiveSha256: windowsCpu[1] } : {}),
      })
    )
    // Only generated staging output is replaced. Packaged or running apps
    // never reference this build directory.
    await rm(output, { recursive: true, force: true })
    await rename(bundle, output)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
  console.log('Verified llama.cpp ' + release + ' for ' + target)
}
if (import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await prepareLlama(process.platform + '-' + process.arch)
