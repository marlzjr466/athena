import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { basename, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mediaMime } from '../media/protocols'
import { MAX_ARTIFACT_BYTES } from './artifactService'
import { sensitivePath } from './workspaceService'
import type { StreamOptions } from './AIProvider'

const videoTypes = new Map([['.mp4', 'video/mp4'], ['.webm', 'video/webm']])

export function codexVideoLinks(text: string, cwd: string): string[] {
  if (!isAbsolute(cwd)) return []
  const paths = new Set<string>()
  // Skip code blocks and code spans. Read only inline Markdown destinations.
  const links = /^[ \t]{0,3}(`{3,}|~{3,})[^\r\n]*(?:\r?\n|$)[\s\S]*?(?:^[ \t]{0,3}\1[ \t]*\r?$|(?![\s\S]))|`+[^\r\n`]*`+|(?<!!)\[[^\]\r\n]+\]\((?:<([^<>\r\n]+)>|([^\s()]+))\)/gm
  for (const match of text.matchAll(links)) {
    const href = match[2] ?? match[3]
    if (!href || href.length > 4096) continue
    try {
      const decoded = href.startsWith('file:') ? fileURLToPath(href) : decodeURIComponent(href)
      if (decoded.startsWith('//') || decoded.startsWith('\\\\') || !isAbsolute(decoded) && /^[a-z][a-z\d+.-]*:/i.test(decoded)) continue
      const path = resolve(cwd, decoded)
      if (!videoTypes.has(extname(path).toLowerCase())) continue
      paths.add(path)
      if (paths.size === 8) break
    } catch {
      // Malformed links are left as ordinary conversation text.
    }
  }
  return [...paths]
}

function withinOutput(root: string, path: string): boolean {
  const rel = relative(root, path)
  return Boolean(rel) && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel) && !sensitivePath(rel)
}

export async function importCodexVideo(path: string, roots: string[], store: NonNullable<StreamOptions['storeArtifact']>, signal?: AbortSignal) {
  const mimeType = videoTypes.get(extname(path).toLowerCase())
  if (!mimeType || !roots.some(root => withinOutput(root, path)) || signal?.aborted) return
  try {
    const canonical = await realpath(path)
    if (!roots.some(root => withinOutput(root, path) && withinOutput(root, canonical))) return
    const entry = await lstat(path)
    if (!entry.isFile() || !entry.size || entry.size > MAX_ARTIFACT_BYTES) return
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const before = await file.stat()
      if (!before.isFile() || before.ino !== entry.ino || before.dev !== entry.dev || before.size !== entry.size) return
      const bytes = Buffer.alloc(before.size + 1)
      let offset = 0
      while (offset < bytes.length) {
        signal?.throwIfAborted()
        const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset)
        if (!bytesRead) break
        offset += bytesRead
      }
      const after = await lstat(path)
      if (offset !== before.size || !after.isFile() || before.ino !== after.ino || before.dev !== after.dev ||
          before.size !== after.size || before.mtimeMs !== after.mtimeMs || await realpath(path) !== canonical) return
      const video = bytes.subarray(0, offset)
      if (mediaMime(video) !== mimeType || signal?.aborted) return
      return await store({name:basename(path),mimeType,bytes:video,provider:'codex-subscription'})
    } finally { await file.close() }
  } catch {
    // Keep the reply usable when the linked export is missing or unreadable.
    return
  }
}
