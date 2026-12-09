import { execFile as nodeExecFile, spawn as nodeSpawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { access, chmod, mkdtemp, realpath, rm } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { modelIdSchema } from '../../../shared/ai'
import type { CodexCLIModel, CodexCLIStatus } from '../../../shared/codex'
import { emptyCodexCLIStatus } from '../../../shared/codex'
import type { GetAccountResponse } from './codexProtocol/v2/GetAccountResponse'
import type { ReasoningEffort } from '../../../shared/conversations'
import { log } from '../logger'

const execFile = promisify(nodeExecFile)
type RpcId = number | string
export type RpcReply = { id?: RpcId; method?: string; params?: Record<string, unknown>; result?: unknown; error?: { code?: number | string; message?: string } }
type Pending = { method: string; resolve(value: unknown): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout> }

function safeRpcDetail(value: unknown): string {
  return String(value ?? '')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [redacted]')
    .replace(/\b(?:token|secret|authorization)(\s*[:=]\s*)[^\s,;]+/gi, '$1[redacted]')
    .replace(/\b[A-Za-z0-9_-]{48,}\b/g, '[redacted]')
    .replace(/\/(?:Users|private\/tmp|tmp)\/[^\s"'`]+/g, '[local path]')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, 240)
}

type ThreadContext = {cwd?:string; threadSource?:string|null}

async function canonicalDirectory(path:string):Promise<string> {
  const absolute=resolve(path)
  try { return await realpath(absolute) }
  catch(error) {
    // Historical workspaces may no longer exist. Resolve their existing parent
    // so aliases such as /var and /private/var still refer to the same workspace.
    if ((error as NodeJS.ErrnoException).code==='ENOENT' && dirname(absolute)!==absolute)
      return join(await canonicalDirectory(dirname(absolute)),basename(absolute))
    return absolute
  }
}

function withinDirectory(root:string,path:string):boolean {
  const rest=relative(root,path)
  return rest==='' || (rest!=='..' && !rest.startsWith('..'+sep) && !isAbsolute(rest))
}

export class CodexAppServerError extends Error {
  constructor(message: string, readonly code?: string) { super(message); this.name = 'CodexAppServerError' }
}

/** User-input callbacks require the documented experimental opt-in. Tools remain Codex-owned. */
export const codexAppServerCapabilities = { experimentalApi: true, requestAttestation: false } as const

// The stdio schema has no negotiated byte limit. Leave room to read older turns
// that stored inline images, while bounding memory for any single frame.
export const CODEX_FRAME_BYTES = 96 * 1024 * 1024
export function codexRequest(id: number, method: string, params: unknown) {
  return { jsonrpc: '2.0', id, method, params }
}

/** Small JSON-RPC transport for the official Codex app-server stdio protocol. */
export class CodexAppServerProcess {
  private readonly pending = new Map<RpcId, Pending>()
  private readonly notificationListeners = new Set<(message: RpcReply) => void>()
  private readonly requestListeners = new Set<(message: RpcReply) => void>()
  private sequence = 0
  private fragments: Buffer[] = []
  private frameBytes = 0
  private prefix = Buffer.alloc(0)
  private suffix = Buffer.alloc(0)
  private closed = false

  constructor(private readonly child: ChildProcessWithoutNullStreams, private readonly version = 'unknown', private readonly frameLimit = CODEX_FRAME_BYTES) {
    const disconnected = (message: string, context: RpcReply['params'] = {}) => {
      if (this.closed) return
      this.closed = true
      this.failAll(new CodexAppServerError(message))
      for (const listener of this.notificationListeners) listener({ method: 'server/closed', params: context })
    }
    child.stdout.on('data', (chunk: Buffer) => this.consume(chunk))
    child.stdout.on('end', () => disconnected('The Codex app-server notification stream closed.'))
    child.stdout.on('error', () => disconnected('The Codex app-server notification stream disconnected.'))
    child.stdin.on('error', () => disconnected('Could not communicate with Codex app-server.'))
    child.stderr.on('data', () => { /* Provider diagnostics may include user paths; never forward raw stderr. */ })
    child.on('error', () => disconnected('Codex app-server could not be started. Verify the CLI installation in Settings → AI.'))
    child.on('exit', (code, signal) => disconnected(
      `Codex app-server exited before completing the request${code !== null ? ` (exit ${code})` : signal ? ` (${signal})` : ''}.`, {code, signal},
    ))
  }

  get isClosed(): boolean { return this.closed }

  onNotification(listener: (message: RpcReply) => void): () => void { this.notificationListeners.add(listener); return () => this.notificationListeners.delete(listener) }
  onServerRequest(listener: (message: RpcReply) => void): () => void { this.requestListeners.add(listener); return () => this.requestListeners.delete(listener) }

  request(method: string, params: unknown, timeoutMs = 20_000): Promise<unknown> {
    if (this.closed || !this.child.stdin.writable) return Promise.reject(new CodexAppServerError('Codex app-server is no longer available.'))
    const id = ++this.sequence
    const line = JSON.stringify(codexRequest(id, method, params))
    const bytes = Buffer.byteLength(line)
    if (bytes > this.frameLimit) {
      log('codex.protocol_oversized', { version: this.version, direction: 'outgoing', method, bytes, limit: this.frameLimit, stage: 'before-write', recovery: 'not-submitted' })
      return Promise.reject(new CodexAppServerError(`${method} exceeds Athena’s Codex transport limit (${bytes} bytes, limit ${this.frameLimit}). Split the request or reduce attachments.`, 'request-too-large'))
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new CodexAppServerError(`Codex app-server timed out during ${method}.`)) }, timeoutMs)
      this.pending.set(id, { method, resolve, reject, timer })
      this.writeLine(line)
    })
  }

  notify(method: string, params: unknown = {}): void { this.write({ jsonrpc: '2.0', method, params }) }

  respond(id: RpcId, result: unknown): void {
    const line = JSON.stringify({ jsonrpc: '2.0', id, result })
    const bytes = Buffer.byteLength(line)
    if (bytes > this.frameLimit) {
      log('codex.protocol_oversized', { version: this.version, direction: 'outgoing', method: 'server-request-reply', bytes, limit: this.frameLimit, stage: 'before-write', recovery: 'tool-result-rejected' })
      this.rejectRequest(id, 'This tool result exceeds Athena’s Codex transport limit. Request a smaller result and verify state before trying another action.')
    } else this.writeLine(line)
  }
  rejectRequest(id: RpcId, message: string): void { this.write({ jsonrpc: '2.0', id, error: { code: -32000, message } }) }

  async close(): Promise<void> {
    if (!this.child.stdin.destroyed) this.child.stdin.end()
    if (this.closed) return
    await Promise.race([new Promise<void>((resolve) => this.child.once('exit', () => resolve())), new Promise<void>((resolve) => setTimeout(resolve, 900))])
    if (!this.closed) this.child.kill('SIGTERM')
    await Promise.race([new Promise<void>((resolve) => this.child.once('exit', () => resolve())), new Promise<void>((resolve) => setTimeout(resolve, 900))])
    if (!this.closed) this.child.kill('SIGKILL')
    this.closed = true
    this.failAll(new CodexAppServerError('Codex app-server session closed.'))
  }

  private write(message: unknown): void {
    this.writeLine(JSON.stringify(message))
  }

  private writeLine(line: string): void {
    try { this.child.stdin.write(`${line}\n`) }
    catch { this.failAll(new CodexAppServerError('Could not communicate with Codex app-server.')) }
  }

  private consume(chunk: Buffer): void {
    for (let offset = 0; offset < chunk.length;) {
      const newline = chunk.indexOf(10, offset)
      const part = chunk.subarray(offset, newline < 0 ? chunk.length : newline)
      if (this.prefix.length < 4096) this.prefix = Buffer.concat([this.prefix, part.subarray(0, 4096 - this.prefix.length)])
      this.frameBytes += part.length
      if (this.frameBytes <= this.frameLimit && part.length) this.fragments.push(part)
      else {
        this.fragments = []
        this.suffix = Buffer.concat([this.suffix, part.subarray(-4096)]).subarray(-4096)
      }
      if (newline < 0) return
      const bytes = this.frameBytes
      const line = bytes <= this.frameLimit ? Buffer.concat(this.fragments, bytes).toString('utf8').trim() : undefined
      const prefix = this.prefix, suffix = this.suffix
      this.frameBytes = 0; this.fragments = []; this.prefix = Buffer.alloc(0); this.suffix = Buffer.alloc(0)
      offset = newline + 1
      if (line === undefined) { this.oversized(bytes, prefix.toString('utf8'), suffix.toString('utf8')); continue }
      if (!line) continue
      let message: RpcReply
      try { message = JSON.parse(line) as RpcReply }
      catch { this.failAll(new CodexAppServerError('Codex app-server returned an unreadable protocol message.')); this.child.kill('SIGTERM'); return }
      if (message.id !== undefined && !message.method && this.pending.has(message.id)) {
        const pending = this.pending.get(message.id)!
        this.pending.delete(message.id); clearTimeout(pending.timer)
        if (message.error) {
          const detail = safeRpcDetail(message.error.message)
          pending.reject(new CodexAppServerError(`Codex app-server rejected ${pending.method} (provider code ${String(message.error.code ?? 'unknown')})${detail ? `: ${detail}` : '.'}`, String(message.error.code ?? 'rpc_error')))
        }
        else pending.resolve(message.result)
      } else if (message.id !== undefined && message.method) {
        for (const listener of this.requestListeners) listener(message)
      } else if (message.method) {
        for (const listener of this.notificationListeners) listener(message)
      }
    }
  }

  private oversized(bytes: number, prefix: string, suffix: string): void {
    // Only inspect the framing metadata. The discarded body is never parsed or logged.
    const envelope = /^\s*\{\s*(?:"jsonrpc"\s*:\s*"2\.0"\s*,\s*)?(?:"id"\s*:\s*(\d+|"[\w:.-]{1,100}")\s*,\s*)?(?:"method"\s*:\s*"([\w/.-]{1,120})")?/.exec(prefix)
    const id = envelope?.[1] === undefined ? undefined : JSON.parse(envelope[1]) as RpcId
    const pending = id === undefined || envelope?.[2] ? undefined : this.pending.get(id)
    const method = envelope?.[2] ?? pending?.method ?? 'unknown'
    const ids = `${prefix}\n${suffix}`
    const threadId = /"threadId"\s*:\s*"([\da-f-]{36})"/.exec(ids)?.[1]
    const turnId = /"turnId"\s*:\s*"([\da-f-]{36})"/.exec(ids)?.[1]
    log('codex.protocol_oversized', { version: this.version, direction: 'incoming', method, bytes, limit: this.frameLimit, stage: pending ? 'rpc-reply' : 'server-event', recovery: 'stream-retained', ...(turnId ? { turnId } : {}) })
    const error = new CodexAppServerError(`Codex sent a ${bytes.toLocaleString('en-US')}-byte ${method} message that exceeds Athena’s ${this.frameLimit.toLocaleString('en-US')}-byte transport limit. Your native history was kept. Check it before retrying.`, 'response-too-large')
    if (pending && id !== undefined) {
      this.pending.delete(id); clearTimeout(pending.timer); pending.reject(error)
    } else if (id !== undefined && envelope?.[2]) this.rejectRequest(id, 'The server request exceeds Athena’s Codex transport limit.')
    else for (const listener of this.notificationListeners) listener({ method: 'server/oversized', params: { method, threadId, turnId, message: error.message } })
  }

  private failAll(error: Error): void {
    for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(error) }
    this.pending.clear()
  }
}

export interface CodexAppServerSession {
  rpc: CodexAppServerProcess
  sandboxRoot: string
  accountEmail: string | null
  accountId?: string | null
  plan?: string | null
  models: CodexCLIModel[]
  version: string
  executable?: string
  close(): Promise<void>
}

function mapEffort(value: unknown): ReasoningEffort | null {
  const normalized = String(value ?? '').toLowerCase().replaceAll('-', '_')
  if (['auto', 'none', 'minimal', 'low', 'medium', 'high', 'max'].includes(normalized)) return normalized as ReasoningEffort
  if (['xhigh', 'extra_high', 'extra high'].includes(normalized)) return 'xhigh'
  return null
}

export function normalizeCodexModel(value: unknown): CodexCLIModel | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const id = typeof raw.id === 'string' ? raw.id : ''
  if (!modelIdSchema.safeParse(id).success || raw.hidden === true) return null
  const options = Array.isArray(raw.supportedReasoningEfforts) ? raw.supportedReasoningEfforts : []
  const efforts = [...new Set(options.map((entry) => mapEffort(entry && typeof entry === 'object' ? (entry as Record<string, unknown>).reasoningEffort : entry)).filter((entry): entry is ReasoningEffort => Boolean(entry)))]
  const defaultEffort = mapEffort(raw.defaultReasoningEffort)
  return {
    id,
    displayName: typeof raw.displayName === 'string' && raw.displayName.trim() ? raw.displayName.slice(0, 200) : id,
    efforts,
    defaultEffort,
    isDefault: raw.isDefault === true,
  }
}

function codexPathDirectories(path: string | undefined, executable?: string): string[] {
  const conventional = process.platform === 'win32' ? [] : ['/opt/homebrew/bin', '/usr/local/bin', join(homedir(), '.local', 'bin'), '/usr/bin', '/bin', '/usr/sbin', '/sbin']
  return [...new Set([...(executable ? [dirname(executable)] : []), ...(path ?? '').split(delimiter).filter(isAbsolute), ...conventional])]
}

export function environmentForCodex(executable: string, parent = process.env): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = { ...parent, PATH: codexPathDirectories(parent.PATH, executable).join(delimiter) }
  // The Codex CLI must use its own saved ChatGPT sign-in. Prevent an inherited
  // OpenAI API key/base URL from silently turning this into API billing.
  for (const key of ['OPENAI_API_KEY', 'OPENAI_BASE_URL', 'OPENAI_ORG_ID', 'OPENAI_PROJECT_ID']) delete environment[key]
  if (environment.CODEX_HOME && !isAbsolute(environment.CODEX_HOME)) environment.CODEX_HOME = resolve(environment.CODEX_HOME)
  return environment
}

/** `codex login status` writes its successful status line to stderr in current CLI builds. */
export function codexLoginUsesChatGPT(stdout: unknown, stderr: unknown): boolean {
  return /logged in using chatgpt/i.test(`${String(stdout ?? '')}\n${String(stderr ?? '')}`)
}

function candidatePaths(): string[] {
  const pathDirs = codexPathDirectories(process.env.PATH)
  return [...new Set([
    '/opt/homebrew/bin/codex', '/usr/local/bin/codex', '/usr/bin/codex',
    ...pathDirs.flatMap(directory => process.platform === 'win32' ? [join(directory, 'codex.exe'), join(directory, 'codex')] : [join(directory, 'codex')]),
  ])]
}

const minimumVersion = [0, 171, 0]
export function codexVersion(stdout: unknown, stderr: unknown): string {
  const version = /^\s*codex-cli\s+(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)\s*$/im.exec(`${stdout ?? ''}\n${stderr ?? ''}`)?.[1]
  if (!version) throw new CodexAppServerError('The Codex executable ran but did not report a valid Codex CLI version.', 'invalid-version')
  const actual = version.split(/[.+-]/).slice(0, 3).map(Number)
  const difference = actual.map((part, index) => part - minimumVersion[index]).find(value => value !== 0) ?? 0
  if (difference < 0) throw new CodexAppServerError(`Codex CLI ${version} is unsupported. Update to ${minimumVersion.join('.')} or later for Athena’s App Server integration.`, 'unsupported-version')
  return version
}

export function codexProbeError(error: unknown): CodexAppServerError {
  const e = error as { code?: string | number; killed?: boolean; signal?: string; stdout?: unknown; stderr?: unknown }
  const missingInterpreter = /(?:^|\n)env: [\w.-]+: (?:No such file or directory|not found)/i.test(String(e?.stderr ?? ''))
  const diagnostic = { stage: 'version-probe', exitCode: typeof e?.code === 'number' ? e.code : undefined, code: typeof e?.code === 'string' && /^[A-Z0-9_]+$/.test(e.code) ? e.code : undefined,
    signal: e?.signal && /^SIG[A-Z0-9]+$/.test(e.signal) ? e.signal : undefined, stdoutBytes: Buffer.byteLength(String(e?.stdout ?? '')), stderrBytes: Buffer.byteLength(String(e?.stderr ?? '')), missingInterpreter }
  log('codex.runtime_probe_failed', { stage: diagnostic.stage, exitCode: diagnostic.exitCode ?? -1, code: diagnostic.code ?? '', signal: diagnostic.signal ?? '', stdoutBytes: diagnostic.stdoutBytes, stderrBytes: diagnostic.stderrBytes, missingInterpreter })
  if (missingInterpreter || e?.code === 'ENOENT') return new CodexAppServerError('Codex CLI could not find its executable or launcher interpreter. For the npm installation, install Node.js next to Codex or use the official native CLI.', missingInterpreter ? 'missing-interpreter' : 'executable-start-failed')
  if (e?.killed || e?.code === 'ETIMEDOUT') return new CodexAppServerError('The Codex CLI version probe timed out. Refresh Codex status to try again.', 'probe-timeout')
  return new CodexAppServerError(`Codex CLI could not start${diagnostic.exitCode !== undefined ? ` (exit ${diagnostic.exitCode})` : diagnostic.signal ? ` (${diagnostic.signal})` : ''}. Check the CLI installation and refresh.`, 'executable-start-failed')
}

export class CodexCLIService {
  private cached?: { expiresAt: number; status: CodexCLIStatus }
  private shared?: Promise<CodexAppServerSession>
  private checking?: Promise<CodexCLIStatus>
  private closing?: Promise<void>
  private epoch = 0
  private shutdownEpoch = 0
  private revision = 0
  private readonly listeners = new Set<(status: CodexCLIStatus) => void>()
  private readonly verified = new WeakMap<CodexAppServerSession, Extract<NonNullable<GetAccountResponse['account']>, {type:'chatgpt'}>>()
  private catalog?: { key: string; models: CodexCLIModel[] }
  private readonly activeThreads = new Set<string>()
  private readonly listedThreads = new Map<string, string>()
  claimThread(id: string): () => void {
    if (this.activeThreads.has(id)) throw new CodexAppServerError('This Codex thread already has an active Athena turn. Use its conversation or stop that turn first.')
    this.activeThreads.add(id)
    return () => this.activeThreads.delete(id)
  }
  async connection(): Promise<CodexAppServerSession> {
    if (this.closing) await this.closing
    if (!this.shared) {
      const pending = this.openSession()
      this.shared = pending
      pending.then(session => session.rpc.onNotification(event => {
        if (this.shared !== pending) return
        if (event.method === 'server/closed') {
          const recheck = Boolean(this.cached) && !this.checking
          this.shared = undefined
          this.invalidate()
          void session.close()
          if (recheck) void this.status(true)
        }
        if (event.method === 'account/updated' || event.method === 'account/login/completed') {
          this.verified.delete(session)
          session.models = []
          this.listedThreads.clear()
          this.invalidate()
          void this.status(true)
        }
      }), () => { if (this.shared === pending) this.shared = undefined })
    }
    return this.shared
  }
  async shutdown(): Promise<void> {
    if (this.closing) return this.closing
    this.shutdownEpoch++
    this.invalidate()
    const pending = this.shared; this.shared = undefined
    this.closing = (pending ?? Promise.resolve(undefined)).then(session => session?.close()).catch(() => {}).finally(() => { this.closing = undefined })
    await this.closing
  }
  async login(): Promise<{ url: string }> {
    if (this.activeThreads.size) throw new CodexAppServerError('Finish or stop active Codex turns before changing accounts.')
    const session = await this.connection()
    const result = await session.rpc.request('account/login/start', { type: 'chatgpt' }) as { type: string; authUrl?: string }
    if (result.type !== 'chatgpt' || !result.authUrl) throw new CodexAppServerError('Codex did not return a ChatGPT sign-in URL.')
    const url = new URL(result.authUrl)
    if (url.protocol !== 'https:' || !['auth.openai.com', 'chatgpt.com'].includes(url.hostname)) throw new CodexAppServerError('Codex returned an unexpected sign-in host.')
    return { url: url.href }
  }
  async account(session: CodexAppServerSession) {
    const status = await this.status()
    const verified = this.verified.get(session)
    if (!verified || session.rpc.isClosed || !status.authenticated || status.identity !== verified.email) throw new CodexAppServerError(status.message, status.failureCode)
    return verified
  }
  async listThreads(cursor?: string) {
    const session = await this.connection(); await this.account(session)
    const result = await session.rpc.request('thread/list', { currentAccountOnly: true, limit: 50, sortKey: 'updated_at', ...(cursor ? { cursor } : {}) }) as import('./codexProtocol/v2/ThreadListResponse').ThreadListResponse
    if (!cursor) this.listedThreads.clear()
    // The local server can omit threadSource in its persisted index.
    const reserved=this.voiceWorkspace && await canonicalDirectory(this.voiceWorkspace)
    const keep=await Promise.all(result.data.map(async thread=>{
      const visible=!await this.isVoiceThread(thread,reserved)
      if (!visible) {
        this.listedThreads.delete(thread.id)
        if (result.readStates) delete result.readStates[thread.id]
      }
      return visible
    }))
    result.data=result.data.filter((_thread,index)=>keep[index])
    for (const thread of result.data) this.listedThreads.set(thread.id, `${session.accountId ?? session.accountEmail}:${session.accountEmail}`)
    return result
  }
  async readThread(threadId: string) {
    const session = await this.connection(); await this.account(session)
    if (this.listedThreads.get(threadId) !== `${session.accountId ?? session.accountEmail}:${session.accountEmail}`) throw new CodexAppServerError('Refresh native history and choose a thread belonging to the active Codex account.')
    return this.assertChatThread(threadId,session)
  }
  private async isVoiceThread(thread:ThreadContext, canonicalRoot?:string):Promise<boolean> {
    if (thread.threadSource === 'athena_voice_automation') return true
    if (!this.voiceWorkspace) return false
    if (!thread.cwd || !isAbsolute(thread.cwd)) return true
    if (withinDirectory(this.voiceWorkspace,thread.cwd)) return true
    return withinDirectory(canonicalRoot ?? await canonicalDirectory(this.voiceWorkspace),await canonicalDirectory(thread.cwd))
  }
  async assertChatScope(thread:ThreadContext):Promise<void> {
    if (await this.isVoiceThread(thread)) throw new CodexAppServerError('This thread is outside the normal Codex chat workspace. Its voice automation history stays separate.')
  }
  async assertChatThread(threadId:string,session?:CodexAppServerSession) {
    const {rpc}=session ?? await this.connection()
    const response=await rpc.request('thread/read',{threadId}) as import('./codexProtocol/v2/ThreadReadResponse').ThreadReadResponse
    if (response.thread.id!==threadId) throw new CodexAppServerError('Codex returned a different thread.')
    await this.assertChatScope(response.thread)
    return response
  }
  async turns(threadId: string) {
    const session = await this.connection()
    return session.rpc.request('thread/turns/list', { threadId, limit: 100, sortDirection: 'desc', itemsView: 'notLoaded' }) as Promise<import('./codexProtocol/v2/ThreadTurnsListResponse').ThreadTurnsListResponse>
  }
  async items(threadId: string, turnId: string) {
    const items: import('./codexProtocol/v2/ThreadItemEntry').ThreadItemEntry[] = []
    for await (const page of this.itemPages(threadId, turnId)) items.push(...page)
    return items
  }

  async *itemPages(threadId: string, turnId: string, newestFirst = false) {
    const session = await this.connection()
    let cursor: string | null = null
    let limit = newestFirst ? 24 : 100
    do {
      try {
        const page = await session.rpc.request('thread/items/list', {
          threadId, turnId, limit, sortDirection: newestFirst ? 'desc' : 'asc', ...(cursor ? {cursor} : {}),
        }) as import('./codexProtocol/v2/ThreadItemsListResponse').ThreadItemsListResponse
        for (const { item } of page.data) {
          if (item.type === 'userMessage') item.content = item.content.filter(input => input.type !== 'image' || !('url' in input) || !input.url.startsWith('data:'))
        }
        yield page.data
        if (page.nextCursor && page.nextCursor === cursor) throw new CodexAppServerError('Codex repeated a history page cursor.')
        cursor = page.nextCursor
        if (!cursor) return
      } catch (error) {
        if (!(error instanceof CodexAppServerError) || error.code !== 'response-too-large' || limit === 1) throw error
        limit = Math.max(1, Math.floor(limit / 4))
      }
    } while (true)
  }
  constructor(private readonly appVersion = '0.1.0', private readonly voiceWorkspace?:string, private readonly spawn = nodeSpawn, private readonly command = execFile, private readonly candidates = candidatePaths) {}

  onStatus(listener: (status: CodexCLIStatus) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  invalidate(): void {
    this.epoch++
    this.cached = undefined
  }

  status(refresh = false): Promise<CodexCLIStatus> {
    if (this.checking) return this.checking
    if (!refresh && this.cached && this.cached.expiresAt > Date.now()) return Promise.resolve(structuredClone(this.cached.status))
    const shutdownEpoch = this.shutdownEpoch
    const pending = Promise.resolve().then(async () => {
      let result = emptyCodexCLIStatus()
      for (let attempt = 0; attempt < 3 && shutdownEpoch === this.shutdownEpoch; attempt++) {
        const epoch = this.epoch
        result = await this.verifyRuntime(epoch)
        if (epoch !== this.epoch) {
          result = { ...emptyCodexCLIStatus(), phase: 'account-unavailable', message: 'The Codex runtime or account changed while checking. Refresh status to verify the current sign-in.' }
          continue
        }
        if (!['runtime-start-failed', 'probe-timeout', 'account-unavailable', 'models-unavailable'].includes(result.failureCode ?? '')) break
      }
      if (shutdownEpoch !== this.shutdownEpoch) return { ...emptyCodexCLIStatus(), phase: 'runtime-unavailable' as const, message: 'The Codex runtime is shutting down.' }
      return this.cache(result)
    }).finally(() => { if (this.checking === pending) this.checking = undefined })
    this.checking = pending
    this.publish(emptyCodexCLIStatus())
    return pending
  }

  private async verifyRuntime(epoch: number): Promise<CodexCLIStatus> {
    const checkedAt = Date.now()
    const base = { ...emptyCodexCLIStatus(), checkedAt, modelCatalog: 'unavailable' as const }
    let session: CodexAppServerSession
    try { session = await this.connection() }
    catch (error) {
      const failure = error instanceof CodexAppServerError ? error : new CodexAppServerError('Could not start the Codex runtime. Refresh status to try again.', 'runtime-start-failed')
      return { ...base, installed: failure.code !== 'executable-missing', phase: 'runtime-unavailable', failureCode: failure.code, message: failure.message }
    }
    const runtime = { ...base, installed: true, version: session.version }
    let response: GetAccountResponse
    try {
      response = await session.rpc.request('account/read', { refreshToken: true }, 6500) as GetAccountResponse
    } catch (error) {
      if (epoch === this.epoch) { this.verified.delete(session); session.models = [] }
      const rejected = error instanceof CodexAppServerError && (error.code === '401' || /refresh token.*(?:expired|revoked|invalid|already used)|sign in again/i.test(error.message))
      log('codex.account_check_failed', { stage: 'account/read', failure: rejected ? 'sign-in-required' : 'account-unavailable', version: session.version })
      return { ...runtime, phase: rejected ? 'sign-in-required' : 'account-unavailable', failureCode: rejected ? 'sign-in-required' : 'account-unavailable',
        message: rejected ? 'Codex sign-in needs renewal. Use Sign in to Codex.' : 'Codex is running, but the account check did not complete. Refresh status to try again.' }
    }
    const account = response.account
    if (account?.type !== 'chatgpt' || !account.email) {
      if (epoch === this.epoch) { this.verified.delete(session); session.models = []; this.catalog = undefined }
      return { ...runtime, phase: 'sign-in-required', failureCode: 'sign-in-required', message: 'Sign in to Codex with ChatGPT. Athena only uses ChatGPT authentication for subscription conversations.' }
    }
    const key = JSON.stringify([response.userId, account.email.toLowerCase()])
    const signedIn = { ...runtime, authenticated: true, identity: account.email, plan: account.planType }
    let models: CodexCLIModel[]
    try { models = await this.loadModels(session) }
    catch (error) {
      if (epoch === this.epoch && !session.rpc.isClosed) {
        this.verified.set(session, account)
        session.accountEmail = account.email; session.accountId = response.userId; session.plan = account.planType; session.models = []
      }
      const stale = this.catalog?.key === key ? this.catalog.models : []
      log('codex.model_check_failed', { stage: 'model/list', version: session.version, cachedModelCount: stale.length })
      return { ...signedIn, models: stale, phase: 'models-unavailable', modelCatalog: stale.length ? 'stale' : 'unavailable', failureCode: 'models-unavailable',
        message: stale.length ? 'Codex verified the account, but model refresh failed. Showing the last catalog for this account as unverified.' : 'Codex verified the account, but model refresh failed. Refresh status to retry.' }
    }
    if (epoch !== this.epoch || session.rpc.isClosed) return { ...runtime, phase: 'runtime-unavailable', failureCode: 'runtime-start-failed', message: 'Codex disconnected during verification. Refresh status to retry.' }
    this.verified.set(session, account)
    session.accountEmail = account.email; session.accountId = response.userId; session.plan = account.planType; session.models = models
    this.catalog = { key, models }
    const defaultModel = models.find(model => model.isDefault)?.id ?? null
    return { ...signedIn, models, defaultModel, phase: 'ready', modelCatalog: 'verified',
      message: models.length ? 'Codex verified the ChatGPT account and its model catalog.' : 'Codex verified the ChatGPT account and returned no selectable models.' }
  }

  private async loadModels(session: CodexAppServerSession): Promise<CodexCLIModel[]> {
    const models = new Map<string, CodexCLIModel>()
    let cursor: string | null | undefined
    const seen = new Set<string>()
    do {
      const result = await session.rpc.request('model/list', { limit: 200, includeHidden: false, ...(cursor ? { cursor } : {}) }, 6500) as { data?: unknown[]; nextCursor?: string | null }
      if (!Array.isArray(result.data)) throw new CodexAppServerError('Codex returned an unreadable model catalog.')
      for (const entry of result.data) {
        const model = normalizeCodexModel(entry)
        if (model && !models.has(model.id)) models.set(model.id, model)
      }
      cursor = result.nextCursor
      if (cursor && (seen.has(cursor) || seen.size >= 9)) throw new CodexAppServerError('Codex returned an incomplete model catalog.')
      if (cursor) seen.add(cursor)
    } while (cursor)
    return [...models.values()]
  }

  async openSession(): Promise<CodexAppServerSession> {
    const executable = await this.findExecutable()
    if (!executable) throw new CodexAppServerError('Codex CLI was not found. Install the official Codex CLI and refresh status.', 'executable-missing')
    const env = environmentForCodex(executable)
    const versionResult = await this.command(executable, ['--version'], { timeout: 6500, encoding: 'utf8', env, windowsHide: true, maxBuffer: 32 * 1024 }).catch(error => { throw codexProbeError(error) })
    const version = codexVersion(versionResult.stdout, versionResult.stderr)
    log('codex.runtime_probe_ok', { executable: safeRpcDetail(executable), version, launchPathHasInterpreterDirectory: env.PATH?.split(delimiter).includes(dirname(executable)) ?? false })
    return this.launchSession(executable, version, env)
  }
  async supportsEffort(model: string, effort: ReasoningEffort): Promise<boolean> {
    const status = await this.status()
    return status.models.find((entry) => entry.id === model)?.efforts.includes(effort) ?? effort === 'auto'
  }

  supportsEffortCached(model: string, effort: ReasoningEffort): boolean {
    if (effort === 'auto') return true
    return this.cached?.status.models.find((entry) => entry.id === model)?.efforts.includes(effort) ?? false
  }

  private async launchSession(executable: string, version: string, env: NodeJS.ProcessEnv): Promise<CodexAppServerSession> {
    const sandboxRoot = await mkdtemp(join(tmpdir(), 'athena-codex-appserver-'))
    await chmod(sandboxRoot, 0o700)
    let rpc: CodexAppServerProcess | undefined
    let closed = false
    const close = async () => {
      if (closed) return
      closed = true
      await rpc?.close()
      await rm(sandboxRoot, { recursive: true, force: true }).catch(() => {})
    }
    try {
      const child = this.spawn(executable, ['app-server', '--listen', 'stdio://'],
        { cwd: sandboxRoot, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
      rpc = new CodexAppServerProcess(child, version)
      await rpc.request('initialize', { clientInfo: { name: 'athena', title: 'Athena', version: this.appVersion }, capabilities: codexAppServerCapabilities }, 8000)
      rpc.notify('initialized', {})
      return { rpc, executable, sandboxRoot, accountEmail: null, accountId: null, plan: null, models: [], version, close }
    } catch (error) {
      await close()
      const detail = error instanceof CodexAppServerError ? error.message : 'Codex App Server could not start.'
      log('codex.runtime_start_failed', { stage: 'initialize', version, detail: safeRpcDetail(detail) })
      throw new CodexAppServerError(detail, 'runtime-start-failed')
    }
  }

  private async findExecutable(): Promise<string | null> {
    for (const candidate of this.candidates()) {
      try { await access(candidate, constants.X_OK); return candidate } catch { /* Check the next documented local install location. */ }
    }
    return null
  }

  private publish(status: CodexCLIStatus): CodexCLIStatus {
    const snapshot = { ...status, revision: ++this.revision }
    for (const listener of this.listeners) listener(structuredClone(snapshot))
    return snapshot
  }

  private cache(status: CodexCLIStatus): CodexCLIStatus {
    const snapshot = { ...status, revision: this.revision + 1 }
    this.cached = { expiresAt: Date.now() + (status.phase === 'ready' ? 30_000 : 3000), status: structuredClone(snapshot) }
    log('codex.cli_status', { installed: status.installed, authenticated: status.authenticated, modelCount: status.models.length, version: status.version ?? 'unknown', phase: status.phase ?? 'unknown', failureCode: status.failureCode ?? '' })
    return this.publish(status)
  }
}
