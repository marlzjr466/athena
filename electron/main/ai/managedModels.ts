import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import {
  localDownloadSchema,
  localModelConfiguration,
  recommendedModels,
  runtimeTuningSchema,
  type DownloadModel,
  type LocalTransfer,
  type ModelConfiguration,
} from '../../../shared/managedLocal'
import { localModelIdSchema, type LocalAISettings, type LocalModel } from '../../../shared/localAI'
import { assertModelFits, type LlamaServer, type RuntimeModel } from './llamaServer'
import { LlamaCppProvider, probeModel } from './LlamaCppProvider'
import { inspectGguf } from './ggufModel'
import { downloadGguf, fileHash } from './huggingFaceModels'
import { ChatError } from './AIProvider'

interface Installed extends RuntimeModel {
  stamp: string
  projectorStamp?: string
  verifiedWith: string
}
const stamp = (path: string) => {
  const s = lstatSync(path)
  return s.isFile() ? [s.dev, s.ino, s.size, s.mtimeMs].join('/') : ''
}
function available(model: Installed) {
  try {
    return (
      stamp(model.path) === model.stamp && (!model.projectorPath || stamp(model.projectorPath) === model.projectorStamp)
    )
  } catch {
    return false
  }
}
const jsonFile = <T>(file: string, fallback: T): T => {
  if (!existsSync(file)) return fallback
  return JSON.parse(readFileSync(file, 'utf8')) as T
}
function writeJson(file: string, value: unknown) {
  const next = file + '.tmp'
  writeFileSync(next, JSON.stringify(value), { mode: 0o600 })
  renameSync(next, file)
}

// Legacy manifests identify files by content digest. Never modify their blobs.
function childEntries(path: string) {
  try {
    return readdirSync(path, { withFileTypes: true })
  } catch {
    return []
  }
}

function previousLibrary() {
  const library = join(homedir(), '.ollama', 'models'),
    root = join(library, 'manifests', 'registry.ollama.ai', 'library')
  const files = new Map<string, { path: string; digest: string }>()
  if (!existsSync(root)) return files
  for (const family of childEntries(root).filter((f) => f.isDirectory())) {
    for (const tag of childEntries(join(root, family.name)).filter((t) => t.isFile())) {
      const id = family.name + ':' + tag.name
      if (!localModelIdSchema.safeParse(id).success) continue
      try {
        const manifest = jsonFile<{ layers?: Array<{ mediaType: string; digest: string }> }>(
          join(root, family.name, tag.name),
          {}
        )
        const layer = manifest.layers?.find((x) => x.mediaType === 'application/vnd.ollama.image.model')
        if (!layer || !/^sha256:[a-f0-9]{64}$/.test(layer.digest)) continue
        const path = join(library, 'blobs', layer.digest.replace(':', '-'))
        if (lstatSync(path).isFile()) files.set(id, { path, digest: layer.digest.slice(7) })
      } catch {
        /* Ignore incomplete manifests. */
      }
    }
  }
  return files
}

export class ManagedModels {
  private entries: Installed[]
  storageNotice?: string
  private stateFile<T>(name: string, fallback: T, valid: (value: T) => boolean): T {
    const file = join(this.root, name)
    try {
      const value = jsonFile<T>(file, fallback)
      if (valid(value)) return value
      throw new Error('Invalid model registry')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code) throw error
      renameSync(file, file + '.recovered-' + Date.now())
      this.storageNotice =
        'Athena preserved an unreadable model index in the model folder. You can import the saved GGUF files again.'
      return fallback
    }
  }
  private legacy = previousLibrary()
  private transfer?: LocalTransfer
  private controller?: AbortController
  private worker?: Promise<void>
  private registering = new Set<string>()
  constructor(
    readonly root: string,
    readonly runtime: LlamaServer,
    private settings: () => LocalAISettings,
    private changed: (catalog: boolean) => void,
    private token: () => string | undefined
  ) {
    mkdirSync(root, { recursive: true, mode: 0o700 })
    this.entries = this.stateFile<Installed[]>(
      'models.json',
      [],
      (rows) =>
        Array.isArray(rows) &&
        rows.every(
          (m) =>
            m &&
            typeof m.name === 'string' &&
            typeof m.path === 'string' &&
            typeof m.stamp === 'string' &&
            Array.isArray(m.capabilities)
        )
    )
    const pending = this.stateFile<DownloadModel | null>(
      'transfer.json',
      null,
      (m) => m === null || localDownloadSchema.safeParse(m).success
    )
    if (pending && localDownloadSchema.safeParse(pending).success) {
      const path = this.partial(pending)
      this.transfer = {
        model: pending,
        state: 'paused',
        completed: existsSync(path) ? statSync(path).size : 0,
        speed: 0,
      }
    }
  }
  get progress() {
    return this.transfer ?? null
  }
  legacyNames() {
    return [...this.legacy.keys()].filter((id) => !this.entries.some((m) => m.name === id))
  }
  private partial(model: DownloadModel) {
    return join(this.root, model.sha256 + '.part')
  }
  private save() {
    writeJson(join(this.root, 'models.json'), this.entries)
    this.changed(true)
  }
  metadata(entry: Installed): LocalModel {
    const {
      path: _path,
      projectorPath,
      stamp: _stamp,
      projectorStamp: _projectorStamp,
      verifiedWith,
      ...metadata
    } = entry
    return {
      ...metadata,
      projector: !!projectorPath,
      usable: this.runtime.available && available(entry),
      capabilities:
        verifiedWith === this.runtime.version
          ? entry.capabilities
          : entry.capabilities.filter((c) => c !== 'tools' && c !== 'vision'),
    }
  }
  list() {
    return this.entries.map((entry) => this.metadata(entry))
  }
  record(name: string) {
    const entry = this.entries.find((e) => e.name === name)
    if (!entry || !available(entry))
      throw new ChatError('This local model is unavailable. Import its GGUF in Settings → AI → Local AI.')
    return entry
  }
  config(model: LocalModel): ModelConfiguration {
    const local = this.settings()
    return (
      model.config ?? {
        ...runtimeTuningSchema.parse({}),
        contextLength: Math.min(local.contextLength, 8192),
        temperature: local.temperature,
        maxOutputTokens: local.maxOutputTokens,
        keepAliveMinutes: local.keepAliveMinutes,
      }
    )
  }
  provider(name: string, instructions?: string | ((request: string, project: boolean) => string)) {
    const model = this.record(name)
    return new LlamaCppProvider(
      this.runtime,
      { ...model, capabilities: this.metadata(model).capabilities },
      this.config(model),
      instructions
    )
  }
  private async validate(model: Installed, signal?: AbortSignal) {
    const lease = await this.runtime.acquire(model, this.config(model), signal)
    try {
      const timeout = AbortSignal.timeout(120000)
      const caps = await probeModel(lease, model, signal ? AbortSignal.any([timeout, signal]) : timeout)
      return {
        ...model,
        capabilities: [...caps, ...model.capabilities.filter((c) => c === 'thinking')],
        verifiedWith: this.runtime.version,
      }
    } finally {
      lease.release()
    }
  }
  async register(path: string, options: { download?: DownloadModel; legacy?: string; signal?: AbortSignal } = {}) {
    if (!options.download && !options.legacy && extname(path).toLowerCase() !== '.gguf')
      throw new ChatError('Choose a file with the .gguf extension.')
    const meta = inspectGguf(path)
    assertModelFits(meta.size)
    const before = stamp(path)
    const digest = await fileHash(path, options.signal)
    const expected = options.download?.sha256 ?? (options.legacy && this.legacy.get(options.legacy)?.digest)
    if (expected && digest !== expected) throw new ChatError('The model failed SHA-256 verification.')
    const id = options.legacy ?? 'gguf:' + digest
    if (this.registering.has(id)) throw new ChatError('This model is already being validated.')
    this.registering.add(id)
    try {
      const old = this.entries.find((m) => m.name === id)
      if (old && available(old) && !options.download) return old
      const known = recommendedModels.find((m) => m.sha256 === digest) ?? options.download
      const model: Installed = {
        ...meta,
        name: id,
        label: known?.label ?? meta.label,
        digest,
        quantization: known?.quantization ?? meta.quantization,
        source: options.download ? 'downloaded' : 'imported',
        path: resolve(path),
        stamp: before,
        verifiedWith: '',
        capabilities: known?.reasoning ? ['thinking'] : [],
      }
      const checked = await this.validate(model, options.signal)
      options.signal?.throwIfAborted()
      if (!available(checked)) throw new ChatError('The selected GGUF changed during validation.')
      if (options.download) {
        const final = join(this.root, digest + '.gguf')
        await this.runtime.unload(id)
        renameSync(path, final)
        checked.path = final
        checked.stamp = stamp(final)
      }
      this.entries = this.entries.filter((m) => m.name !== id).concat(checked)
      this.save()
      return checked
    } finally {
      this.registering.delete(id)
    }
  }
  migrate(name: string) {
    const file = this.legacy.get(name)
    if (!file) throw new ChatError('The original model file is unavailable.')
    return this.register(file.path, { legacy: name })
  }
  async resolve(name: string) {
    if (this.legacy.has(name) && !this.entries.some((m) => m.name === name)) return this.migrate(name)
    return this.record(name)
  }
  async test(name: string, projector?: string) {
    const existing = this.record(name)
    if (projector) {
      if (extname(projector).toLowerCase() !== '.gguf') throw new ChatError('Choose a GGUF projector file.')
      inspectGguf(projector, true)
    }
    const checked = await this.validate(
      projector ? { ...existing, projectorPath: projector, projectorStamp: stamp(projector) } : existing
    )
    if (this.entries.includes(existing)) {
      this.entries[this.entries.indexOf(existing)] = checked
      this.save()
    }
    return checked.capabilities
  }
  configure(name: string, config: ModelConfiguration | null) {
    const model = this.record(name)
    model.config = config ? localModelConfiguration.parse(config) : undefined
    this.save()
  }
  async load(name: string) {
    const model = this.record(name)
    const lease = await this.runtime.acquire(model, this.config(model))
    lease.release()
  }
  async remove(name: string) {
    const item = this.entries.find((m) => m.name === name)
    if (!item) throw new ChatError('Model is no longer registered.')
    await this.runtime.unload(name)
    // Never follow a user-selected path for a deletion.
    if (
      item.source === 'downloaded' &&
      item.digest &&
      /^[a-f0-9]{64}$/.test(item.digest) &&
      item.path === join(this.root, item.digest + '.gguf') &&
      existsSync(item.path)
    ) {
      if (realpathSync(this.root) !== realpathSync(join(item.path, '..')) || !lstatSync(item.path).isFile())
        throw new ChatError('Managed model location changed.')
      unlinkSync(item.path)
    }
    this.entries = this.entries.filter((m) => m !== item)
    this.save()
  }
  download(model: DownloadModel) {
    assertModelFits(model.bytes)
    if (this.transfer || this.worker) throw new ChatError('Finish or cancel the current transfer first.')
    writeJson(join(this.root, 'transfer.json'), model)
    this.transfer = { model, state: 'paused', completed: 0, speed: 0 }
    this.resume()
  }
  resume() {
    const transfer = this.transfer
    if (!transfer || this.worker) throw new ChatError('There is no paused transfer to resume.')
    const controller = new AbortController()
    this.controller = controller
    transfer.state = 'downloading'
    transfer.error = undefined
    const path = this.partial(transfer.model)
    this.worker = (async () => {
      await downloadGguf(transfer.model, path, this.token(), controller.signal, (completed, speed) => {
        Object.assign(transfer, { completed, speed })
        this.changed(false)
      })
      transfer.state = 'verifying'
      transfer.speed = 0
      this.changed(false)
      await this.register(path, { download: transfer.model, signal: controller.signal })
      this.transfer = undefined
      writeJson(join(this.root, 'transfer.json'), null)
    })()
      .catch((error) => {
        transfer.state = controller.signal.aborted ? 'paused' : 'failed'
        transfer.error = controller.signal.aborted
          ? undefined
          : error instanceof Error && !/https?:\/\/|hf_[a-z0-9]+|\/(?:users|home)\//i.test(error.message)
            ? error.message
            : 'Model transfer failed.'
        if (!controller.signal.aborted && transfer.error?.includes('SHA-256') && existsSync(path)) {
          unlinkSync(path)
          transfer.completed = 0
        }
        transfer.speed = 0
      })
      .finally(() => {
        this.controller = undefined
        this.worker = undefined
        this.changed(true)
      })
    this.changed(false)
  }
  async pause() {
    this.controller?.abort()
    await this.worker
  }
  async cancel() {
    await this.pause()
    if (this.transfer) {
      const path = this.partial(this.transfer.model)
      if (existsSync(path)) unlinkSync(path)
      writeJson(join(this.root, 'transfer.json'), null)
      this.transfer = undefined
      this.changed(false)
    }
  }
}
