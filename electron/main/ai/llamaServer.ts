import { fork, execFile, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import type { LocalModel } from '../../../shared/localAI'
import type { ManagedStatus, ModelConfiguration } from '../../../shared/managedLocal'
import { estimatedModelBytes } from '../../../shared/managedLocal'
import { ChatError } from './AIProvider'
import { LocalInferenceSlots } from './localInferenceSlots'

export interface RuntimeModel extends LocalModel {
  path: string
  projectorPath?: string
}
export interface LlamaConnection {
  url: string
  key: string
  context: number
  release(): void
}
type Running = {
  child: ChildProcess
  closed: Promise<void>
  key: string
  url: string
  signature: string
  model: string
  active: number
  stopping?: boolean
  idle?: NodeJS.Timeout
}
const run = promisify(execFile)
function environment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {}
  for (const key of ['HOME', 'USERPROFILE', 'TMPDIR', 'TEMP', 'TMP', 'SystemRoot', 'WINDIR', 'PATH', 'LANG'])
    if (process.env[key]) env[key] = process.env[key]
  return env
}

export function assertModelFits(size: number, memory = totalmem()) {
  if (estimatedModelBytes(size) > memory * 0.9)
    throw new ChatError('This model exceeds the safe memory budget. Choose a smaller quantization.')
}

export function allocatedContext(model: LocalModel, config: ModelConfiguration, memory = totalmem()) {
  const arch = model.architecture
  const kvBytes = arch
    ? 2 * arch.blocks * arch.kvHeads * arch.headDim * { f16: 2, q8_0: 1.1, q4_0: 0.6 }[config.kvCache]
    : 256 * 1024
  const headroom = Math.max(0, memory * 0.75 - estimatedModelBytes(model.size))
  return Math.max(
    512,
    Math.min(config.contextLength, model.contextLength ?? 4096, Math.floor(headroom / kvBytes / 256) * 256)
  )
}
export class LlamaServer {
  readonly binary: string
  private readonly cpuBinary: string
  readonly version: string
  private current?: Running
  private gate = new LocalInferenceSlots()
  private shutdown = new AbortController()
  private change = Promise.withResolvers<void>()
  private devices?: Promise<{ names: string[]; memory?: number }>
  status: ManagedStatus['runtime'] = { state: 'idle', active: 0 }
  constructor(
    directory: string,
    private supervisor: string,
    private notify: () => void
  ) {
    this.binary = join(directory, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')
    this.cpuBinary = process.platform === 'win32' ? join(directory, 'cpu', 'llama-server.exe') : this.binary
    try {
      this.version = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8')).release
    } catch {
      this.version = 'unavailable'
    }
  }
  get available() {
    return this.version !== 'unavailable' && (existsSync(this.binary) || existsSync(this.cpuBinary))
  }
  hardware(): Promise<{ names: string[]; memory?: number }> {
    return (this.devices ??= run(this.binary, ['--list-devices'], {
      timeout: 45000,
      env: environment(),
      windowsHide: true,
    })
      .then(({ stdout }) => {
        const devices = [...stdout.matchAll(/^\s*([\w-]+): (.+?) \((\d+) MiB,/gm)].filter((match) => +match[3] > 0)
        return {
          names: devices.map((item) => item[1] + ' · ' + item[2]),
          memory: devices.length ? Math.max(...devices.map((item) => +item[3])) * 1024 ** 2 : undefined,
        }
      })
      .catch(() => ({ names: [] })))
  }
  private changed() {
    this.change.resolve()
    this.change = Promise.withResolvers<void>()
    this.notify()
  }
  private async stopCurrent() {
    const entry = this.current
    if (!entry) return
    clearTimeout(entry.idle)
    entry.stopping = true
    if (entry.child.connected) entry.child.disconnect()
    await entry.closed
  }
  async dispose() {
    this.shutdown.abort()
    await this.stopCurrent()
  }
  async unload(model: string) {
    const unlock = await this.gate.acquire(this.shutdown.signal)
    try {
      if (this.current?.model === model) {
        if (this.current.active)
          throw new ChatError('This model is in use. Finish or cancel its active requests first.')
        await this.stopCurrent()
      }
    } finally {
      unlock()
    }
  }
  async acquire(model: RuntimeModel, config: ModelConfiguration, caller?: AbortSignal): Promise<LlamaConnection> {
    const signal = caller ? AbortSignal.any([caller, this.shutdown.signal]) : this.shutdown.signal
    const context = allocatedContext(model, config)
    const signature = JSON.stringify([
      model.path,
      model.digest,
      model.projectorPath,
      context,
      config.gpuLayers,
      config.threads,
      config.batch,
      config.kvCache,
    ])
    for (;;) {
      const unlock = await this.gate.acquire(signal)
      let idle: Promise<void> | undefined
      try {
        signal.throwIfAborted()
        if (this.current?.active && this.current.signature !== signature) idle = this.change.promise
        else {
          if (!this.current || this.current.signature !== signature) {
            await this.stopCurrent()
            await this.start(model, config, context, signature, signal)
          }
          const entry = this.current!
          clearTimeout(entry.idle)
          this.status.active = ++entry.active
          this.notify()
          let released = false
          return {
            url: entry.url,
            key: entry.key,
            context,
            release: () => {
              if (released) return
              released = true
              if (this.current !== entry) return
              this.status.active = --entry.active
              if (!entry.active)
                entry.idle = setTimeout(() => {
                  if (this.current === entry && !entry.active) void this.unload(model.name).catch(() => {})
                }, config.keepAliveMinutes * 60000)
              this.changed()
            },
          }
        }
      } finally {
        unlock()
      }
      // Aborting a waiting conversation must not interrupt the model in use.
      await new Promise<void>((resolve, reject) => {
        const abort = () => reject(signal.reason)
        signal.addEventListener('abort', abort, { once: true })
        idle!.then(() => {
          signal.removeEventListener('abort', abort)
          resolve()
        })
        if (signal.aborted) abort()
      })
    }
  }
  private async start(
    model: RuntimeModel,
    config: ModelConfiguration,
    context: number,
    signature: string,
    signal: AbortSignal
  ) {
    if (!this.available)
      throw new ChatError(
        'The bundled llama.cpp runtime is missing for this platform. Reinstall the matching Athena build.'
      )
    assertModelFits(model.size)
    const key = randomBytes(32).toString('hex')
    const args = [
      '-m',
      model.path,
      '--alias',
      model.name,
      '--host',
      '127.0.0.1',
      '--port',
      '0',
      '--offline',
      '--log-verbosity',
      '4',
      '--no-webui',
      '--no-mmproj-auto',
      '--jinja',
      '-np',
      '1',
      '-c',
      String(context),
      '-b',
      String(config.batch),
      '-t',
      String(config.threads || Math.max(1, availableParallelism() - 2)),
      '-ctk',
      config.kvCache,
      '-ctv',
      config.kvCache,
      '-fa',
      'auto',
    ]
    const cpuOnly = config.gpuLayers === 0 || !(await this.hardware()).names.length
    signal.throwIfAborted()
    if (cpuOnly) args.push('--device', 'none', '-ngl', '0')
    else if (config.gpuLayers > 0) args.push('-ngl', String(config.gpuLayers))
    if (model.projectorPath) args.push('--mmproj', model.projectorPath)
    const child = fork(this.supervisor, [cpuOnly ? this.cpuBinary : this.binary, ...args], {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      cwd: dirname(cpuOnly ? this.cpuBinary : this.binary),
      execArgv: [],
      env: { ...environment(), ELECTRON_RUN_AS_NODE: '1', LLAMA_API_KEY: key },
    })
    const closed = new Promise<void>((resolve) => {
      child.once('exit', () => resolve())
      child.once('error', () => resolve())
    })
    const entry: Running = { child, closed, key, url: '', model: model.name, signature, active: 0 }
    this.current = entry
    this.status = { state: 'loading', model: model.name, active: 0, progress: 0 }
    this.changed()
    child.on('message', (message) => {
      if (!message || typeof message !== 'object' || this.current !== entry) return
      const { port, gpuLayers, progress } = message as { port?: number; gpuLayers?: number; progress?: number }
      if (!entry.url && typeof port === 'number' && Number.isInteger(port) && port > 0 && port <= 65535)
        entry.url = 'http://127.0.0.1:' + port
      if (typeof gpuLayers === 'number' && gpuLayers >= 0) this.status.gpuLayers = gpuLayers
      if (this.current === entry && this.status.state === 'loading' && typeof progress === 'number') {
        this.status.progress = Math.min(99, Math.max(0, progress))
        this.notify()
      }
    })
    let stopping = false
    void closed.then(() => {
      if (this.current !== entry) return
      const expected = stopping || entry.stopping || this.shutdown.signal.aborted
      this.current = undefined
      clearTimeout(entry.idle)
      this.status = expected
        ? { state: 'idle', active: 0 }
        : {
            state: 'error',
            model: model.name,
            active: 0,
            message: 'llama.cpp exited. Retry to restart it, or reduce the context and GPU allocation.',
          }
      this.changed()
    })
    try {
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(180000)])
      for (;;) {
        deadline.throwIfAborted()
        if (this.current !== entry)
          throw new ChatError(
            'llama.cpp could not load this GGUF. Check model compatibility, memory and projector selection.'
          )
        if (!entry.url) {
          await delay(100, undefined, { signal: deadline })
          continue
        }
        try {
          const response = await fetch(entry.url + '/v1/models', {
            headers: { Authorization: 'Bearer ' + key },
            redirect: 'error',
            signal: AbortSignal.any([deadline, AbortSignal.timeout(1200)]),
          })
          const models = response.ok ? ((await response.json()) as { data?: Array<{ id: string }> }) : undefined
          if (models?.data?.some((m) => m.id === model.name)) {
            const health = await fetch(entry.url + '/health', { redirect: 'error', signal: deadline })
            if (health.ok) break
          }
        } catch {
          deadline.throwIfAborted()
        }
        await delay(150, undefined, { signal: deadline })
      }
      this.status = { ...this.status, state: 'ready', model: model.name, progress: 100, active: 0 }
      this.changed()
    } catch (error) {
      stopping = true
      await this.stopCurrent()
      if (signal.aborted) throw signal.reason
      this.status = {
        state: 'error',
        model: model.name,
        active: 0,
        message: 'Could not load this GGUF. Check available memory and runtime settings.',
      }
      this.changed()
      throw error instanceof ChatError ? error : new ChatError(this.status.message!)
    }
  }
}
