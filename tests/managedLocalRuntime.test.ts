// @vitest-environment node
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadGguf, fileHash } from '../electron/main/ai/huggingFaceModels'
import { allocatedContext, assertModelFits } from '../electron/main/ai/llamaServer'
import { localModelConfiguration, recommendedModels } from '../shared/managedLocal'

describe('managed GGUF transfers', () => {
  let folder: string, partial: string
  const bytes = Buffer.from('verified fixture')
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const model = { ...recommendedModels[0], bytes: bytes.length, sha256 }
  const headers = { 'Content-Range': 'bytes 4-' + (bytes.length - 1) + '/' + bytes.length }
  const signal = new AbortController().signal

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'athena-gguf-range-'))
    partial = join(folder, 'download.part')
    await writeFile(partial, bytes.subarray(0, 4))
  })
  afterEach(async () => {
    vi.unstubAllGlobals()
    await rm(folder, { recursive: true, force: true })
  })

  it('resumes the exact pinned file and sends the read credential only to the Hub', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://cas-bridge.xethub.hf.co/object' } })
      )
      .mockResolvedValueOnce(new Response(bytes.subarray(4), { status: 206, headers }))
    vi.stubGlobal('fetch', request)
    await downloadGguf(model, partial, 'test-credential', signal, () => {})
    const [hub, storage] = request.mock.calls
    expect(String(hub[0])).toContain('/resolve/' + model.revision + '/')
    expect(new Headers(hub[1]?.headers).get('Authorization')).toBe('Bearer test-credential')
    expect(new Headers(storage[1]?.headers).has('Authorization')).toBe(false)
    expect(new Headers(storage[1]?.headers).get('Range')).toBe('bytes=4-')
    expect(await fileHash(partial)).toBe(sha256)
  })

  it('retains the partial file after a mismatched range or unapproved redirect', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(bytes, { status: 206, headers: { 'Content-Range': 'bytes 0-0/1' } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'https://example.org/file' } }))
    vi.stubGlobal('fetch', request)
    await expect(downloadGguf(model, partial, undefined, signal, () => {})).rejects.toThrow('range')
    await expect(downloadGguf(model, partial, undefined, signal, () => {})).rejects.toThrow('outside Hugging Face')
    expect(await readFile(partial)).toEqual(bytes.subarray(0, 4))
    expect(request).toHaveBeenCalledTimes(2)
  })
})

it('caps the KV allocation by the model, memory and user configuration', () => {
  const gib = 1024 ** 3
  const model = {
    name: 'test',
    size: gib,
    contextLength: 32768,
    capabilities: ['completion'],
    architecture: { blocks: 32, kvHeads: 8, headDim: 128 },
  }
  const config = localModelConfiguration.parse({
    contextLength: 65536,
    maxOutputTokens: 512,
    temperature: 0,
    keepAliveMinutes: 5,
  })
  expect(allocatedContext(model, config, 24 * gib)).toBe(32768)
  expect(allocatedContext(model, config, 4 * gib)).toBeLessThan(32768)
  expect(allocatedContext(model, { ...config, contextLength: 2048 }, 24 * gib)).toBe(2048)
  expect(() => assertModelFits(24 * gib, 24 * gib)).toThrow('memory budget')
})
