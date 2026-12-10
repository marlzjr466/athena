import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs'
import { basename } from 'node:path'
import type { LocalModel } from '../../../shared/localAI'

// Read scalar GGUF metadata without materializing a vocabulary or tensor.
// The native loader subsequently validates tensor types, shapes and weights.
export function inspectGguf(path: string, projector = false): LocalModel {
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.size < 32) throw new Error('Choose a regular GGUF model file.')
    const headerLimit = Math.min(stat.size, 256 * 1024 ** 2)
    let position = 0,
      start = -1,
      length = 0
    const cache = Buffer.allocUnsafe(65536)
    const invalid = () => new Error('The GGUF header is invalid, truncated or unsupported.')
    function take(count: number) {
      if (position + count > headerLimit || count > cache.length) throw invalid()
      if (start < 0 || position < start || position + count > start + length) {
        start = position
        length = readSync(fd, cache, 0, cache.length, start)
        if (length < count) throw invalid()
      }
      const bytes = cache.subarray(position - start, position - start + count)
      position += count
      return bytes
    }
    const u32 = () => take(4).readUInt32LE()
    const u64 = () => {
      const n = Number(take(8).readBigUInt64LE())
      if (!Number.isSafeInteger(n)) throw invalid()
      return n
    }
    function skip(count: number) {
      if (!Number.isSafeInteger(count) || count < 0 || position + count > headerLimit) throw invalid()
      position += count
    }
    function string(read: boolean) {
      const n = u64()
      if (!read || n > 8192) {
        skip(n)
        return ''
      }
      return take(n).toString('utf8')
    }
    const widths = [1, 1, 2, 2, 4, 4, 4, 1, 0, 0, 8, 8, 8]
    function scalar(type: number): number | string {
      if (type === 8) return string(true)
      if (type === 9) {
        const item = u32(),
          count = u64()
        if (count > 2097152 || item === 9 || widths[item] === undefined) throw invalid()
        if (item === 8) for (let i = 0; i < count; i++) string(false)
        else skip(count * widths[item])
        return 0
      }
      if (widths[type] === undefined) throw invalid()
      const b = take(widths[type])
      if (type === 6) return b.readFloatLE()
      if (type === 12) return b.readDoubleLE()
      return b.length === 8 ? Number(b.readBigUInt64LE()) : b.readUIntLE(0, b.length)
    }
    if (take(4).toString() !== 'GGUF' || ![2, 3].includes(u32())) throw invalid()
    const tensors = u64(),
      fields = u64()
    if (!tensors || tensors > 1000000 || fields > 65536) throw invalid()
    const meta = new Map<string, number | string>()
    for (let i = 0; i < fields; i++) {
      const key = string(true),
        value = scalar(u32())
      if (
        key.startsWith('general.') ||
        key.endsWith('.context_length') ||
        key.endsWith('.block_count') ||
        key.includes('.attention.') ||
        key.endsWith('.embedding_length') ||
        key === 'split.count'
      )
        meta.set(key, value)
    }
    if (position + tensors * 24 >= stat.size || Number(meta.get('split.count') ?? 1) > 1) throw invalid()
    const family = String(meta.get('general.architecture') ?? '')
    if (!family || (family === 'clip' || family === 'mmproj') !== projector)
      throw new Error(
        projector
          ? 'Select a GGUF multimodal projector.'
          : 'Select a language model GGUF. Add its projector separately.'
      )
    const n = (key: string) => Number(meta.get(family + '.' + key)) || undefined
    const blocks = n('block_count'),
      heads = n('attention.head_count'),
      kvHeads = n('attention.head_count_kv') ?? heads,
      emb = n('embedding_length')
    const headDim = n('attention.key_length') ?? (emb && heads ? emb / heads : undefined)
    const quantizations: Record<number, string> = {
      0: 'F32',
      1: 'F16',
      2: 'Q4_0',
      3: 'Q4_1',
      7: 'Q8_0',
      8: 'Q5_0',
      9: 'Q5_1',
      10: 'Q2_K',
      11: 'Q3_K_S',
      12: 'Q3_K_M',
      13: 'Q3_K_L',
      14: 'Q4_K_S',
      15: 'Q4_K_M',
      16: 'Q5_K_S',
      17: 'Q5_K_M',
      18: 'Q6_K',
      32: 'BF16',
    }
    return {
      name: '',
      provider: 'llama.cpp',
      label: String(meta.get('general.name') || basename(path)).slice(0, 180),
      size: stat.size,
      family,
      parameters: String(meta.get('general.size_label') ?? '') || undefined,
      quantization: quantizations[Number(meta.get('general.file_type'))],
      contextLength: n('context_length'),
      architecture: blocks && kvHeads && headDim ? { blocks, kvHeads, headDim } : undefined,
      capabilities: [],
    }
  } finally {
    closeSync(fd)
  }
}
