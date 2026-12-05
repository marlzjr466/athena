import { acpActivityImages } from './activityImages'
import type { AIChunk, ChatMessage } from '../../../shared/chat'
import type { ReasoningEffort } from '../../../shared/conversations'
import { ChatError, type AIProvider, type StreamOptions } from './AIProvider'
import { chatComputerServer } from './chatToolServer'
import { acpPromptBlocks } from './acpPrompt'
import { antigravityEffortSetting, antigravityMeaningfulACPUpdate, antigravityToolProgressKey, AntigravityACPClient, AntigravityACPService } from './antigravityACP'
import { antigravityModes, antigravityModeUnavailable } from '../../../shared/antigravity'
import { redactOutput } from './agentCommands'
import { log } from '../logger'
import { ACPFileChangeTracker, acpActivityTargets, acpFileOperation } from './acpFileChanges'

type PermissionOption = { optionId: string; name: string; kind: string }
const text = (value: unknown, limit = 1800): string => typeof value === 'string' ? value.slice(0, limit) : ''

function permissionDescription(params: Record<string, unknown>): { title: string; description: string } {
  const call = params.toolCall && typeof params.toolCall === 'object' ? params.toolCall as Record<string, unknown> : {}
  const title = text(params.title, 160) || text(call.title, 160) || 'Antigravity requests permission'
  const pieces = [text(params.description, 700), text(call.title, 500), text(call.name, 120)]
  const raw = call.rawInput
  if (raw !== undefined) {
    let serialized = ''
    try { serialized = JSON.stringify(raw) } catch { serialized = '' }
    if (serialized) pieces.push(redactOutput(serialized).slice(0, 1800))
  }
  const description = [...new Set(pieces.filter(Boolean))].join('\n') || 'Review the requested action in Antigravity.'
  return { title: `Google Antigravity · ${title}`, description: `${description}\n\nThis action is handled by the official Antigravity runtime.`.slice(0, 3000) }
}

export class AntigravityProvider implements AIProvider {
  readonly nativeAgent = true
  readonly nativeAntigravity = true
  readonly executionTimeoutPolicy = 'activity' as const
  readonly modelId: string | undefined
  constructor(private readonly service: AntigravityACPService, readonly cwd: string, private readonly selectedModel: string | null, private readonly assertWorkspace: () => Promise<void> = async () => {}, private readonly selectedEffort: ReasoningEffort = 'auto') {
    this.modelId = selectedModel ?? undefined
  }
  async testConnection(): Promise<boolean> { return (await this.service.status()).authState === 'authenticated' }

  async *streamMessage(messages: ChatMessage[], options: StreamOptions = {}): AsyncIterable<AIChunk> {
    const message = messages.findLast(item => item.role === 'user')
    if (!message) throw new ChatError('Enter a message for Antigravity.')
    const access = antigravityModes[options.permissionMode ?? 'ask']
    if (!access) throw new ChatError(antigravityModeUnavailable)
    const binding = options.antigravity
    if (options.voiceOnly || options.diagnosticDirect) throw new ChatError('Personal Antigravity access requires a directly supervised chat.')
    if (binding?.state?.lastMessageId === message.id) throw new ChatError('This message was already submitted to Antigravity. Send a new follow-up in the same conversation.')
    await this.assertWorkspace()
    const release = this.service.acquireRequest(options.conversationId)
    const signal = options.signal ?? new AbortController().signal
    const approvalAbort = new AbortController()
    const approvalSignal = AbortSignal.any([signal, approvalAbort.signal])
    let client: AntigravityACPClient | undefined
    let sessionId = ''
    let connection: Awaited<ReturnType<AntigravityACPService['connect']>> | undefined
    let computerActive = false
    const computerServer = options.chatComputer && chatComputerServer(options.chatComputer, approvalSignal, () => computerActive)
    let finishedNormally = false
    let fileChanges: ACPFileChangeTracker | undefined
    const changeJobs = new Set<Promise<void>>()
    const queued: AIChunk[] = []
    const activities = new Map<string, { tool: string; label: string; progress: string; operation?: ReturnType<typeof acpFileOperation>; targetPaths?: string[] }>()
    const toolStarted = new Map<string, number>()
    const pendingPermissions = new Set<string | number>()
    let permissionQueue: Promise<void> = Promise.resolve()
    const started = performance.now()
    const trace = (stage: string, fields: Record<string, string | number | boolean> = {}) => log('ai.antigravity_execution', {
      executionId: options.executionId ?? 'unknown', model: this.selectedModel ?? 'unselected', permissionMode: options.permissionMode ?? 'ask', permissionStateVersion: options.permissionStateVersion ?? 0, workspace: this.cwd.split('/').at(-1) ?? 'project', sessionId: sessionId || 'pending', stage,
      elapsedMs: Math.round(performance.now() - started), ...fields,
    })
    let wake: (() => void) | undefined
    let outputChars = 0
    let complete: { ok: true; result: Record<string, unknown> } | { ok: false; error: unknown } | undefined
    const enqueue = (chunk: AIChunk) => { queued.push(chunk); wake?.(); wake = undefined }
    const onAbort = () => {
      trace('cancellation-requested')
      options.onStreamPhase?.('cancelling')
      if (client && sessionId) { client.notify('session/cancel', { sessionId }); void client.close() }
      wake?.(); wake = undefined
    }
    signal.addEventListener('abort', onAbort, { once: true })
    try {
      options.onStreamPhase?.('preparing')
      signal.throwIfAborted()
      const connectionStarted = performance.now()
      connection = await this.service.connect(this.cwd, signal, options.executionId, binding?.state, binding?.recoverText,
        ...(computerServer ? [(http:boolean) => computerServer.startACP(http)] as const : []))
      trace('acp-session-ready', { durationMs: Math.round(performance.now() - connectionStarted) })
      client = connection.client; sessionId = connection.sessionId
      const state = { id: sessionId, cwd: this.cwd, accountScope: connection.accountScope, ...binding?.state, effortDefaults: { ...binding?.state?.effortDefaults } }
      binding?.persist(state)
      options.onNativeSession?.(sessionId)
      const caps = (connection.capabilities.promptCapabilities ?? {}) as Record<string, unknown>
      const blocks = acpPromptBlocks('Antigravity', message, options, caps, sessionId)
      client.onQuiet = () => binding?.status?.('Waiting for Antigravity. No recent progress was reported. You can keep waiting or stop this turn.')

      fileChanges = new ACPFileChangeTracker(this.cwd, options.conversationId ?? 'unknown', options.executionId ?? 'unknown', 'google-antigravity-subscription')
      signal.throwIfAborted()
      options.onStreamPhase?.('connecting')
      await this.assertWorkspace()
      if (!this.selectedModel) throw new ChatError('Choose a model discovered from Antigravity ACP before sending. No default or alternate model was selected.')
      if (!connection.models.some(model => model.id === this.selectedModel)) {
        throw new ChatError(`The selected Antigravity model “${this.selectedModel}” is no longer advertised by this account. Refresh the model list; Athena did not choose another model.`)
      }
      const modeOption = (connection.configOptions as Array<Record<string, unknown>>).find(option => option.id === 'mode')
      if (!modeOption || !Array.isArray(modeOption.options) || !modeOption.options.some(option => option.value === access))
        throw new ChatError('The selected access mode is unavailable in this Antigravity session. No prompt was sent.')
      if (modeOption.currentValue !== access) {
        const result = await client.request('session/set_config_option', { sessionId, configId: 'mode', value: access }, 20_000)
        if (!Array.isArray(result.configOptions) || !result.configOptions.some(option => option.id === 'mode' && option.currentValue === access)) throw new ChatError('Antigravity did not confirm the requested permission mode. No prompt was sent.')
        connection.configOptions = result.configOptions
      }
      binding?.configured?.(access)
      const modelOption = (connection.configOptions as Array<Record<string, unknown>>).find(option => option.id === 'model')
      if (modelOption) {
        const updated = await client.request('session/set_config_option', { sessionId, configId: 'model', value: this.selectedModel }, 20_000)
        const effectiveOptions = Array.isArray(updated.configOptions) ? updated.configOptions as Array<Record<string, unknown>> : []
        const effective = effectiveOptions.find(option => option.id === 'model')?.currentValue
        if (effective !== this.selectedModel) throw new ChatError('Antigravity did not confirm the selected model. No prompt was sent.')
        connection.configOptions = effectiveOptions
        const mode = effectiveOptions.find(option => option.id === 'mode')
        if (mode?.currentValue !== access) throw new ChatError('Antigravity changed its access mode during model selection. No prompt was sent.')
        this.service.observeModelConfiguration(this.selectedModel, effectiveOptions, false)
        const setting = antigravityEffortSetting(effectiveOptions, this.selectedModel)
        const initial = effectiveOptions.find(option => option.id === setting?.id)?.currentValue
        if (typeof initial === 'string') state.effortDefaults[this.selectedModel] ??= initial
        const value = this.selectedEffort === 'auto' ? state.effortDefaults[this.selectedModel] : setting?.values[this.selectedEffort]
        if (this.selectedEffort !== 'auto' || value && initial !== value) {
          if (!setting || !value) throw new ChatError(`Antigravity did not advertise ${this.selectedEffort} reasoning for “${this.selectedModel}”. Choose a supported effort; no prompt was sent.`)
          const effortResult = await client.request('session/set_config_option', { sessionId, configId: setting.id, value }, 20_000)
          const resultingOptions = Array.isArray(effortResult.configOptions) ? effortResult.configOptions as Array<Record<string, unknown>> : []
          const resultingSetting = resultingOptions.find(option => option.id === setting.id)
          if (resultingOptions.find(option => option.id === 'model')?.currentValue !== this.selectedModel || resultingOptions.find(option => option.id === 'mode')?.currentValue !== access || resultingSetting?.currentValue !== value) throw new ChatError('Antigravity did not confirm the selected reasoning effort. No prompt was sent.')
          connection.configOptions = resultingOptions
          this.service.observeModelConfiguration(this.selectedModel, resultingOptions, false)
        }
      } else throw new ChatError('Antigravity ACP did not expose a model selector. Refresh eligible models; no prompt was sent.')
      trace('model-configured')
      let firstEvent = true
      let firstText = true
      client.onMessage = message => {
        if (signal.aborted) return
        if (firstEvent) { firstEvent = false; trace('first-acp-event', { method: message.method ?? 'unknown' }) }
        if (message.method === 'session/request_permission' && (typeof message.id === 'number' || typeof message.id === 'string')) {
          const permissionId = message.id
          const params = message.params ?? {}
          if (params.sessionId !== sessionId) { client?.respond(permissionId, { outcome: { outcome: 'cancelled' } }); return }
          if (pendingPermissions.has(permissionId)) return
          pendingPermissions.add(permissionId)
          const approvalStarted = performance.now()
          trace('approval-requested', { operationId: String(permissionId), pendingApprovals: pendingPermissions.size })
          options.onMeaningfulProgress?.()
          options.onStreamPhase?.('waiting-approval')
          const choices = Array.isArray(params.options) ? params.options as PermissionOption[] : []
          permissionQueue = permissionQueue.then(async () => {
            try {
              const { title, description } = permissionDescription(params)
              const toolCall = params.toolCall && typeof params.toolCall === 'object' ? params.toolCall as Record<string, unknown> : {}
              await this.assertWorkspace()
              const allowed = Boolean(options.requestApproval && await options.requestApproval(title, description, approvalSignal, undefined, undefined, false))
              await this.assertWorkspace()
              if (approvalSignal.aborted) { pendingPermissions.delete(permissionId); return }
              const operationId = text(toolCall.toolCallId, 200) || text(toolCall.id, 200)
              const operation = acpFileOperation(toolCall.kind)
              if (allowed && operation && operationId) await fileChanges?.begin(operationId, operation, toolCall)
              const choice = choices.find(option => option.kind === (allowed ? 'allow_once' : 'reject_once'))
              client?.respond(permissionId, { outcome: choice ? { outcome: 'selected', optionId: choice.optionId } : { outcome: 'cancelled' } })
              trace('approval-resolved', { operationId: String(permissionId), durationMs: Math.round(performance.now() - approvalStarted), allowed })
              options.onMeaningfulProgress?.()
              pendingPermissions.delete(permissionId)
              options.onStreamPhase?.(pendingPermissions.size ? 'waiting-approval' : allowed ? 'running-tools' : 'waiting-model')
            } catch {
              if (approvalSignal.aborted) { pendingPermissions.delete(permissionId); return }
              client?.respond(permissionId, { outcome: { outcome: 'cancelled' } })
              pendingPermissions.delete(permissionId)
              trace('approval-failed', { operationId: String(permissionId), durationMs: Math.round(performance.now() - approvalStarted) })
              options.onStreamPhase?.(pendingPermissions.size ? 'waiting-approval' : 'waiting-model')
            }
          })
          return
        }
        if (message.method !== 'session/update') return
        const params = message.params ?? {}
        if (params.sessionId !== sessionId || !params.update || typeof params.update !== 'object') return
        const update = params.update as Record<string, unknown>
        if (update.sessionUpdate === 'config_option_update' && Array.isArray(update.configOptions)) {
          if (connection) connection.configOptions = update.configOptions
          this.service.observeRuntimeConfiguration(update.configOptions)
        } else if (update.sessionUpdate === 'agent_thought_chunk' && antigravityMeaningfulACPUpdate(message)) {
          options.onMeaningfulProgress?.()
          options.onStreamPhase?.(pendingPermissions.size ? 'waiting-approval' : toolStarted.size ? 'running-tools' : 'waiting-model')
        } else if (update.sessionUpdate === 'agent_message_chunk') {
          const content = update.content && typeof update.content === 'object' ? update.content as Record<string, unknown> : {}
          const delta = typeof content.text === 'string' ? content.text : ''
          const display = delta.slice(0, Math.max(0, 48_000 - outputChars))
          outputChars += delta.length
          if (delta) {
            if (firstText) { firstText = false; trace('first-model-text') }
            options.onMeaningfulProgress?.(); options.onStreamPhase?.(pendingPermissions.size ? 'waiting-approval' : 'streaming')
          }
          if (display) enqueue({ type: 'text', text: display })
          if (outputChars > 48_000 && outputChars - delta.length <= 48_000) binding?.status?.('The response exceeds Athena’s display limit. The native session keeps the full response.')
        } else if (update.sessionUpdate === 'tool_call' || update.sessionUpdate === 'tool_call_update') {
          const id = text(update.toolCallId, 200)
          if (!id) return
          const previous = activities.get(id)
          const title = text(update.title, 120) || text(update.name, 120) || previous?.label || 'Antigravity action'
          const operation = acpFileOperation(update.kind) ?? previous?.operation
          const targetPaths = acpActivityTargets(update) ?? previous?.targetPaths
          const tool = text(update.kind, 50) || previous?.tool || 'agent'
          const status = update.status === 'completed' ? 'complete' : update.status === 'failed' ? 'error' : update.status === 'cancelled' ? 'cancelled' : 'running'
          const progress = antigravityToolProgressKey(update)
          if (previous?.progress === progress && previous?.targetPaths?.join('\0') === targetPaths?.join('\0') && status === 'running') return
          activities.set(id, { tool, label: title, progress, operation, targetPaths })
          if (!toolStarted.has(id)) { toolStarted.set(id, performance.now()); trace('tool-started', { operationId: id, tool }) }
          // ACP owns subprocess execution. This span includes native permission
          // waits and cannot be reported as command execution time.
          if (status !== 'running') { trace('tool-finished', { operationId: id, tool, status, observedToolDurationMs: Math.round(performance.now() - (toolStarted.get(id) ?? performance.now())) }); toolStarted.delete(id) }
          options.onMeaningfulProgress?.(); options.onStreamPhase?.(pendingPermissions.size ? 'waiting-approval' : status === 'running' ? 'running-tools' : 'waiting-model')
          const output = Array.isArray(update.content) ? update.content.flatMap(part => part?.type === 'content' && part.content?.type === 'text' && typeof part.content.text === 'string' ? [part.content.text] : []).join('\n') : ''
          enqueue({ type: 'activity', id, tool, label: title, status, targetPaths,
            imageOutputs: status === 'complete' && !options.voiceOnly ? acpActivityImages(update.content) : undefined,
            ...(output ? { fullOutput: redactOutput(output).slice(0, 70_000) } : {}) })
          if (fileChanges) {
            if (operation && status === 'running') void fileChanges.begin(id, operation, update)
            else if (status !== 'running') {
              let job!: Promise<void>
              job = fileChanges.finish(id, operation ?? null, update).then(changes => {
                if (changes.length) enqueue({ type: 'activity', id, tool, label: title, status, changes })
              }).finally(() => changeJobs.delete(job))
              changeJobs.add(job)
            }
          }
        }
      }
      await this.assertWorkspace()
      signal.throwIfAborted()
      if (computerServer) {
        computerActive = true
        blocks.push({type:'text', text:options.chatComputer!.policy})
      }
      binding?.persist({ ...state, lastMessageId: message.id })
      const prompt = client.request('session/prompt', { sessionId, prompt: blocks }, (options.contextSettings?.acpInactivityMinutes ?? 30) * 60_000, true)
      trace('prompt-submitted')
      options.onStreamPhase?.('waiting-model')
      void prompt.then(result => { complete = { ok: true, result }; wake?.(); wake = undefined }, error => { complete = { ok: false, error }; wake?.(); wake = undefined })
      while (true) {
        signal.throwIfAborted()
        const chunk = queued.shift()
        if (chunk) { yield chunk; continue }
        if (complete) {
          if (changeJobs.size) { await Promise.allSettled([...changeJobs]); continue }
          const finished = complete
          if (!finished.ok) throw finished.error
          if (finished.result.stopReason !== 'end_turn') throw new ChatError(`The native ACP agent stopped with ${String(finished.result.stopReason ?? 'no confirmed stop reason').slice(0, 80)}. Completed operations are saved. Athena did not resubmit or duplicate the native task.`)
          while (queued.length) yield queued.shift()!
          finishedNormally = true
          trace('prompt-completed', { outputChars, completedTools: activities.size })
          yield { type: 'done' }
          return
        }
        await new Promise<void>(resolve => { wake = resolve })
      }
    } catch (error) {
      trace('execution-failed', { cancelled: signal.aborted, errorType: error instanceof Error ? error.name : 'unknown' })
      if (error instanceof ChatError) throw error
      if (signal.aborted) throw new ChatError('Antigravity request was stopped by Athena or the user. Completed activity and partial responses remain saved.')
      const detail = error instanceof Error ? error.message.slice(0, 600) : 'Unknown runtime error.'
      if (/inactive for \d+ seconds/.test(detail)) throw new ChatError('Antigravity ACP stopped responding within the configured inactivity window. Review saved activity and workspace changes before continuing.')
      if (/quota|usage limit|rate limit|resource exhausted|not eligible/i.test(detail)) throw new ChatError(`Antigravity subscription or model limit: ${detail} No other provider was used.`)
      if (/auth|credential|sign.?in|login/i.test(detail)) throw new ChatError(`Antigravity authentication needs attention: ${detail} No other provider was used.`)
      if (/session closed|session.*ended|connection closed|exited|ended before/i.test(detail)) {
        options.onStreamPhase?.('disconnected')
        throw new ChatError('Antigravity ACP disconnected before finishing. Completed activity and partial responses remain saved; verify the current workspace before continuing.')
      }
      throw new ChatError(`Antigravity ACP could not complete this request: ${detail} No other provider was used.`)
    } finally {
      if (pendingPermissions.size) trace('pending-approvals-cancelled', { pendingApprovals: pendingPermissions.size })
      computerActive = false
      computerServer?.close()
      approvalAbort.abort()
      signal.removeEventListener('abort', onAbort)
      if (connection && finishedNormally && binding && !computerServer && !signal.aborted) this.service.keep(connection)
      else await client?.close()
      trace('execution-finished', { outputChars, toolCount: activities.size })
      release()
    }
  }
}
