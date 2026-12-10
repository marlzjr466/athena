import { createHash } from 'node:crypto'
import type { BrowserCheckpoint } from '../../../shared/agent'
import type { CodexBrowserTarget } from '../desktop/codexComputerTools'
import { ChatError } from './AIProvider'

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value, (_key, v) =>
  v && typeof v==='object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))) : v)).digest('hex')

export function browserTargetKey(target?: CodexBrowserTarget) {
  if (target?.tab && target.url) return hash([target.app, target.pid, target.window, target.tab, target.url])
}

function actionLabel(tool: string, input: unknown) {
  if (tool !== 'athena_browser_action') return tool
  const action = (input as {action?:unknown} | null)?.action
  return typeof action === 'string' && /^[a-z-]{1,32}$/.test(action) ? 'browser '+action : 'browser action'
}

/** The provider transport deduplicates deliveries before reaching this boundary. */
export class ChatComputerBudget {
  used = 0
  private active = 0
  private failures = 0
  private repeats = 0
  private lastObservation?: string
  private halted?: string
  private mutations: Set<string>
  private priorMutations: Set<string>
  pending?: BrowserCheckpoint
  verifiedBrowser = false
  resumedOperationVerified = false
  private uncertainInput = false
  constructor(readonly maximum: number, private readonly prior?: BrowserCheckpoint) {
    this.mutations = new Set(prior?.mutations)
    this.priorMutations = new Set(this.mutations)
  }
  begin(tool: string, input: unknown, target: CodexBrowserTarget | undefined, objective: string, engine: string) {
    if (this.halted) throw new ChatError(this.halted)
    const label = actionLabel(tool,input)
    const pin = browserTargetKey(target)
    const key = hash([pin,tool,input])
    if (this.pending || this.used >= this.maximum) {
      this.pending ??= {used:this.used, maximum:this.maximum, pending:label, pendingKey:key, objective, engine,
        target:target?.app, pin, attempt:this.prior ? this.prior.attempt+1 : 0,
        mutations:[...this.mutations], safe:!!pin && tool==='athena_browser_action' && this.verifiedBrowser && !this.active && !this.failures && !this.uncertainInput}
      throw new ChatError(`Athena chat computer operation limit reached (${this.used}/${this.maximum}). ${label} was not executed. End this turn with the remaining verification steps. Do not repeat completed work or switch tools to retry.`)
    }
    const observation = /^(browser (inspect|tabs|read)|athena_(capture_window|list_windows|desktop_(running_apps|inspect_accessible_ui)))$/.test(label)
    if (!observation && this.priorMutations.has(key)) throw new ChatError('This operation was already attempted before continuation. Inspect its effect before requesting further input.')
    this.active++
    this.used++
    if (!observation) this.mutations.add(key)
    return {key,observation,browser:tool==='athena_browser_action'}
  }
  finish(call: {key:string; observation:boolean; browser:boolean}, raw?: string) {
    this.active--
    let result
    try { result = raw ? JSON.parse(raw) : undefined } catch { /* Unverified response. */ }
    if (result?.duplicate) { this.used--; return }
    if (!call.observation && !result?.ok && result?.inputIssued!==false) this.uncertainInput=true
    if (result?.ok && call.key===this.prior?.pendingKey) this.resumedOperationVerified=true
    this.failures = result?.ok ? 0 : this.failures+1
    if (call.browser && result?.ok) this.verifiedBrowser = true
    const signature = call.observation && result?.ok && !result.observation ? hash([call.key, result]) : undefined
    this.repeats = signature && signature===this.lastObservation ? this.repeats+1 : 0
    this.lastObservation = signature
    if (!this.halted && this.failures >= 4)
      this.halted = 'Browser verification paused after four consecutive failures. Inspect the failed actions before retrying.'
    if (!this.halted && this.repeats >= 5)
      this.halted = 'Browser verification paused after six identical observations. Check the target before retrying.'
  }
  stopForProvider(reason: string) { this.halted=reason; if (this.pending) this.pending.safe=false }
  blocker() { return this.halted }
}
