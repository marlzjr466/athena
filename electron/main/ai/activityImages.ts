import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { AgentActivity } from '../../../shared/agent'
import { MAX_ATTACHMENT_BYTES } from '../../../shared/conversations'
import { rasterArtifactMime } from './artifactService'
import { protectedMacPath, sensitivePath } from './workspaceService'

export function isViewedImage(tool: string): boolean {
  return tool === 'codex.imageView' || tool === 'view_image'
}

/** Tool receipts confer no file access. The source must still be inside a currently granted root. */
export async function readViewedImage(path: string, cwd: string | undefined, roots: string[], signal?: AbortSignal) {
  if (!/\.(?:png|jpe?g|webp|gif)$/i.test(path) || /[\\\0]/.test(path) || path.split('/').includes('..')) return
  if (!isAbsolute(path) && !cwd) return
  const target = resolve(cwd ?? '/', path)
  if (!roots.some(root => {
    const child = relative(root, target)
    return child && child !== '..' && !child.startsWith('..' + sep) && !isAbsolute(child) &&
      !sensitivePath(child) && !protectedMacPath(target) && !sensitivePath(target)
  })) return
  try {
    if (await realpath(target) !== target) return
    const file = await open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const before = await file.stat()
      if (!before.isFile() || before.size < 1 || before.size > MAX_ATTACHMENT_BYTES) return
      const bytes = Buffer.alloc(before.size + 1)
      let offset = 0
      while (offset < bytes.length) {
        signal?.throwIfAborted()
        const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset)
        if (!bytesRead) break
        offset += bytesRead
      }
      const after = await lstat(target)
      if (offset !== before.size || !after.isFile() || before.ino !== after.ino || before.dev !== after.dev ||
          before.size !== after.size || before.mtimeMs !== after.mtimeMs || await realpath(target) !== target) return
      const image = bytes.subarray(0, offset)
      const mimeType = rasterArtifactMime(image)
      if (mimeType && !signal?.aborted) return { bytes: image, mimeType }
    } finally { await file.close() }
  } catch { /* A removed, unreadable, or changed source has no preview. */ }
}

export function acpActivityImages(content: unknown): string[] | undefined {
  if (!Array.isArray(content)) return
  return content.slice(0, 32).flatMap(part => {
    const image = part?.type === 'content' ? part.content : undefined
    return image?.type === 'image' && typeof image.data === 'string' && image.data.length <= 6 * 1024 * 1024 &&
      typeof image.mimeType === 'string' ? ['data:' + image.mimeType + ';base64,' + image.data] : []
  }).slice(0, 8)
}

// Approved one-shot observations are memory-only. Keep a small rolling cache and
// let the existing artifact origin serve them without adding bytes to IPC or history.
const observationLifetime = 120_000
const observationLimit = 16 * 1024 * 1024
type Image = { bytes: Buffer; mimeType: string }
type Observation = { images: Image[]; expires: ReturnType<typeof setTimeout>; size: number }
const observations = new Map<AgentActivity, Observation>()
let observationBytes = 0

function forget(activity: AgentActivity) {
  const entry = observations.get(activity)
  if (!entry) return
  clearTimeout(entry.expires)
  observationBytes -= entry.size
  observations.delete(activity)
}

export function rememberActivityImages(activity: AgentActivity, urls: string[]) {
  if (observations.has(activity)) return
  const images: Image[] = []
  for (const url of new Set(urls.slice(0, 8))) {
    if (url.length > 6 * 1024 * 1024) continue
    const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([a-z\d+/]+={0,2})$/i.exec(url)
    if (!match) continue
    const bytes = Buffer.from(match[2], 'base64')
    const mimeType = rasterArtifactMime(bytes)
    if (mimeType === match[1]) images.push({ bytes, mimeType })
  }
  const size = images.reduce((total, image) => total + image.bytes.length, 0)
  if (!size || size > observationLimit) return
  while (observationBytes + size > observationLimit) forget(observations.keys().next().value!)
  observationBytes += size
  observations.set(activity, { images, size, expires: setTimeout(() => forget(activity), observationLifetime).unref() })
  activity.hasImagePreview = true
}

export function activityImageReaders(activity: AgentActivity) {
  return (observations.get(activity)?.images ?? []).map((_, index) => () => observations.get(activity)?.images[index] ?? null)
}
