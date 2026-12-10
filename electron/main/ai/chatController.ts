import { isViewedImage, readViewedImage, rememberActivityImages } from './activityImages'
import type { QuestionAnswers, QuestionRecord, NativeCodexQuestion } from '../../../shared/codex'
import { coalesceTimelineText, isReasoningActivity, type ActivityPage, type TimelineEvent } from '../../../shared/agent'
import { antigravityModes, antigravityModeUnavailable } from '../../../shared/antigravity'
import { redactOutput } from './agentCommands'
import { accountPreferenceKey, executionEngine, type ExecutionProvider } from '../../../shared/unifiedAccounts'
import type { RememberedPermissions } from '../permissions/rememberedPermissions'
import { createHash, randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import { AsyncLocalStorage } from 'node:async_hooks'
import { chatComputerInstruction } from '../../../shared/applicationAutomation'
import { chatInputSchema, emptyChatSnapshot, MAX_RESPONSE_LENGTH, type AIChunk, stripTrailingSourcesSection, type ChatMessage, type ChatPhase, type ChatResult, type ChatSnapshot, type GeneratedArtifact } from '../../../shared/chat'
import { MAX_ATTACHMENTS, MAX_DRAFT_LENGTH, invalidSessionCommandMessage, modelCapabilities, sessionCommandSchema, type Attachment, type ConversationConfig, type WorkspaceReference } from '../../../shared/conversations'
import { newConversation, type Conversation, type ConversationLibrary, type ConversationStorage } from './conversationRepository'
import { fitConversationHistory, recentContext } from './contextBudget'
import type { DeterministicActionResult, PreparedContext } from './AIProvider'
import { ChatError, type AIProvider } from './AIProvider'
import { log } from '../logger'
import type { AgentActivity, AgentApproval, ChangePreview } from '../../../shared/agent'
import type { ResponseInput } from 'openai/resources/responses/responses'
import type { ActionSpeechEvent } from '../voice/actionNarrator'
import { handsFreeReplySchema, type LocalInferenceTrace } from '../../../shared/handsFree'
import type { SlashCommandMeta } from '../../../shared/slashCommands'
import { contextDefaults, contextModelKey, type ContextSettings } from '../../../shared/context'
import { voiceReasoningEffort } from '../../../shared/voiceResponse'
import type { SubagentRun } from '../../../shared/subagents'
import { workflowSubagentRequirements } from './subagentWorkflow'
import type { AIOwnership, ConversationOrigin } from '../../../shared/aiOwnership'
import type { AutomationProgress } from '../../../shared/automation'
import { localInferenceSlots } from './localInferenceSlots'
import { choiceInteractionSchema, parseChoiceInteraction, sameChoice, type ChoiceInteraction } from '../../../shared/chatInteraction'
import { ContinuationController } from './continuationController'
import { classifyOperation } from './operationRisk'
import { StreamFault } from './streamRecovery'
import { nativeItemActivity } from './CodexAppServerProvider'
import { restoreCodexTimeline } from './codexHistoryTimeline'
import { codexImageUnavailable, importCodexImage, isCompletedCodexImage } from './codexImages'
import { codexVideoLinks, importCodexVideo } from './codexVideos'
import type { StreamFailureKind } from '../../../shared/streamDiagnostics'

function thirdPartyEffortKey(config: ConversationConfig): string | null {
  return config.accountRoute?.provider === 'third-party' && config.model ? `${config.accountRoute.accountId}:${config.model}` : null
}

function rememberThirdPartyEffort(config: ConversationConfig): void {
  const key = thirdPartyEffortKey(config)
  if (key) config.thirdPartyEfforts = { ...config.thirdPartyEfforts, [key]: config.effort }
}

function contextFingerprint(session: Conversation, messages: ChatMessage[]): string {
  return createHash('sha256').update(JSON.stringify({ model: session.config.model, accountRoute: session.config.accountRoute, effort: session.config.effort, mode: session.config.agentMode, workspaces: session.workspaces, messages: messages.map(({ id, content, attachments }) => ({ id, content, attachments })) })).digest('hex')
}

import { z } from 'zod'
import { isVideoOperation, mediaOperations, type MediaCommand } from '../../../shared/mediaGeneration'
import { MediaService, type MediaCreate } from '../media/mediaService'
import { MediaFailure } from '../media/protocols'
import type { ProjectTools } from './AIProvider'

interface ChatHooks {
  contextDefaults?(): ContextSettings
  rememberedPermissions?: RememberedPermissions
  origin?: ConversationOrigin
  provider(config: ConversationConfig, options?: { isolated: boolean; coding: boolean; purpose?: 'voice-planning'; executionProvider?: ExecutionProvider }): Promise<AIProvider>
  usageProviderId?(provider: AIProvider): string
  childModel?(config: ConversationConfig): import('../../../shared/unifiedAccounts').AccountModel | undefined
  accountIdentity?(): Promise<string | null>
  useCheckpoint?(): boolean
  effectiveModel?(): string | null
  modelSupportsEffort?(model: string | null, effort: ConversationConfig['effort'], route?: ConversationConfig['accountRoute']): boolean | undefined
  executionProvider?(session: Conversation): ExecutionProvider
  defaultAccountRoute?(provider: ExecutionProvider): ConversationConfig['accountRoute']
  nativeExecution?(session:Conversation):boolean
  prepareACPComputer?(session: Conversation, user: ChatMessage, signal: AbortSignal): ProjectTools | undefined
  requiresChatComputer?(session: Conversation, instruction: string): boolean
  prepareACPAttachments?(session: Conversation, user: ChatMessage, signal: AbortSignal): Promise<PreparedContext['attachments']>
  releaseCursor?(id: string): void
  releaseAntigravity?(id: string): void
  nativeHistory?(session:Conversation):Promise<Array<{turn:import('./codexProtocol/v2/Turn').Turn;items:import('./codexProtocol/v2/ThreadItemEntry').ThreadItemEntry[]}>>
  nativeHistoryPages?(session:Conversation): AsyncIterable<{
    turn:import('./codexProtocol/v2/Turn').Turn; items:import('./codexProtocol/v2/ThreadItemEntry').ThreadItemEntry[]; done?:boolean
  }>
  codexVideoRoots?(session: Conversation): Promise<string[]>
  prepareNative?(session: Conversation, messages: ChatMessage[], signal: AbortSignal): Promise<{cwd:string;writableRoots:string[];computer?:ProjectTools;computerUnavailable?:string;context:PreparedContext}>
  prepare?(session: Conversation, messages: ChatMessage[], signal: AbortSignal, voiceOnly?: boolean): Promise<PreparedContext>
  voiceApproval?(request: Omit<AgentApproval, 'id'>, signal: AbortSignal): Promise<boolean>
  voiceActionAudit?(tool: string, status: 'started' | 'completed' | 'failed' | 'cancelled', durationMs?: number): void
  resolveVoiceCommand?(session: Conversation, request: string, requestId: string, signal: AbortSignal): Promise<DeterministicActionResult>
  resolveComputerCommand?(session: Conversation, request: string, requestId: string, signal: AbortSignal): Promise<DeterministicActionResult>
  authorized?(id: string): boolean
  workspaceRoot?(id: string): Promise<string>
  workspaceOnly?(): boolean
  changed(snapshot: ChatSnapshot, streamingMessageId?: string): void
  borrowSnapshots?: boolean
  phase(phase: ChatPhase, ownership?: AIOwnership, source?: 'floating-voice'): void
  beforeAction?(event: ActionSpeechEvent): Promise<string | undefined>
  visualTurn?(reply:ChatMessage):void
  taskEnded?(sessionId: string, message: ChatMessage): void
  voiceTimeoutMs?(): number
  adaptiveVoiceReasoning?(): boolean
  resolveCommand?(session: Conversation, command: SlashCommandMeta, text: string, signal: AbortSignal): Promise<string>
  maxConcurrent?(): number
  resource?: 'local' | 'remote'
  isViewed?(sessionId: string): boolean
  mediaChanged?(job: import('../../../shared/mediaGeneration').MediaJob):void
  executionEnded?(event: { sessionId: string; title: string; executionId: string; status: 'complete' | 'failed'; unreadCount: number }): void
  approvalChanged?(event: { sessionId: string; title: string; approvalId: string; action: 'required' | 'resolved'; summary?: string; projectId?: string; projectName?: string; taskId?: string }): void
  unreadChanged?(count: number): void
  activityImagesAllowed?(): boolean
  storeArtifact?(input: { name: string; mimeType: string; bytes: Uint8Array; provider?: string }): Promise<import('../../../shared/chat').GeneratedArtifact>
}
interface Generation { nativeCompletedBeforeBrowserPause?:boolean; browserSuccessor?: ChatMessage; canAdoptComputer?: boolean; queueContext: string; config: ConversationConfig; executionProvider?: ExecutionProvider; id: string; abort: AbortController; timeout?: ReturnType<typeof setTimeout>; queued: boolean; controllerReserved?: boolean; releaseResource?: () => void; startedAt: number; activityTimeout?: boolean; resumeTimeout?: () => void }
export class ChatController {
  private contextPolicy(session = this.current()): ContextSettings { return { ...contextDefaults(), ...this.hooks.contextDefaults?.(), ...session.config.contextSettings } }
  private readonly executionScope = new AsyncLocalStorage<string>()
  private readonly states = new Map<string, ChatSnapshot>()
  private readonly generations = new Map<string, Generation>()
  private readonly publishTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly approvals = new Map<string, { id: string; settled: Promise<void>; resolve(allow: boolean, remember?: boolean): void }>()
  private readonly queue: Array<{ id: string; start(): void }> = []
  private revision = 0
  private running = 0
  private drainingPaused = false
  private get scopedId(): string { return this.executionScope.getStore() ?? this.library.activeId }
  private get state(): ChatSnapshot {
    const id = this.scopedId
    let state = this.states.get(id)
    if (!state) { state = { ...emptyChatSnapshot(), messages: this.getSession(id)?.messages ?? [] }; this.states.set(id, state) }
    return state
  }
  private get generation(): Generation | undefined { return this.generations.get(this.scopedId) }
  private set generation(value: Generation | undefined) { if (value) this.generations.set(this.scopedId, value); else this.generations.delete(this.scopedId) }
  private get approval() { return this.approvals.get(this.scopedId) }
  private set approval(value: { id: string; settled: Promise<void>; resolve(allow: boolean, remember?: boolean): void } | undefined) { if (value) this.approvals.set(this.scopedId, value); else this.approvals.delete(this.scopedId) }
  private get publishTimer() { return this.publishTimers.get(this.scopedId) }
  private set publishTimer(value: ReturnType<typeof setTimeout> | undefined) { if (value) this.publishTimers.set(this.scopedId, value); else this.publishTimers.delete(this.scopedId) }
  private disposed = false
  private voiceMessages: ChatMessage[] = []
  private voiceSearchPreview?: { sessionId: string; message: ChatMessage }
  private cursorModelNotice?: string
  private voiceActivities = new Map<string, { tool: string; startedAt: number }>()
  private voiceAbort?: AbortController
  private voicePause?:{wait:Promise<void>;release:()=>void}
  setVoicePaused(paused:boolean) {
    if(!this.voiceAbort || this.voiceAbort.signal.aborted)return false
    if(paused && !this.voicePause){
      let release!:()=>void
      const wait=new Promise<void>(resolve=>{release=resolve})
      this.voicePause={wait,release}
    }else if(!paused){this.voicePause?.release();this.voicePause=undefined}
    return true
  }
  async beforeVoiceStep(signal:AbortSignal) {
    signal.throwIfAborted()
    const pause = this.voicePause
    if (pause) await new Promise<void>((resolve, reject) => {
      const cancelled = () => reject(new ChatError('Voice response cancelled.'))
      signal.addEventListener('abort', cancelled, {once:true})
      pause.wait.then(() => { signal.removeEventListener('abort', cancelled); resolve() })
      if (signal.aborted) cancelled()
    })
    signal.throwIfAborted()
  }
  private voiceOwnership?: AIOwnership
  private library: ConversationLibrary
  private mediaFocus?: { sessionId: string; messageId: string; requestedAt: number }
  focusMedia(messageId: string): boolean {
    const session = this.getSession(this.library.activeId)
    const index = session?.messages.findIndex(m=>m.id===messageId && (m.mediaJob || m.artifacts?.length))
    if (!session || index === undefined || index < 0) return false
    this.pageSize = Math.max(this.pageSize,session.messages.length-index)
    this.mediaFocus = { sessionId:session.id, messageId, requestedAt:Date.now() }
    this.publish(true)
    return true
  }
  private pageSize = 60
  private saveTimer?: ReturnType<typeof setTimeout>
  private storageFailed = false
  private childCancellations = new Map<string, { sessionId: string; cancel(): void }>()
  private permissionVersions = new Map<string, number>()
  private executionProvider(session = this.current()): ExecutionProvider | undefined {
    return session.config.accountRoute?.provider ?? this.hooks.executionProvider?.(session) ?? (this.hooks.resource === 'local' ? 'local' : undefined)
  }
  interactiveAntigravity(session = this.current()): boolean { return this.executionProvider(session) === 'antigravity' }
  private isCodexSession(session: Conversation): boolean {
    const provider = this.executionProvider(session)
    return provider ? executionEngine(provider) === 'codex-app-server' : this.hooks.nativeExecution?.(session) === true
  }
  childModel(config: ConversationConfig) { return this.hooks.childModel?.(config) }
  async childProvider(config: ConversationConfig, accountId: string | null): Promise<AIProvider> {
    if (this.hooks.resource === 'local' && config.accountRoute) throw new ChatError('This local conversation cannot launch an online account through its local runtime. Choose Inherit parent model for local workers, or start the worker from an online conversation.')
    if ((await this.hooks.accountIdentity?.() ?? null) !== accountId) throw new ChatError('The selected account changed. Continue with the original account before launching a sub-agent.')
    const parent = this.generation?.executionProvider ?? this.executionProvider()
    if (parent === 'local' && (config.accountRoute && config.accountRoute.provider !== 'local' || config.model !== this.current().config.model)) throw new ChatError('Local workers must inherit the active local model.')
    if (parent === 'third-party') {
      const parentRoute = this.generation?.config.accountRoute ?? this.current().config.accountRoute ?? this.hooks.defaultAccountRoute?.(parent)
      if (config.accountRoute && (config.accountRoute.provider !== parent || config.accountRoute.accountId !== parentRoute?.accountId)) {
        throw new ChatError('Third-Party Inference workers must use the parent’s inference configuration. Choose Inherit parent model or a worker from the same configuration.')
      }
      config = { ...config, accountRoute: parentRoute }
    }
    if (parent === 'subscription' || config.accountRoute?.provider === 'subscription') {
      throw new ChatError('A fallback or delegated Athena sub-agent cannot start Codex. Native Codex owns sub-agents in Codex conversations.')
    }
    if (parent === 'cursor' || config.accountRoute?.provider === 'cursor') throw new ChatError('Cursor runs its own native sub-agents inside the Cursor conversation.')
    if (parent === 'antigravity' || config.accountRoute?.provider === 'antigravity') throw new ChatError('Personal Antigravity sessions accept directly supervised chat. Choose an authorized worker account.')
    // A selected worker account comes from the explicitly saved Sub-agents
    // setting. Inherited workers keep the parent execution binding.
    const provider = await this.hooks.provider(config, { isolated: true, coding: true, executionProvider: parent })
    if (provider.nativeCodex) throw new ChatError('The selected worker adapter resolved to Codex. No sub-agent was started.')
    if ((parent === 'third-party' || config.accountRoute?.provider === 'third-party') &&
      (provider.nativeAgent || provider.nativeAntigravity || provider.nativeCursor || !provider.inferenceConfiguration || !provider.verifyProjectTools)) {
      throw new ChatError('Third-Party Inference workers require Athena Sandbox. No sub-agent was started.')
    }
    return provider
  }
  activeExecution(): ChatMessage | undefined { return this.state.messages.find((entry) => entry.id === this.generation?.id) }
  recordBrowserLimit(checkpoint?: import('../../../shared/agent').BrowserCheckpoint, blocker?: string): void {
    const execution = this.activeExecution()?.execution
    if (!execution || execution.browserBlocked) return
    execution.browserBlocked = true
    execution.browserCheckpoint = checkpoint
    execution.budgetNotice = blocker ?? (checkpoint && `Athena chat computer operation limit reached · ${checkpoint.engine} · ${checkpoint.used}/${checkpoint.maximum} · ${checkpoint.target ?? 'no verified tab'}. Pending: ${checkpoint.pending}.`)
    if (!this.save()) {
      if (checkpoint) checkpoint.safe=false
      throw new ChatError('Could not save the browser checkpoint. Check available storage before resuming.')
    }
    this.publish(true)
  }
  recordSearchAttempts(attempts: import('../../../shared/searchOutcome').SearchAttempt[]): void {
    const checkpoint = this.activeExecution()?.execution?.taskCheckpoint
    if (!checkpoint) return
    checkpoint.searchAttempts = attempts.slice(-24)
    checkpoint.updatedAt = Date.now()
    this.save()
  }
  subagentRecords(sessionId: string): Array<{ activityId: string; run: SubagentRun }> {
    return this.getSession(sessionId)?.messages.flatMap((message) => message.execution?.activities.flatMap((activity) => activity.subagent ? [{ activityId: activity.id, run: activity.subagent }] : []) ?? []) ?? []
  }
  registerChildCancellation(id: string, sessionId: string, cancel: () => void): () => void {
    this.childCancellations.set(id, { sessionId, cancel })
    return () => { this.childCancellations.delete(id) }
  }
  updateSubagent(activityId: string, run: SubagentRun): void {
    const activity = this.library.sessions.flatMap((session) => session.messages).flatMap((message) => message.execution?.activities ?? []).find((entry) => entry.id === activityId)
    if (!activity) return
    activity.subagent = run
    activity.summary = run.result?.summary ?? run.error ?? run.progress ?? 'Queued for isolated execution.'
    activity.status = ['queued', 'running'].includes(run.status) ? 'running' : run.status === 'completed' ? 'complete' : run.status === 'cancelled' ? 'cancelled' : 'error'
    activity.finishedAt = run.finishedAt
    this.publish()
    if (activity.status !== 'running') this.save()
  }
  async beforeAction(tool: string, input: unknown, signal: AbortSignal): Promise<void> {
    const generation = this.generation
    signal.throwIfAborted()
    if (!generation) {await this.beforeVoiceStep(signal);return}
    let text: string | undefined
    try { text = await this.hooks.beforeAction?.({ sessionId: this.current().id, messageId: generation.id, tool, input, signal, ownership: this.activeExecution()?.ownership }) }
    catch { /* Speech availability must not turn an authorized action into a failure. */ }
    signal.throwIfAborted()
    if (this.generation !== generation) throw new ChatError('This task is no longer active.')
    if (text) {
      const execution = this.state.messages.find((message) => message.id === generation.id)?.execution
      if (execution) {
        execution.activities.push({ id: randomUUID(), tool: 'voice_acknowledgment', label: text, summary: 'Spoken acknowledgment started.', startedAt: Date.now(), finishedAt: Date.now(), status: 'complete' })
        this.publish()
      }
    }
  }
  private checkpointTask(reply: ChatMessage, session: Conversation): void {
    const execution = reply.execution
    if (!execution?.taskCheckpoint) return
    const checkpoint = execution.taskCheckpoint
    checkpoint.updatedAt = Date.now()
    checkpoint.completedOperationIds = execution.activities.filter((activity) => activity.status === 'complete').map((activity) => activity.id)
    checkpoint.modifiedFiles = [...new Set(execution.activities.flatMap((activity) => activity.changes?.filter((change) => change.status === 'applied').map((change) => change.path) ?? []))]
    checkpoint.verificationOperationIds = execution.activities.filter((activity) => activity.status === 'complete' && /^(run_|execute_command|inspect_errors)/.test(activity.tool)).map((activity) => activity.id)
    const latest = (predicate: (tool: string, label: string) => boolean) => [...execution.activities].reverse().find((activity) => predicate(activity.tool, activity.label))
    const gate = <Success extends string>(activity: typeof execution.activities[number] | undefined, success: Success): 'not-run' | 'running' | 'failed' | 'blocked' | Success => {
      if (!activity) return 'not-run'
      if (activity.status === 'running') return 'running'
      if (activity.status === 'complete') return success
      return /permission|not authorized|disabled|blocked|EPERM|EACCES|declined/i.test(activity.summary ?? '') ? 'blocked' : 'failed'
    }
    checkpoint.verificationGates = {
      productionBuild: gate(latest((tool, label) => tool === 'run_build' || (tool === 'execute_command' && /\b(?:npm|pnpm|yarn)\s+run\s+build(?:\s|$)/i.test(label))), 'passed'),
      developmentServer: gate(latest((tool) => tool === 'start_dev_server'), 'ready'),
      browserVerification: gate(latest((tool) => tool === 'verify_local_app'), 'passed'),
    }
    const gitStatus = [...execution.activities].reverse().find((activity) => activity.tool === 'git_status' && activity.status === 'complete' && activity.fullOutput)
    if (gitStatus?.fullOutput) {
      try {
        const output = JSON.parse(gitStatus.fullOutput)?.output
        const branch = typeof output === 'string' ? /^## ([A-Za-z0-9._/-]{1,200})(?:\s|$)/.exec(output)?.[1]?.split('...')[0] : undefined
        if (branch) checkpoint.lastKnownBranch = branch
      } catch { /* Older activity records may not have structured Git output. */ }
    }
    checkpoint.requiredApprovalId = execution.approval?.id
    checkpoint.continuationAttempts = Math.max(checkpoint.control?.continuations ?? 0, execution.recovery?.reason === 'max_output_tokens' ? execution.recovery.attempts : 0)
    checkpoint.provider = execution.providerId
    checkpoint.model = execution.modelId ?? checkpoint.model
    checkpoint.resumable = this.contextPolicy(session).safeTaskRecovery && (reply.status !== 'complete' || checkpoint.control?.status === 'blocked' || checkpoint.control?.status === 'waiting-user') && checkpoint.pendingActions.length > 0
    checkpoint.workspaceIds = session.workspaces.map((workspace) => workspace.id)
  }
  private timeline(reply: ChatMessage, kind: 'started' | 'text' | 'activity' | 'status', text?: string, activityId?: string, textItemId?: string, createdAt = Date.now()): void {
    if (kind === 'text' && !text) return
    const entries = reply.execution?.timeline
    if (!entries) return
    const previous = entries.at(-1)
    if (kind === 'text' && previous?.kind === 'text' && previous.textItemId === textItemId) {
      previous.text = (previous.text ?? '') + (text ?? '')
      return
    }
    const event = { id: randomUUID(), kind, createdAt, ...(text ? { text } : {}), ...(activityId ? { activityId } : {}), ...(textItemId ? { textItemId } : {}) }
    if (previous && createdAt < previous.createdAt) {
      const index = entries.findIndex(entry => entry.createdAt > createdAt)
      if (index >= 0) { entries.splice(index, 0, event); return }
    }
    entries.push(event)
  }
  activity(tool: string, label: string, parentActivityId?: string): string {
    if (this.voiceAbort && !this.generation) {
      this.voiceAbort.signal.throwIfAborted()
      const id = randomUUID(), startedAt = Date.now()
      this.voiceActivities.set(id, { tool, startedAt })
      const progress = this.state.automationProgress ?? { id: this.voiceOwnership?.correlationId ?? randomUUID(), task: 'Voice automation', phase: 'running' as const, cancelTarget: 'voice' as const, startedAt, updatedAt: startedAt, steps: [] }
      if (progress.steps.length >= 64) throw new ChatError('Voice automation reached its activity limit. Review completed actions before continuing.')
      progress.steps.push({ id, label: tool.replaceAll('_', ' '), status: 'running', startedAt })
      progress.phase = 'running'; progress.updatedAt = startedAt
      this.setAutomationProgress(progress)
      this.hooks.voiceActionAudit?.(tool, 'started')
      return id
    }
    const reply = this.state.messages.find((entry) => entry.id === this.generation?.id)
    const execution = reply?.execution
    if (!execution) throw new ChatError('No active execution is available for this operation.')
    const id = randomUUID()
    execution.activities.push({ id, tool, label, startedAt: Date.now(), status: 'running', ...(parentActivityId ? { parentActivityId } : {}) })
    if (tool === 'wait_subagents') execution.streamPhase = 'waiting-subagents'
    if (reply && !parentActivityId) this.timeline(reply, 'activity', undefined, id)
    execution.updatedAt = Date.now(); if (reply) this.trimActivity(reply); this.phase('thinking'); this.publish(); return id
  }
  updateActivityOutput(id: string, output: string): void {
    const activity = this.state.messages.find((entry) => entry.id === this.generation?.id)?.execution?.activities.find((entry) => entry.id === id)
    if (!activity || activity.status !== 'running') return
    const bounded = output.slice(0, 70_000)
    if (activity.fullOutput === bounded) return
    activity.fullOutput = bounded
    this.generation?.resumeTimeout?.()
    if (!this.publishTimer) this.publishTimer = setTimeout(() => this.publish(), 120)
  }
  updateActivityLabel(id: string, label: string): void {
    const activity = this.state.messages.find((entry) => entry.id === this.generation?.id)?.execution?.activities.find((entry) => entry.id === id)
    if (!activity || activity.status !== 'running') return
    if (!label.trim()) return
    activity.label = label.trim().slice(0, 300)
    this.publish()
  }
  finishActivity(id: string, result: Pick<AgentActivity, 'status' | 'summary' | 'changes' | 'fullOutput' | 'exitCode' | 'rawCommand'>): void {
    const voice = this.voiceActivities.get(id)
    if (voice) {
      const progress = this.state.automationProgress, step = progress?.steps.find(item => item.id === id)
      const status = result.status === 'complete' ? 'complete' : result.status === 'cancelled' ? 'cancelled' : 'failed'
      if (progress && step) { step.status = status; step.finishedAt = Date.now(); step.message = status === 'complete' ? 'Verified tool result received.' : 'Operation did not complete. Review the returned error.'; progress.phase = progress.steps.some(item => item.status === 'running') ? 'running' : status; progress.updatedAt = Date.now(); this.setAutomationProgress(progress) }
      this.hooks.voiceActionAudit?.(voice.tool, status === 'complete' ? 'completed' : status, Date.now() - voice.startedAt)
      this.voiceActivities.delete(id)
      return
    }
    const session = this.library.sessions.find((entry) => entry.messages.some((message) => message.execution?.activities.some((activity) => activity.id === id)))
    const reply = session?.messages.find((message) => message.execution?.activities.some((activity) => activity.id === id))
    const execution = reply?.execution
    const activity = execution?.activities.find((entry) => entry.id === id)
    if (activity && execution) { Object.assign(activity, result, { finishedAt: Date.now() }); if (activity.tool === 'wait_subagents' && execution.streamPhase === 'waiting-subagents') execution.streamPhase = 'running-tools'; if (!execution.finishedAt) execution.updatedAt = Date.now(); if (reply && session) this.checkpointTask(reply, session); this.publish() }
  }
  stageChanges(id: string, changes: ChangePreview[]): void {
    const execution = this.state.messages.find((entry) => entry.id === this.generation?.id)?.execution
    const activity = execution?.activities.find((entry) => entry.id === id)
    if (activity) { activity.changes = changes; this.publish(); this.save() }
  }
  private fullAccessApprovalAllowed(request: Omit<AgentApproval, 'id'>): boolean {
    const session = this.current(), workspace = session.workspaces[0]
    return request.fullAccessEligible !== false && !!workspace && session.config.agentMode === 'full-access' && session.config.fullAccessWorkspaceId === workspace.id && this.hooks.authorized?.(workspace.id) === true && this.hooks.workspaceOnly?.() === true
  }
  async approveVoiceOperation(request: Omit<AgentApproval, 'id'>, signal: AbortSignal, manual: () => Promise<boolean>): Promise<boolean> {
    signal.throwIfAborted()
    if (this.generation) return false
    if (this.fullAccessApprovalAllowed(request)) { log('permission.automatic_approval', { sessionId: this.current().id, mode: 'full-access', source: 'voice' }); return true }
    const accepted = await manual()
    return accepted && !signal.aborted
  }
  approve(request: Omit<AgentApproval, 'id'>, signal: AbortSignal, nativeRemember?: () => void): Promise<boolean> {
    const session = this.current()
    const execution = session.messages.find((entry) => entry.id === this.generation?.id)?.execution
    if (signal.aborted) return Promise.resolve(false)
    const pending = this.approval
    if (pending) {
      const owner = this.generation
      return new Promise(resolve => {
        const cancel = () => resolve(false)
        signal.addEventListener('abort', cancel, { once: true })
        void pending.settled.then(() => {
          signal.removeEventListener('abort', cancel)
          resolve(!signal.aborted && this.generation === owner ? this.approve(request, signal, nativeRemember) : false)
        })
      })
    }
    if (!execution) return this.voiceAbort && !this.voiceAbort.signal.aborted ? this.hooks.voiceApproval?.(request, signal) ?? Promise.resolve(false) : Promise.resolve(false)
    const workspace = session.workspaces[0]
    const record = (decision: 'automatic' | 'manual' | 'rejected') => {
      if ((execution.permissionDecisions?.length ?? 0) < 1000) {
        (execution.permissionDecisions ??= []).push({ id: randomUUID(), title: request.title.slice(0, 300), decision, at: Date.now(), ...(workspace ? { workspaceId: workspace.id } : {}) })
        execution.updatedAt = Date.now()
        this.publish(); this.save()
      }
    }
    const rememberScope = this.hooks.rememberedPermissions?.eligible(request.rememberScope)
    if (rememberScope && this.hooks.rememberedPermissions?.allows(rememberScope, { sessionId: session.id, origin: this.hooks.origin, taskId: this.generation?.id })) { record('automatic'); return Promise.resolve(true) }
    if (this.fullAccessApprovalAllowed(request)) {
      log('permission.automatic_approval', { sessionId: session.id, workspaceId: workspace!.id, operation: request.title, mode: 'full-access' })
      record('automatic')
      return Promise.resolve(true)
    }
    const id = randomUUID(); execution.approval = { ...request, rememberScope, id }; execution.updatedAt = Date.now()
    const generation = this.generation
    if (generation?.activityTimeout) clearTimeout(generation.timeout)
    this.hooks.approvalChanged?.({ sessionId: session.id, title: session.title, approvalId: id, action: 'required', summary: request.title, projectId: session.workspaces[0]?.id, projectName: session.workspaces[0]?.name, taskId: this.generation?.id })
    return new Promise((resolve) => {
      let settled = false
      let notify!: () => void
      const answered = new Promise<void>(done => { notify = done })
      const finish = (allow: boolean, remember = false) => {
        if (settled) return
        if (allow && remember && request.nativeRememberLabel && nativeRemember && !signal.aborted) nativeRemember()
        else if (allow && remember) {
          if (!rememberScope || !this.hooks.rememberedPermissions || signal.aborted) throw new Error('This permission cannot be remembered.')
          const current = this.hooks.rememberedPermissions.eligible(rememberScope)
          if (JSON.stringify(current) !== JSON.stringify(rememberScope)) throw new Error('Permission scope changed. Deny this request and retry.')
          this.hooks.rememberedPermissions.grant(rememberScope)
        }
        settled = true
        signal.removeEventListener('abort', cancelled); if (this.approval?.id === id) this.approval = undefined; execution.approval = undefined; this.hooks.approvalChanged?.({ sessionId: session.id, title: session.title, approvalId: id, action: 'resolved' }); generation?.resumeTimeout?.(); if (!signal.aborted) record(allow ? 'manual' : 'rejected'); this.publish(); notify(); resolve(allow) }
      const cancelled = () => finish(false)
      this.approval = { id, settled: answered, resolve: finish }; signal.addEventListener('abort', cancelled, { once: true }); this.publish()
    })
  }
  changeReverted(change: ChangePreview): void {
    for (const message of this.current().messages) for (const activity of message.execution?.activities ?? []) {
      const stored = activity.changes?.find((entry) => entry.id === change.id)
      if (stored) Object.assign(stored, change)
    }
    this.publish()
  }
  constructor(private hooks: ChatHooks, private storage?: ConversationStorage) {
    const session = newConversation()
    this.library = { version: 1, activeId: session.id, sessions: [session] }
    try { if (storage) this.library = storage.load() }
    catch { this.storageFailed = true; this.state.error = 'Conversation history could not be read. Your saved data has not been overwritten. Restore the conversation store from a backup before restarting.' }
    this.state.messages = this.current().messages
  }
  current(): Conversation { return this.library.sessions.find((session) => session.id === this.scopedId)! }
  private media?: MediaService
  private mediaHost = {
    session: (id: string) => this.getSession(id),
    persist: (session: Conversation, message: ChatMessage, notify?: boolean) => {
      message.ownership ??= {origin:this.hooks.origin??'online-chat',sessionId:session.id,correlationId:message.id}
      session.updatedAt = Date.now()
      if (message.mediaJob) this.recordMediaJobTimeline(session, message)
      if (notify && !(this.hooks.isViewed?.(session.id) ?? session.id === this.library.activeId)) {
        session.unreadCompletion = message.mediaJob?.status === 'ready' ? 'complete' : 'failed'
        const event = { mediaMessageId:message.id, sessionId: session.id, title: session.title, executionId: message.id, status: session.unreadCompletion, unreadCount: this.unreadCount() }
        this.hooks.unreadChanged?.(event.unreadCount)
        this.hooks.executionEnded?.(event)
      }
      if (!this.save()) throw new MediaFailure('Media state could not be saved. Check disk space before retrying.')
      if(message.mediaJob)this.hooks.mediaChanged?.(message.mediaJob)
      this.publish(true)
    },
  }
  private recordMediaJobTimeline(session: Conversation, media: ChatMessage): void {
    const existingParent = session.messages.find(message => message.execution?.timeline?.some(
      event => event.kind === 'media-job' && event.mediaMessageId === media.id))
    const activeId = this.generations.get(session.id)?.id
    const parent = existingParent ?? session.messages.find(message => message.id === activeId)
    const events = parent?.execution?.timeline
    if (!parent || !events) return
    if (!existingParent) {
      const request = session.messages.slice(0, session.messages.indexOf(parent)).findLast(message => message.role === 'user')
      if (request?.id !== media.mediaJob?.requestId) return
      events.push({ id: randomUUID(), kind: 'media-job', mediaMessageId: media.id, createdAt: media.createdAt })
    }
    if (media.mediaJob?.status === 'ready') {
      for (const artifact of media.artifacts ?? []) this.recordArtifactEvent(parent, artifact, media.id)
    }
  }
  attachMedia(service: MediaService): void {
    this.media = service
    for (const s of this.library.sessions) service.recover(this.mediaHost, s)
  }
  mediaIntent(text: string) { return this.media?.intent(this.current(), text) }
  async importMedia(sessionId:string,file:import('../media/protocols').MediaFile,name:string,parentId?:string){
    const session=this.getSession(sessionId)
    if(!this.media||!session||this.selectedSessionId()!==sessionId)throw new ChatError('Select the source conversation again.')
    await this.media.importSource(this.mediaHost,session,file,name,parentId)
    return {ok:true}
  }
  mediaCommand(command: MediaCommand) {
    if (!this.media) throw new ChatError('Media generation is unavailable.')
    if (command.action === 'catalog') return this.media.catalog(command.sessionId ? this.getSession(command.sessionId) ?? this.current() : this.current(),command.includedOnly).then(catalog => ({ ...catalog, history:this.library.sessions.flatMap(s=>s.messages.filter(m=>m.mediaJob).map(m=>({id:m.id,date:m.createdAt,provider:m.mediaJob!.provider??'Routing',status:m.mediaJob!.status}))).sort((a,b)=>b.date-a.date).slice(0,30) }))
    const session = this.getSession(command.sessionId)
    if (!session || command.sessionId !== this.selectedSessionId()) throw new ChatError('Switch to the target conversation first.')
    if (command.action === 'compose') {
      if (command.operation && command.mode && isVideoOperation(command.operation) !== (command.mode === 'video')) throw new ChatError('The requested operation does not match the generation mode.')
      if (command.parentId && !session.messages.some(m => m.artifacts?.some(a => a.id === command.parentId) || m.attachments?.some(a => a.id === command.parentId))) throw new ChatError('Source media is unavailable in this conversation.')
      session.config.mediaMode = command.mode
      session.config.mediaParentId = command.mode ? command.parentId : undefined
      session.config.mediaOperation = command.mode && command.operation && !['image','video'].includes(command.operation) ? command.operation as NonNullable<typeof session.config.mediaOperation> : undefined
      this.publish()
      return { ok: true }
    }
    if(command.action==='video-metadata')return this.media.videoMetadata(this.mediaHost,session,command).then(()=>({ok:true}))
    if(command.action==='frame')return this.importMedia(session.id,{bytes:command.bytes,mime:'image/png'},'Video frame.png',command.parentId)
    if(command.action==='remove-asset')return this.media.removeAsset(this.mediaHost,session,command.id).then(()=>({ok:true}))
    if(command.action==='import')throw new ChatError('Select a source file using the file picker.')
    if (command.action === 'generate') return this.createMediaMessage(session, command)
    const message = session.messages.find(m => m.id === command.messageId)
    if (!message) throw new ChatError('The media request no longer exists.')
    if(command.action==='cancel-provider')return this.media.cancelProvider(this.mediaHost,session,message).then(()=>({ok:true}))
    this.media.control(this.mediaHost, session, message, command.action, command.route)
    return { ok: true }
  }
  private createMediaMessage(session: Conversation, request: MediaCreate): ChatResult {
    if (!this.media || this.disposed || this.generation || session.messages.length >= 9998) return {ok:false,message:'Wait for the active response or open a new conversation.'}
    if (session.messages.some(m => m.requestId === request.requestId)) return {ok:true}
    const user: ChatMessage = { id: randomUUID(), requestId: request.requestId, role:'user', content:request.prompt, createdAt:Date.now(),status:'complete',attachments:session.attachments.splice(0) }
    session.messages.push(user)
    if (session.title === 'New conversation') session.title = request.prompt.slice(0,72)
    session.draft = ''
    try { this.media.create(this.mediaHost, session, request); return {ok:true} }
    catch(e){ session.messages.push({id:randomUUID(),role:'assistant',content:e instanceof MediaFailure?e.message:'Media generation could not start.',createdAt:Date.now(),status:'error'});this.publish();return {ok:true} }
  }
  mediaTools(session:Conversation,request:ChatMessage):ProjectTools|undefined {
    if(!this.media)return
    const schema=z.object({operation:z.enum(mediaOperations),prompt:z.string().trim().min(1).max(12000)}).strict()
    const { $schema, ...parameters }=z.toJSONSchema(schema)
    return {definitions:[{name:'generate_media',description:'Generate or edit an image, animated GIF, or video for this conversation. Returns a tracked generation request. Report completion only after a verified media artifact exists.',parameters}],
      assertAccess:()=>{if(!this.getSession(session.id))throw new ChatError('Conversation unavailable.')},parallelSafe:()=>false,
      execute:async(name,input,signal)=>{
        if(name!=='generate_media')throw new ChatError('Unknown media tool.')
        const args=schema.parse(input), target=this.getSession(session.id)
        if(!target||!target.messages.some(m=>m.id===request.id))throw new ChatError('The generation request is no longer active.')
        const previous=target.messages.find(m=>m.mediaJob?.requestId===request.id)
        if(previous)return JSON.stringify({messageId:previous.id,status:previous.mediaJob!.status})
        const allowed=await this.approve({title:'Generate media for this conversation?',description:args.prompt,fullAccessEligible:false},signal)
        if(!allowed)throw new ChatError('Media generation declined.')
        signal.throwIfAborted()
        const m=this.media!.create(this.mediaHost,target,{requestId:request.id,...args,options:{}})
        return JSON.stringify({messageId:m.id,status:m.mediaJob!.status})
      }}
  }
  selectedSessionId(): string { return this.library.activeId }
  hasActiveExecutions(): boolean { return this.generations.size > 0 }
  workspaceExecuting(workspaceId: string): boolean {
    return this.library.sessions.some(session => session.workspaces.some(workspace => workspace.id === workspaceId)
      && (this.generations.has(session.id) || [...this.childCancellations.values()].some(child => child.sessionId === session.id)))
  }
  invalidateWorkspaceContext(workspaceId: string): void {
    for (const session of this.library.sessions) if (session.workspaces.some(workspace => workspace.id === workspaceId)) session.contextCheckpoint = undefined
    this.save()
  }
  interruptWorkspace(workspaceId: string, message: string): void {
    this.drainingPaused = true
    try {
      for (const session of this.library.sessions) if (session.workspaces.some(workspace => workspace.id === workspaceId)) {
        for (const child of this.childCancellations.values()) if (child.sessionId === session.id) child.cancel()
        this.stopSession(session.id, message, true)
      }
      this.invalidateWorkspaceContext(workspaceId)
    } finally { this.drainingPaused = false; this.drain() }
  }
  getSession(id: string): Conversation | undefined { return this.library.sessions.find((session) => session.id === id) }
  pendingApprovals(): Array<{ sessionId: string; title: string; approvalId: string; summary: string; projectId?: string; projectName?: string; taskId?: string }> {
    return this.library.sessions.flatMap(session => session.messages.flatMap(message => { const approval = message.execution?.approval; return approval && this.approvals.get(session.id)?.id === approval.id ? [{ sessionId: session.id, title: session.title, approvalId: approval.id, summary: approval.title, projectId: session.workspaces[0]?.id, projectName: session.workspaces[0]?.name, taskId: message.id }] : [] }))
  }
  workspaceReferences(): WorkspaceReference[] {
    const unique = new Map<string, WorkspaceReference>()
    for (const workspace of this.library.sessions.flatMap((session) => session.workspaces)) if (!unique.has(workspace.id)) unique.set(workspace.id, workspace)
    return [...unique.values()]
  }
  search(query: string): string[] {
    const term = query.toLowerCase()
    return this.library.sessions.filter((session) => session.title.toLowerCase().includes(term) || session.messages.some((message) => message.content.toLowerCase().includes(term))).map((session) => session.id)
  }
  initializeModel(model: string | null): void { if (!this.current().config.model && model) { this.current().config.model = model; this.publish() } }
  selectCursorModel(model: string | null, notice?: string): void {
    const session = this.current()
    session.config.model = model
    session.config.cursorModel = model
    delete session.config.cursorPendingModel
    session.config.effort = 'auto'
    this.cursorModelNotice = notice
    this.publish()
  }
  setCursorModelNotice(notice?: string): void { this.cursorModelNotice = notice; this.publish() }
  queueCursorModel(model: string): void {
    this.current().config.cursorPendingModel = model
    this.publish()
  }
  setAutomationProgress(progress?: AutomationProgress): void {
    this.state.automationProgress = progress ? structuredClone(progress) : undefined
    this.publish(true)
  }
  async proposeComputerAction(prompt:string, signal:AbortSignal,format:{instructions:string;schema:Record<string,unknown>}):Promise<string> {
    const session=this.current()
    const provider=await this.hooks.provider(session.config,{isolated:true,coding:false,purpose:'voice-planning'})
    if(provider.nativeAgent)throw new ChatError('Select a model that supports planning without an autonomous coding environment, or use a local planning model.')
    const message:ChatMessage={id:randomUUID(),role:'user',status:'complete',createdAt:Date.now(),content:prompt}
    let output=''
    for await(const chunk of provider.streamMessage([message],{signal,effort:session.config.effort,structuredOutput:format.schema,
      context:{attachments:[],sources:[],repositoryText:'',realtimeInstructions:format.instructions}})){
      signal.throwIfAborted()
      if(chunk.type==='text')output+=chunk.text
      if(output.length>8000)throw new ChatError('The native planner exceeded its response limit.')
      if(chunk.type==='done')return output
    }
    throw new ChatError('The native planning response was interrupted.')
  }
  private applyPendingCursorModel(): void {
    const pending = this.current().config.cursorPendingModel
    if (pending) this.selectCursorModel(pending)
  }
  snapshot(borrow = false): ChatSnapshot {
    const session = this.getSession(this.library.activeId)!
    const state = this.states.get(session.id) ?? { ...emptyChatSnapshot(), messages: session.messages }
    const snapshot = { ...state, nativeCodex:session.nativeCodex, codexAccess:session.codexAccess, mediaFocus: this.mediaFocus?.sessionId===session.id && Date.now()-this.mediaFocus.requestedAt<15000 ? this.mediaFocus : undefined, revision: this.revision, error: this.storageFailed ? 'Saved history is unreadable. New changes cannot be saved until the conversation store is restored from a backup and Athena is restarted.' : state.error, cursorModelNotice: this.cursorModelNotice, messages: session.messages.slice(-this.pageSize), sessionId: session.id, config: session.config, draft: session.draft,
      attachments: session.attachments, workspaces: session.workspaces.map((workspace) => ({ ...workspace, authorized: this.hooks.authorized?.(workspace.id) ?? false })),
      sessions: this.library.sessions.map(({ id, title, createdAt, updatedAt, config, workspaces, unreadCompletion, messages }) => { const approval = [...messages].reverse().find((message) => message.execution?.approval)?.execution?.approval; return { id, title, createdAt, updatedAt, config, project: workspaces[0], executionStatus: approval ? 'waiting-approval' as const : messages.at(-1)?.nativeCodexQuestion && this.generations.has(id) ? 'waiting-input' as const : this.generations.get(id)?.queued ? 'queued' as const : this.generations.has(id) ? 'running' as const : messages.at(-1)?.execution?.status === 'waiting-auth' || /Request interrupted when Athena closed/.test(messages.at(-1)?.error ?? '') ? 'paused' as const : undefined, ...(approval ? { pendingApprovalId: approval.id } : {}), unreadCompletion } }).sort((a, b) => b.updatedAt - a.updatedAt), hasMore: session.messages.length > this.pageSize,
      voiceSearchPreview: this.voiceSearchPreview?.sessionId === session.id ? this.voiceSearchPreview.message : undefined }
    return borrow ? snapshot : structuredClone(snapshot)
  }
  /** A transient voice-only turn using the selected provider, model, effort and project retrieval.
   * Voice messages never enter ConversationLibrary; cited search answers may be previewed in a snapshot. */
  async answerHandsFree(input: unknown, progress?: (event: { type: 'model-start' | 'text' | 'trace'; text?: string; trace?: LocalInferenceTrace }) => void, delegate?: (signal:AbortSignal) => Promise<{ok:boolean; text?:string; message?:string}>, prepareDelegatedContext?: (signal:AbortSignal)=>Promise<PreparedContext>): Promise<{ ok: boolean; text?: string; message?: string }> {
    const parsed = handsFreeReplySchema.safeParse(input)
    if (!parsed.success) return { ok: false, message: 'I didn’t catch that. Please try again.' }
    if (this.disposed) return { ok: false, message: 'Voice conversation is unavailable.' }
    if (this.generation) return { ok: false, message: 'I’m in the middle of another task. Say “Athena, cancel the task” if you want me to stop it.' }
    if (this.voiceAbort) return { ok: false, message: 'I’m already responding to your last voice request.' }
    const session = this.current()
    const user: ChatMessage = { id: randomUUID(), role: 'user', content: parsed.data.text, status: 'complete', createdAt: Date.now() }
    const diagnosticDirect = parsed.data.diagnosticDirect === true
    this.setAutomationProgress(undefined)
    const traceId = parsed.data.id ?? user.id
    const messages = diagnosticDirect || prepareDelegatedContext ? [user] : [...this.voiceMessages, user]
    const abort = new AbortController()
    this.voiceAbort = abort
    const ownership: AIOwnership = { origin: this.hooks.origin ?? 'online-chat', sessionId: session.id, correlationId: user.id }
    this.voiceOwnership = ownership
    this.hooks.phase('thinking', ownership, 'floating-voice')
    let timedOut = false
    let releaseLocalInference: (() => void) | undefined
    let voiceTools: ProjectTools | undefined
    const timeoutMs = Math.max(30_000, Math.min(600_000, this.hooks.voiceTimeoutMs?.() ?? 120_000))
    let timeout: ReturnType<typeof setTimeout> | undefined
    let removeAbortListener = () => {}
    const cancelled = new Promise<never>((_resolve, reject) => {
      const onAbort = () => reject(new ChatError('Voice response cancelled.'))
      abort.signal.addEventListener('abort', onAbort, { once: true })
      removeAbortListener = () => abort.signal.removeEventListener('abort', onAbort)
    })
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => { timedOut = true; abort.abort(); reject(new ChatError('That voice response took too long. Please try again or increase the voice AI timeout in Settings → Voice.')) }, timeoutMs)
    })
    const run = async () => {
      if (!diagnosticDirect && this.hooks.resolveVoiceCommand) {
        const actionStarted = performance.now()
        log('voice.trace', { traceId, stage: 'deterministic-action-resolution-start' })
        const action = await this.hooks.resolveVoiceCommand(session, parsed.data.text, traceId, abort.signal)
        log('voice.trace', { traceId, stage: action.handled ? 'deterministic-action-resolution-complete' : 'deterministic-action-not-matched', action: action.action ?? 'none', durationMs: Math.round(performance.now() - actionStarted) })
        if (abort.signal.aborted || this.voiceAbort !== abort) throw new ChatError('Voice response cancelled.')
        if (action.handled) {
          const answer = action.text?.trim()
          if (!answer) throw new ChatError('The requested action did not return a verified result.')
          const assistant: ChatMessage = { id: randomUUID(), role: 'assistant', content: answer, status: 'complete', createdAt: Date.now() }
          this.voiceMessages = [...this.voiceMessages, user, assistant]
          while (this.voiceMessages.length > 20 || this.voiceMessages.reduce((total, message) => total + message.content.length, 0) > 16_000) this.voiceMessages.splice(0, 2)
          return action.success === false ? { ok: false, message: answer } : { ok: true, text: answer }
        }
      }
      if (delegate) return delegate(abort.signal)
      if (this.hooks.resource === 'local') {
        const waiting = performance.now()
        log('voice.trace', { traceId, stage: 'local-inference-slot-wait-start', mode: diagnosticDirect ? 'direct' : 'normal' })
        releaseLocalInference = await localInferenceSlots.acquire(abort.signal)
        log('voice.trace', { traceId, stage: 'local-inference-slot-ready', waitMs: Math.round(performance.now() - waiting) })
      }
      const providerStarted = performance.now()
      log('voice.trace', { traceId, stage: 'provider-initialization-start', mode: diagnosticDirect ? 'direct' : 'normal', model: session.config.model ?? this.hooks.effectiveModel?.() ?? 'selected-local-model' })
      const provider = await this.hooks.provider({ ...session.config }, { isolated: false, coding: false, purpose: 'voice-planning' })
      if (abort.signal.aborted || this.voiceAbort !== abort) throw new ChatError('Voice response cancelled.')
      log('voice.trace', { traceId, stage: 'provider-initialization-complete', durationMs: Math.round(performance.now() - providerStarted), model: provider.modelId ?? session.config.model ?? 'selected-local-model' })
      let context: PreparedContext | undefined
      if (!diagnosticDirect) {
        const contextStarted = performance.now()
        log('voice.trace', { traceId, stage: 'context-preparation-start' })
        context = prepareDelegatedContext ? await prepareDelegatedContext(abort.signal) : await this.hooks.prepare?.(session, messages, abort.signal, true)
        log('voice.trace', { traceId, stage: 'context-preparation-complete', durationMs: Math.round(performance.now() - contextStarted), tools: context?.projectTools?.definitions.length ?? 0, repositoryCharacters: context?.repositoryText.length ?? 0 })
      } else log('voice.trace', { traceId, stage: 'context-preparation-bypassed', mode: 'direct' })
      // The temporary voice turn keeps the selected provider/model, while a
      // simple greeting does not advertise tools it cannot possibly need.
      if (/^(?:hi|hello|hey|thanks|thank you|good (?:morning|afternoon|evening)|how are you|tell me a joke)[!?.\s]*$/i.test(parsed.data.text)) context && (context.projectTools = undefined)
      const requiresAction = !diagnosticDirect && /^(?:(?:hey )?athena[, ]+)?(?:(?:please|can you|could you|would you)\s+)*(?:open|switch|launch|click|scroll|inspect|send|submit|type|create|rename|delete|move|select|pause|play|press|change|set|search|upload|download|drag|navigate|attach|close|restore|minimize|maximize)\b/i.test(parsed.data.text.trim())
      const retrievedSearch = /^(?:(?:please|can you)\s+)*search\b/i.test(parsed.data.text.trim()) && Boolean(context?.webSources?.length)
      let completedCalls = 0, failure: string | undefined
      const nativeReceipts: string[] = []
      const executedTools = new Set<string>()
      if (context?.projectTools) {
        voiceTools = context.projectTools
        const base = voiceTools
        if (prepareDelegatedContext && provider.nativeAgent) throw new ChatError('This native agent runs its own tools. Choose a model supporting Athena-managed tools for voice planning.')
        context.projectTools = {...base, execute: async (name, input, signal) => {
          signal.throwIfAborted()
          await this.beforeVoiceStep(signal)
          const output = await base.execute(name, input, signal)
          signal.throwIfAborted()
          let receipt: {ok?:boolean; error?:unknown; message?:string; verified?:boolean} = {}
          try { receipt = JSON.parse(output) ?? {} } catch { /* Some read-only tools return plain text. */ }
          if (receipt.ok === false || receipt.error || receipt.verified === false) {
            failure = receipt.message || 'An automation step could not be verified. Inspect the target before retrying.'
          } else {
            completedCalls++
            executedTools.add(name)
            if ((name.startsWith('athena_') || name === 'point_at_window') && receipt.message) nativeReceipts.push(receipt.message)
          }
          return output
        }}
      }
      const effort = voiceReasoningEffort(parsed.data.text, provider.modelId ?? session.config.model ?? this.hooks.effectiveModel?.() ?? null, session.config.effort, this.hooks.adaptiveVoiceReasoning?.() ?? true)
      let text = '', complete = false
      progress?.({ type: 'model-start' })
      for await (const chunk of provider.streamMessage(messages, { signal: abort.signal, effort, context, contextSettings: this.contextPolicy(session), voiceOnly: true,
        diagnosticDirect, traceId, onLocalInferenceTrace: event => {
          log('ai.local_inference_trace', { traceId, mode: diagnosticDirect ? 'direct' : 'normal', ...event })
          progress?.({ type: 'trace', trace: event })
        } })) {
        if (abort.signal.aborted || this.voiceAbort !== abort) throw new ChatError('Voice response cancelled.')
        if (chunk.type === 'done') { complete = true; break }
        if (chunk.type !== 'text') continue
        if (text.length + chunk.text.length > MAX_RESPONSE_LENGTH) throw new ChatError('That answer is too long for a voice reply. Ask me to make it shorter.')
        text += chunk.text
        // Tool-capable turns speak only after execution receipts are checked.
        // Ordinary conversation can still stream speech with low latency.
        if (chunk.text && !requiresAction && !context?.projectTools?.definitions.length) progress?.({ type: 'text', text: chunk.text })
      }
      if (failure) return {ok:false,message:failure}
      if (requiresAction && !completedCalls && !retrievedSearch) return {ok:false,message:'No tool verified that action. Please identify the target or choose a model that supports Athena tools.'}
      if (requiresAction && nativeReceipts.length) text = nativeReceipts.slice(-3).join(' ')
      else if (requiresAction && completedCalls && !/^(?:(?:please|can you)\s+)*(?:inspect|search)\b/i.test(parsed.data.text.trim())) {
        text = 'Executed ' + Array.from(executedTools).slice(-3).map(name=>name.replaceAll('_',' ')).join(', ') + '. Check the result before continuing.'
      }
      if (!complete || !text.trim()) throw new ChatError('I couldn’t finish that answer. Please try again.')
      const assistant: ChatMessage = { id: randomUUID(), role: 'assistant', content: text.trim(), status: 'complete', createdAt: Date.now() }
      if (!prepareDelegatedContext) this.voiceMessages = [...this.voiceMessages, user, assistant]
      if (context?.webSources?.length && !abort.signal.aborted && this.voiceAbort === abort) {
        this.voiceSearchPreview = { sessionId: session.id, message: assistant }
        this.publish()
      }
      while (this.voiceMessages.length > 20 || this.voiceMessages.reduce((total, message) => total + message.content.length, 0) > 16_000) this.voiceMessages.splice(0, 2)
      const failed = this.state.automationProgress?.steps.find(step => step.status === 'failed' || step.status === 'cancelled')
      if (failed) return { ok: false, message: this.state.automationProgress?.message ?? 'An automation step did not complete. Completed actions are preserved; review the activity before continuing.' }
      return { ok: true, text: assistant.content }
    }
    try {
      return await Promise.race([run(), deadline, cancelled])
    } catch (error) {
      if (timedOut) return { ok: false, message: 'That voice response took too long. Please try again or increase the voice AI timeout in Settings → Voice.' }
      return { ok: false, message: error instanceof ChatError ? error.userMessage : 'I couldn’t reach the selected AI provider. Please try again.' }
    } finally {
      if (timeout) clearTimeout(timeout)
      removeAbortListener()
      await voiceTools?.dispose?.()
      for (const id of this.voiceActivities.keys()) this.finishActivity(id, { status: abort.signal.aborted ? 'cancelled' : 'error' })
      releaseLocalInference?.(); releaseLocalInference = undefined
      if (this.voiceAbort === abort) {
        this.voicePause?.release();this.voicePause=undefined
        this.voiceAbort = undefined
        this.hooks.phase('idle', ownership, 'floating-voice')
        this.voiceOwnership = undefined
      }
    }
  }
  cancelHandsFreeReply(): void {
    this.voicePause?.release();this.voicePause=undefined
    this.voiceAbort?.abort()
    this.voiceAbort = undefined
    if (this.voiceOwnership) this.hooks.phase('idle', this.voiceOwnership, 'floating-voice')
    this.voiceOwnership = undefined
  }
  clearHandsFreeContext(): void { this.cancelHandsFreeReply(); this.voiceMessages = [] }
  private save(progressOnly = false): boolean {
    clearTimeout(this.saveTimer); this.saveTimer = undefined
    if (this.storageFailed) return false
    for (const session of this.library.sessions) for (const reply of session.messages) if (reply.execution?.status === 'working') this.checkpointTask(reply, session)
    try {
      const progress = progressOnly ? new Map([...this.generations].map(([session, generation]) => [session, generation.id])) : undefined
      this.storage?.save(this.library, progress?.size ? progress : undefined)
      return true
    }
    catch { this.state.error = 'Could not save conversation history. Check disk space and folder permissions; keep Athena open and retry.'; return false }
  }
  sessionChanged(): void { const session = this.current(); if (!this.isCodexSession(session) && session.config.agentMode === 'full-access' && session.config.fullAccessWorkspaceId !== session.workspaces[0]?.id) session.config.agentMode = 'ask'; session.updatedAt = Date.now(); this.publish() }
  addAttachments(id: string, attachments: Attachment[]): void {
    const session = this.getSession(id)
    if (!session) throw new ChatError('Conversation is no longer available.')
    if (session.attachments.length + attachments.length > MAX_ATTACHMENTS) throw new ChatError(`Attach up to ${MAX_ATTACHMENTS} files per message.`)
    if (!attachments.length) return
    session.attachments.push(...attachments)
    if (!this.save()) {
      session.attachments.splice(-attachments.length)
      throw new ChatError('Athena could not save these attachments. Try attaching them again.')
    }
    this.publish()
  }
  addWorkspace(id: string, workspace: WorkspaceReference): void {
    const session = this.getSession(id)
    if (!session) throw new ChatError('Conversation is no longer available.')
    for (const conversation of this.library.sessions) conversation.workspaces = conversation.workspaces.map((entry) => entry.id === workspace.id ? { ...workspace } : entry)
    if (!session.workspaces.some((entry) => entry.id === workspace.id)) { if (session.workspaces.length >= 8) throw new ChatError('Connect up to 8 projects per conversation.'); if (!this.isCodexSession(session) && !session.workspaces.length && session.config.agentMode === 'full-access') session.config.agentMode = 'ask'; session.workspaces.push(workspace) }
    this.publish()
  }
  consolidateWorkspace(workspace: WorkspaceReference, legacyIds: string[]): void {
    const aliases = new Set([workspace.id, ...legacyIds])
    for (const session of this.library.sessions) {
      const matched = session.workspaces.some((entry) => aliases.has(entry.id))
      session.workspaces = session.workspaces.filter((entry) => !aliases.has(entry.id))
      if (matched) session.workspaces.unshift({ ...workspace })
    }
  }
  openWorkspace(workspace: WorkspaceReference, legacyIds: string[]): void {
    const activeId = this.library.activeId
    this.consolidateWorkspace(workspace, legacyIds)
    const active = this.getSession(activeId)
    const existing = active?.workspaces.some((entry) => entry.id === workspace.id)
      ? active
      : this.library.sessions
        .filter((session) => session.workspaces.some((entry) => entry.id === workspace.id))
        .sort((left, right) => right.updatedAt - left.updatedAt)[0]
    if (existing) {
      this.switchTo(existing.id)
    } else {
      const current = this.current()
      const reusable = current.title === 'New conversation' && !current.messages.length && !current.attachments.length && !current.draft && !current.workspaces.length
      if (reusable) {
        current.workspaces = [{ ...workspace }]
        current.config.agentMode = 'ask'
        this.switchTo(current.id)
      } else {
        if (this.library.sessions.length >= 500) throw new ChatError('Archive an old conversation before adding another project (500 conversations maximum).')
        const session = newConversation(current.config)
        session.config.agentMode = 'ask'
        session.workspaces = [{ ...workspace }]
        this.library.sessions.push(session)
        this.switchTo(session.id)
      }
    }
    this.publish()
  }
  renameProject(id: string, name: string): void {
    for (const session of this.library.sessions) session.workspaces = session.workspaces.map((workspace) => workspace.id === id ? { ...workspace, name } : workspace)
    this.publish()
  }
  removeProject(id: string): ChatResult {
    const removed = this.library.sessions.filter((session) => session.workspaces.some((workspace) => workspace.id === id))
    if (!removed.length) return { ok: false, message: 'Project no longer exists.' }
    const activeRemoved = removed.some((session) => session.id === this.library.activeId)
    for (const session of removed) this.stopSession(session.id, 'Project removed. Completed work remains recorded.')
    try { for (const session of removed) this.storage?.archive(session) }
    catch { return { ok: false, message: 'Could not archive every project conversation. Nothing was deleted.' } }
    this.library.sessions = this.library.sessions.filter((session) => !removed.some((entry) => entry.id === session.id))
    for (const session of removed) { this.media?.release(session); this.discardSessionState(session.id) }
    if (!this.library.sessions.length) this.library.sessions.push(newConversation(removed.find((session) => session.id === this.library.activeId)?.config ?? removed[0].config))
    if (activeRemoved) {
      const next = [...this.library.sessions].sort((left, right) => right.updatedAt - left.updatedAt)[0]
      this.switchTo(next.id)
    }
    this.publish()
    this.hooks.unreadChanged?.(this.unreadCount())
    return { ok: true }
  }
  command(input: unknown, resolvedCommand?: SlashCommandMeta): ChatResult {
    const parsed = sessionCommandSchema.safeParse(input)
    if (!parsed.success) return { ok: false, message: invalidSessionCommandMessage(input) }
    if (this.disposed) return { ok: false, message: 'Invalid conversation operation.' }
    const command = parsed.data
    if (command.action === 'codex-answer') {
      const pending=this.nativeAnswers.get(command.eventId)
      if (!pending || pending.record.status !== 'pending' || pending.sessionId !== command.id || pending.request.requestId !== command.requestId ||
        this.generations.get(command.id)?.id !== pending.executionId) return {ok:false,message:'This question is no longer pending.'}
      const { questions, provider } = pending.request
      const answers = command.answers
      const skipping = !Object.keys(answers).length && provider === 'Cursor'
      if (!skipping && (Object.keys(answers).length !== questions.length || questions.some(q => {
        const values = answers[q.id]?.answers
        return !values?.length || (!q.allowMultiple && values.length !== 1) || values.some(value => !value.trim() ||
          (q.options?.length && !q.isOther && !q.options.some(option => (option.value ?? option.label) === value)))
      }))) return {ok:false,message:'Select a valid answer for each question.'}
      pending.resolve(answers)
      return {ok:true}
    }
    if (command.action === 'create') {
      if (this.library.sessions.length >= 500) return { ok: false, message: 'Archive an old conversation before creating another (500 maximum).' }
      const project = command.workspaceId ? this.library.sessions.flatMap((session) => session.workspaces).find((workspace) => workspace.id === command.workspaceId) : undefined
      if (command.workspaceId && !project) return { ok: false, message: 'Project is no longer available. Select its folder again.' }
      const session = newConversation(this.current().config); if (project) session.workspaces.push({ ...project }); this.library.sessions.push(session); this.switchTo(session.id)
    } else {
      const session = this.getSession(command.id)
      if (!session) return { ok: false, message: 'Conversation no longer exists.' }
      if (command.action === 'cancel-subagent') {
        for (const [id, child] of this.childCancellations) if (child.sessionId === session.id && (!command.subagentId || command.subagentId === id)) child.cancel()
        return { ok: true }
      }
      if (command.action === 'agent-approval') {
        const approval = this.approvals.get(session.id)
        if (approval?.id !== command.approvalId) return { ok: false, message: 'This approval is no longer pending.' }
        try { approval.resolve(command.allow, command.remember); return { ok: true } }
        catch { return { ok: false, message: 'Permission could not be saved or its scope changed. No operation was approved. Retry, deny, or use Allow once.' } }
      }
      if (command.action === 'cursor-mode' || (command.action === 'agent-mode' || command.action === 'project-permissions') && this.executionProvider(session) === 'cursor') {
        if (this.executionProvider(session) !== 'cursor') return { ok:false, message:'Select a Cursor account for this operation.' }
        const mode = command.action === 'cursor-mode' ? command.mode : command.mode === 'read-only' ? 'ask' : command.mode === 'ask' ? 'agent' : undefined
        if (!mode) return { ok:false, message:'Cursor ACP supports Agent with native approvals, Plan, and Ask.' }
        session.config.cursorMode = mode
        session.config.agentMode = mode === 'agent' ? 'ask' : 'read-only'
        if (command.action === 'project-permissions') session.config.contextSettings = { ...this.contextPolicy(session), allowProjectCommands:command.allowCommands, allowProjectDeletion:command.allowDeletion }
        this.save(); this.publish(); return {ok:true}
      }
      if ((command.action === 'agent-mode' || command.action === 'project-permissions') && this.executionProvider(session) === 'antigravity') {
        if (!antigravityModes[command.mode]) return { ok: false, message: antigravityModeUnavailable }
        session.config.agentMode = command.mode
        this.publish(); this.save()
        return { ok: true }
      }
      if (command.action === 'agent-mode') {
        if (this.isCodexSession(session)) {
          if (command.mode === 'full-access' && !session.config.codexFullAccessConfirmed && command.confirmed !== true) return {ok:false,message:'Confirm unrestricted Codex Full Access in the composer before enabling it.'}
          session.config.agentMode = command.mode
          if (command.mode === 'full-access') session.config.codexFullAccessConfirmed = true
          // Leave the active generation and its native approval requests untouched.
          // The next submission captures this independently persisted selection.
        } else {
          const workspace = session.workspaces[0]
          if (command.mode === 'full-access') {
            if (!workspace || this.hooks.authorized?.(workspace.id) !== true) return { ok: false, message: 'Connect and authorize a project before enabling Full Access.' }
            if (this.hooks.workspaceOnly?.() !== true) return { ok: false, message: 'Full Access requires Project Only filesystem scope so automatic approvals cannot reach outside this workspace.' }
            if (session.config.fullAccessWorkspaceId !== workspace.id && command.confirmed !== true) return { ok: false, message: 'Confirm the Full Access warning for this conversation and project before enabling it.' }
          }
          if (session.config.agentMode === command.mode) return { ok: true }
          const wasRunning = this.generations.has(session.id)
          if (wasRunning) this.stopSession(session.id, `Project permission mode changed from ${session.config.agentMode ?? 'ask'} to ${command.mode}. The active request was stopped to prevent it from continuing with stale permissions; completed operations remain recorded.`)
          this.permissionVersions.set(session.id, (this.permissionVersions.get(session.id) ?? 0) + 1)
          log('ai.permission_mode_changed', { sessionId: session.id, previousMode: session.config.agentMode ?? 'ask', nextMode: command.mode, permissionStateVersion: this.permissionVersions.get(session.id)!, cancelledActiveRequest: wasRunning })
          session.config.agentMode = command.mode
          if (command.mode === 'full-access') session.config.fullAccessWorkspaceId = workspace!.id
          if (command.mode === 'advanced' || command.mode === 'full-access') session.config.contextSettings = { ...this.contextPolicy(session), allowProjectCommands: true, ...(command.mode === 'full-access' ? { allowProjectDeletion: true } : {}) }
          session.contextCheckpoint = undefined
        }
      }
      if (command.action === 'project-permissions') {
        if (command.mode === 'full-access') return { ok: false, message: 'Enable Full Access from the composer and confirm its warning.' }
        if (!session.workspaces.length) return { ok: false, message: 'Connect a project before changing project permissions.' }
        if (session.config.agentMode === command.mode && session.config.contextSettings?.allowProjectDeletion === command.allowDeletion && session.config.contextSettings?.allowProjectCommands === command.allowCommands) return { ok: true }
        const wasRunning = this.generations.has(session.id)
        if (wasRunning) this.stopSession(session.id, 'Project permissions were changed. The active request was stopped to prevent it from continuing with stale permissions; completed operations remain recorded.')
        this.permissionVersions.set(session.id, (this.permissionVersions.get(session.id) ?? 0) + 1)
        log('ai.project_permissions_changed', { sessionId: session.id, nextMode: command.mode, permissionStateVersion: this.permissionVersions.get(session.id)!, cancelledActiveRequest: wasRunning })
        session.config.agentMode = command.mode
        session.config.contextSettings = { ...this.contextPolicy(session), allowProjectDeletion: command.allowDeletion, allowProjectCommands: command.allowCommands }
        session.contextCheckpoint = undefined
      }
      if (command.action === 'configure-context') {
        if (this.generation) return { ok: false, message: 'Stop the request before changing context limits.' }
        session.config.contextSettings = command.settings
      }
      if (command.action === 'switch') this.switchTo(command.id)
      if (command.action === 'rename') { session.title = command.title; session.updatedAt = Date.now() }
      if (command.action === 'delete') {
        if (this.generations.has(command.id)) {
          if (!command.confirmed) return { ok: false, message: 'This conversation still has a running task. Confirm that you want to stop it and delete the conversation.' }
          this.stopSession(command.id)
        }
        try { this.storage?.archive(session) } catch { return { ok: false, message: 'Could not archive the conversation. Nothing was deleted.' } }
        if (session.nativeCursor) this.hooks.releaseCursor?.(session.nativeCursor.id)
        if (session.nativeAntigravity) this.hooks.releaseAntigravity?.(session.nativeAntigravity.id)
        this.media?.release(session)
        this.library.sessions = this.library.sessions.filter((entry) => entry.id !== command.id)
        this.discardSessionState(command.id)
        this.hooks.unreadChanged?.(this.unreadCount())
        if (!this.library.sessions.length) this.library.sessions.push(newConversation(session.config))
        if (this.library.activeId === command.id) this.switchTo(this.library.sessions[0].id)
      }
      if (command.action === 'configure') {
        if (this.generations.has(session.id)) return { ok: false, message: 'Stop the response before switching models.' }
        if (JSON.stringify(command.config.accountRoute ?? null) !== JSON.stringify(session.config.accountRoute ?? null)) return { ok: false, message: 'Select a model from the intended account to change providers.' }
        if (command.config.agentMode === 'full-access' && (this.isCodexSession({...session,config:command.config}) ? !session.config.codexFullAccessConfirmed : session.config.agentMode !== 'full-access' || session.config.fullAccessWorkspaceId !== session.workspaces[0]?.id)) return { ok: false, message: 'Enable Full Access from the composer and confirm its warning.' }
        rememberThirdPartyEffort(session.config)
        session.config = { ...command.config, thirdPartyEfforts: { ...session.config.thirdPartyEfforts, ...command.config.thirdPartyEfforts }, fullAccessWorkspaceId: session.config.fullAccessWorkspaceId, codexFullAccessConfirmed:session.config.codexFullAccessConfirmed, effort: this.interactiveAntigravity(session) || (this.hooks.modelSupportsEffort?.(command.config.model, command.config.effort, command.config.accountRoute) ?? modelCapabilities(command.config.model).efforts.includes(command.config.effort)) ? command.config.effort : 'auto' }
      }
      if (command.action === 'configure-model') {
        if (this.generations.has(session.id)) return { ok: false, message: 'Stop the response before switching models.' }
        rememberThirdPartyEffort(session.config)
        session.config.model = command.model
        const saved = thirdPartyEffortKey(session.config)
        if (saved) session.config.effort = session.config.thirdPartyEfforts?.[saved] ?? 'auto'
        if (!this.interactiveAntigravity(session) && !(this.hooks.modelSupportsEffort?.(command.model, session.config.effort, session.config.accountRoute) ?? modelCapabilities(command.model).efforts.includes(session.config.effort))) session.config.effort = 'auto'
      }
      if (command.action === 'select-account-model') {
        if (this.hooks.resource === 'local') return { ok: false, message: 'Choose an installed local model for this conversation.' }
        if (this.generations.has(session.id)) return { ok: false, message: 'Stop this conversation before switching its account or model.' }
        const previousRoute = session.config.accountRoute
        const leavingThirdParty = previousRoute?.provider === 'third-party'
        const nextKey = accountPreferenceKey(command.route)
        const previousProvider = this.executionProvider(session)
        const boundRoute = previousRoute ?? (previousProvider ? this.hooks.defaultAccountRoute?.(previousProvider) : undefined)
        const accountChanged = boundRoute ? accountPreferenceKey(boundRoute) !== nextKey
          : previousProvider !== undefined && (previousProvider !== command.route.provider ||
            previousProvider === 'subscription' && command.route.accountId !== 'codex-local')
        rememberThirdPartyEffort(session.config)
        if (accountChanged) {
          const previousKey = previousRoute ? accountPreferenceKey(previousRoute) : accountPreferenceKey({provider: 'subscription', accountId: 'codex-local'})
          if (session.nativeCodex) (session.previousCodexThreads ??= {})[previousKey] = session.nativeCodex
          session.nativeCodex = session.previousCodexThreads?.[nextKey]
          session.codexAccess = undefined
          this.nativeHistoryReadAt.delete(session.id)
          if (session.config.agentMode !== 'read-only') session.config.agentMode = 'ask'
          session.config.codexFullAccessConfirmed = undefined
          session.config.fullAccessWorkspaceId = undefined
          if (session.config.contextSettings) {
            session.config.contextSettings.allowProjectCommands = false
            session.config.contextSettings.allowProjectDeletion = false
          }
          session.config.effort = 'auto'
        }
        session.config.accountRoute = command.route
        session.config.model = command.model
        delete session.config.cursorPendingModel
        session.config.cursorModel = command.route.provider === 'cursor' ? command.model : null
        const saved = thirdPartyEffortKey(session.config)
        if (saved) session.config.effort = session.config.thirdPartyEfforts?.[saved] ?? 'auto'
        else if (leavingThirdParty) session.config.effort = 'auto'
        if (!this.interactiveAntigravity(session) && !(this.hooks.modelSupportsEffort?.(command.model, session.config.effort, session.config.accountRoute) ?? modelCapabilities(command.model).efforts.includes(session.config.effort))) session.config.effort = 'auto'
        session.contextCheckpoint = undefined
      }
      if (command.action === 'configure-effort') {
        if (this.generations.has(session.id)) return { ok: false, message: 'Stop the response before changing reasoning effort.' }
        if (!(this.hooks.modelSupportsEffort?.(session.config.model, command.effort, session.config.accountRoute) ?? modelCapabilities(session.config.model).efforts.includes(command.effort))) return { ok: false, message: 'The selected model does not support that reasoning effort.' }
        session.config.effort = command.effort
        rememberThirdPartyEffort(session.config)
      }
      if (command.action === 'restore-turn-input') {
        const receipt = session.messages.flatMap(message => message.execution?.timeline ?? [])
          .find(event => event.kind === 'user-input' && event.id === command.inputId && event.delivery === 'unsent')
        if (!receipt || session.id !== this.library.activeId) return {ok:false,message:'This follow-up is unavailable.'}
        const draft = [session.draft, receipt.text].filter(Boolean).join('\n\n')
        const attachments = [...new Map([...session.attachments, ...(receipt.attachments ?? [])].map(attachment => [attachment.id, attachment])).values()]
        if (draft.length > MAX_DRAFT_LENGTH || attachments.length > MAX_ATTACHMENTS)
          return {ok:false,message:'Clear space in the composer before restoring this follow-up.'}
        const previousDraft = session.draft
        const previousAttachments = session.attachments
        session.draft = draft
        session.attachments = attachments
        receipt.delivery = 'restored'
        if (!this.save()) {
          session.draft = previousDraft
          session.attachments = previousAttachments
          receipt.delivery = 'unsent'
          return {ok:false,message:'Could not save the restored follow-up.'}
        }
      }
      if (command.action === 'draft') session.draft = command.text
      if (command.action === 'more' && session.id === this.library.activeId) this.pageSize += 60
      if (command.action === 'edit') {
        if (session.nativeCursor && this.executionProvider(session) === 'cursor') return {ok:false,message:'Cursor owns this session history. Send a correction in a new message.'}
        if (session.nativeAntigravity && this.interactiveAntigravity(session)) return {ok:false,message:'Antigravity owns this session history. Send a correction in a new message.'}
        if (session.nativeCodex || session.previousCodexThreads || session.messages.some(message => message.nativeTurnId)) return {ok:false,message:'Native Codex history cannot be rewritten here. Send a correction as a new message or create a new conversation.'}
        if (session.id !== this.library.activeId || this.generation) return { ok: false, message: 'Stop the response and select this conversation before editing.' }
        const index = session.messages.findIndex((message) => message.id === command.messageId && message.role === 'user')
        if (index < 0) return { ok: false, message: 'User message not found.' }
        if (session.messages.slice(index + 1).some((entry) => entry.execution?.activities.some((activity) => activity.changes?.length))) return { ok: false, message: 'This turn changed project files. Send a follow-up instead so its change history is preserved.' }
        session.messages[index].content = command.text
        session.messages[index].command = resolvedCommand
        session.contextCheckpoint = undefined
        session.messages.splice(index + 1); session.updatedAt = Date.now(); this.start(); return { ok: true }
      }
    }
    this.publish(); return { ok: true }
  }
  private switchTo(id: string): void {
    this.clearHandsFreeContext()
    this.library.activeId = id; this.pageSize = 60
    const session = this.current()
    if (session.unreadCompletion) { session.unreadCompletion = undefined; this.hooks.unreadChanged?.(this.unreadCount()) }
    this.state.messages = session.messages
    this.state.ownership = session.messages.at(-1)?.ownership
    void this.refreshNativeHistory(id).catch(()=>{})
  }
  private discardSessionState(id: string): void {
    clearTimeout(this.publishTimers.get(id))
    this.publishTimers.delete(id)
    this.approvals.delete(id)
    this.states.delete(id)
  }
  private publish(forceBroadcast = false, streamingMessageId?: string): void {
    clearTimeout(this.publishTimer); this.publishTimer = undefined
    this.revision++
    const reply=this.state.messages.at(-1)
    if (this.generation && reply?.id === this.generation.id && reply.status === 'streaming') {
      this.trimActivity(reply)
      this.hooks.visualTurn?.(reply)
    }
    if (!this.generations.size) this.save()
    else if (!this.saveTimer) this.saveTimer = setTimeout(() => this.save(true), 500)
    if (!this.disposed && (forceBroadcast || this.scopedId === this.library.activeId)) this.hooks.changed(this.snapshot(this.hooks.borrowSnapshots), streamingMessageId)
  }
  private unreadCount(): number { return this.library.sessions.filter((session) => !!session.unreadCompletion).length }
  unreadCompletions(): number { return this.unreadCount() }
  markViewed(): void {
    const session = this.getSession(this.library.activeId)
    if (!session?.unreadCompletion) return
    session.unreadCompletion = undefined
    this.hooks.unreadChanged?.(this.unreadCount())
    this.publish()
  }
  private phase(phase: ChatPhase): void {
    this.state.phase = phase
    this.state.ownership = this.state.messages.at(-1)?.ownership
    this.hooks.phase(phase, this.state.ownership)
  }
  send(input: unknown, resolvedCommand?: SlashCommandMeta, origin?: 'composer', choice?: ChoiceInteraction): ChatResult {
    if (this.interactiveAntigravity() && origin !== 'composer') return { ok: false, message: 'Submit this Antigravity request directly from the chat composer.' }
    const parsed = chatInputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, message: 'Enter a message of 1–12,000 characters.' }
    if (parsed.data.sessionId && parsed.data.sessionId !== this.library.activeId) return { ok: false, message: 'Conversation changed. Review your message and send again.' }
    if (parsed.data.requestId && this.state.messages.some((entry) => entry.requestId === parsed.data.requestId)) return { ok: true }
    if (this.disposed || this.generation || this.voiceAbort) return { ok: false, message: 'Wait for Athena, or stop the current response first.' }
    if (this.interactiveAntigravity() && this.running >= this.maxConcurrent()) return { ok: false, message: 'All chat execution slots are occupied. Send your Antigravity prompt when a slot is available.' }
    if (this.state.messages.length >= 9998) return { ok: false, message: 'Start a new conversation to continue (10,000 message limit).' }
    const session = this.current()
    // Ordinary Codex messages go to the native harness, including media intent.
    // Explicit media-mode commands remain a separately selected Athena feature.
    const op = choice || resolvedCommand || this.isCodexSession(session) || this.executionProvider(session) === 'antigravity' ? undefined : this.media?.intent(session, parsed.data.text)
    if (op) return this.createMediaMessage(session,{action:'generate',sessionId:session.id,requestId:parsed.data.requestId??randomUUID(),operation:op,prompt:parsed.data.text,parentId:session.attachments.some(a=>a.kind==='image'||a.kind==='video')?undefined:session.config.mediaParentId,options:{}})
    this.voiceSearchPreview = undefined
    if (!session.messages.length && session.title === 'New conversation') session.title = parsed.data.text.replace(/\s+/g, ' ').slice(0, 72)
    const userMessage: ChatMessage = { id: randomUUID(), role: 'user', content: parsed.data.text, status: 'complete', createdAt: Date.now(), attachments: session.attachments.splice(0), requestId: parsed.data.requestId, command: resolvedCommand }
    const prior = session.messages.at(-1)
    const priorChoice = choice ?? prior?.interaction
    if (prior?.role === 'assistant' && priorChoice && priorChoice.status !== 'answered') {
      prior.interaction = { ...priorChoice, status: 'answered', answerMessageId: userMessage.id, answer: userMessage.content }
    }
    this.state.messages.push(userMessage)
    session.draft = ''; session.updatedAt = Date.now()
    const continueTask = prior?.role === 'assistant' && prior.execution?.taskCheckpoint?.resumable === true && !resolvedCommand
      && (prior.interaction?.answerMessageId === userMessage.id || /^\s*(?:please\s+)?(?:continue|resume)(?: (?:the |this )?(?:unfinished |previous )?task)?[.!]?\s*$/i.test(userMessage.content))
    this.start(continueTask && this.contextPolicy().safeTaskRecovery)
    return { ok: true }
  }
  retry(): ChatResult {
    if (this.disposed || this.generation) return { ok: false, message: 'Stop the current response before retrying.' }
    const last = this.state.messages.at(-1)
    if (!last || last.role !== 'assistant') return { ok: false, message: 'There is no response to retry.' }
    if (last.mediaJob) return { ok: false, message: 'Use the media controls to track or explicitly generate another result.' }
    const session = this.current()
    const user = this.state.messages.findLast(message => message.role === 'user')
    const priorRoute = last.execution?.routing
    if (priorRoute?.engine === 'cursor-acp' && (this.executionProvider(session) !== 'cursor' || session.nativeCursor?.lastMessageId === user?.id)) {
      return { ok:false, message:'This turn belongs to the saved Cursor session. Send a new follow-up in that session to continue without repeating the original operation.' }
    }
    if (priorRoute?.engine === 'antigravity-acp' && this.executionProvider(session) !== 'antigravity') {
      return { ok: false, message: 'Select the original Antigravity account or send a new instruction to the selected provider.' }
    }
    if (session.nativeAntigravity?.lastMessageId && session.nativeAntigravity.lastMessageId === user?.id) {
      return { ok: false, message: 'That prompt was already submitted to Antigravity. Send a follow-up so the agent can inspect its existing session before continuing.' }
    }
    const native = session.nativeCodex
    if (last.nativeTurnId && (!native || priorRoute && priorRoute.accountId !== this.current().config.accountRoute?.accountId)) {
      return { ok: false, message: 'Select the original Codex account to retry this turn, or send a new instruction to the selected provider.' }
    }
    if (this.isCodexSession(this.current()) && native?.turnId && native.lastMessageId === user?.id && native.submission !== 'pending' && last.status !== 'complete') {
      // An explicit continuation is new input on the same native thread. Reusing
      // the old client message ID only reconciles that already-submitted turn.
      // The adapter checks that the prior turn is idle before submitting this.
      return this.send({text:'Continue the unfinished task using the existing thread history. Check what has already completed before taking further action; do not repeat completed operations.'})
    }
    const resumable = last.execution?.taskCheckpoint?.resumable === true
    if (resumable && !this.contextPolicy().safeTaskRecovery) return { ok: false, message: 'Safe task recovery is disabled for this conversation.' }
    if (!resumable) this.current().contextCheckpoint = undefined
    if (!last.execution?.activities.length && !resumable) this.state.messages.pop()
    this.start(resumable || Boolean(last.execution?.activities.length))
    return { ok: true }
  }
  private start(resuming = false, continuationConfig?: ConversationConfig): void {
    const reply: ChatMessage = { id: randomUUID(), role: 'assistant', content: '', status: 'streaming', createdAt: Date.now() }
    reply.execution = { startedAt: reply.createdAt, updatedAt: reply.createdAt, status: 'working', activities: [], timeline: [] }
    const session = this.current()
    const provider = this.executionProvider(session)
    const config = structuredClone(continuationConfig ?? {
      ...session.config, contextSettings: this.contextPolicy(session),
      accountRoute: session.config.accountRoute ?? (provider && this.hooks.defaultAccountRoute?.(provider) || undefined),
    })
    if (provider) {
      const engine = executionEngine(provider)
      reply.execution.routing = {
        conversationId: session.id, provider, accountId: config.accountRoute?.accountId, requestedModel: config.model,
        engine, effort: config.effort, access: config.agentMode ?? 'ask',
        toolPath: engine === 'codex-app-server' ? 'codex-native' : engine === 'antigravity-acp' ? 'antigravity-native' : engine === 'cursor-acp' ? 'cursor-native' : 'athena-tools', fallback: 'none',
        ...(provider === 'third-party' ? { inferenceConfiguration: { toolCalling: 'unverified' } } : {}),
      }
    }
    const request = [...this.state.messages].reverse().find((entry) => entry.role === 'user')
    if (!this.isCodexSession(session) && provider !== 'antigravity') {
      if (request?.command) this.timeline(reply, 'started', `${resuming ? 'Continuing' : 'Starting'} ${request.command.name}.`)
      else if (!resuming && this.current().workspaces.length && this.state.messages.filter((entry) => entry.role === 'user').length === 1) this.timeline(reply, 'started', 'I’ll inspect the authorized project and its current state before making changes.')
      reply.execution.taskCheckpoint = { taskId: reply.id, model: this.hooks.effectiveModel?.() ?? this.current().config.model ?? '', originalRequest: [...this.state.messages].reverse().find((entry) => entry.role === 'user')?.content ?? '', workspaceIds: this.current().workspaces.map((entry) => entry.id), instructionMessageIds: this.state.messages.filter((entry) => entry.role === 'user').map((entry) => entry.id), completedOperationIds: [], modifiedFiles: [], verificationOperationIds: [], verificationGates: { productionBuild: 'not-run', developmentServer: 'not-run', browserVerification: 'not-run' }, pendingActions: ['Complete the user request and applicable verification.'], updatedAt: reply.createdAt, continuationAttempts: 0 }
      const priorTask = resuming ? resumeEvidence(this.state.messages)?.execution?.taskCheckpoint : undefined
      if (priorTask) {
        reply.execution.taskCheckpoint.parentTaskId = priorTask.taskId
        reply.execution.taskCheckpoint.originalRequest = priorTask.originalRequest
      }
      Object.assign(reply.execution.taskCheckpoint, { conversationId: this.current().id, requestedModel: this.current().config.model ?? undefined, effort: this.current().config.effort, permissionMode: this.current().config.agentMode, accountRoute: JSON.stringify(this.current().config.accountRoute ?? null) })
      if (!this.contextPolicy().taskCheckpoints) reply.execution.taskCheckpoint = undefined
    }
    const messages = provider === 'antigravity' && request ? [request] : recentContext(this.state.messages, Infinity).messages
    this.state.contextNotice = undefined
    const abort = new AbortController()
    const generation: Generation = { id: reply.id, queueContext: this.followupContext(session), abort, queued: true, startedAt: performance.now(), config, executionProvider: provider }
    this.generation = generation
    reply.ownership = { origin: provider === 'local' ? 'athena-local' : this.hooks.origin ?? 'online-chat', sessionId: this.current().id, correlationId: reply.id }
    this.state.messages.push(reply)
    this.state.error = null
    this.publish()
    this.save()
    log('ai.request_started')
    const sessionId = this.current().id
    const launch = () => this.executionScope.run(sessionId, () => {
      if (this.generation !== generation || generation.abort.signal.aborted) return
      this.running++
      generation.controllerReserved = true
      const begin = async () => {
        try {
          if (this.hooks.resource === 'local') {
            const waiting = performance.now()
            log('ai.local_chat_pipeline', { traceId: reply.id, stage: 'local-inference-slot-wait-start' })
            generation.releaseResource = await localInferenceSlots.acquire(generation.abort.signal)
            log('ai.local_chat_pipeline', { traceId: reply.id, stage: 'local-inference-slot-ready', waitMs: Math.round(performance.now() - waiting) })
          }
        }
        catch (error) { if (this.generation === generation) this.stop(error instanceof ChatError ? error.userMessage : 'Local inference could not start.', true); return }
        if (this.generation !== generation || generation.abort.signal.aborted) { generation.releaseResource?.(); generation.releaseResource = undefined; return }
        generation.queued = false
        // Bound credential/runtime initialization independently of inference.
        // Once the provider is ready, the configured task deadline takes over.
        generation.timeout = setTimeout(() => this.stopSession(sessionId, 'Provider initialization timed out. Completed work is preserved; check the selected account and runtime before resuming.', true, 'request_initialization_timeout'), Math.max(120_000, this.contextPolicy().responseConnectionSeconds * 1000))
        this.phase('thinking'); this.publish(true)
        void this.generate(generation, reply, messages, resuming)
      }
      void begin()
    })
    if (this.running < this.maxConcurrent()) launch()
    else { this.queue.push({ id: sessionId, start: launch }); this.publish() }
  }
  private maxConcurrent(): number { return Math.max(1, Math.min(6, Math.floor(this.hooks.maxConcurrent?.() ?? 3))) }
  private drain(): void { while (!this.drainingPaused && this.running < this.maxConcurrent() && this.queue.length) this.queue.shift()?.start() }
  updateConcurrency(): void { this.drain() }
  private readonly nativeHistoryReadAt = new Map<string,number>()
  private async attachCodexVideos(reply: ChatMessage, cwd: string, roots: () => Promise<string[]>, ownsReply: () => boolean, signal?: AbortSignal): Promise<void> {
    const store = this.hooks.storeArtifact
    const execution = reply.execution
    if (!store || !execution || !ownsReply()) return
    const links = codexVideoLinks(reply.content, cwd)
    if (!links.length) return
    const allowedRoots = await roots()
    for (const path of links) {
      if (!ownsReply() || (reply.artifacts?.length ?? 0) >= 32) return
      const id = 'codex-video-' + createHash('sha256').update(path).digest('hex')
      const previous = execution.activities.find(activity => activity.id === id)
      if (reply.artifacts?.some(artifact => artifact.id === previous?.artifactId)) continue
      const artifact = await importCodexVideo(path, allowedRoots, store, signal)
      if (!ownsReply()) return
      if (artifact) (reply.artifacts ??= []).unshift(artifact)
      this.recordStreamActivity(reply, {
        type:'activity', id, tool:'codex.videoArtifact', label:basename(path).slice(0,160),
        status:artifact ? 'complete' : 'error', artifactId:artifact?.id,
        summary:artifact ? undefined : 'Athena could not attach this video. Check that it is playable and saved in this conversation’s workspace.',
      })
      if (artifact) this.recordArtifactEvent(reply, artifact)
    }
  }
  async refreshNativeHistory(id = this.library.activeId): Promise<void> {
    const session=this.getSession(id)
    if(!session?.nativeCodex || !this.isCodexSession(session) || this.generations.has(id) || !(this.hooks.nativeHistory || this.hooks.nativeHistoryPages) || Date.now()-(this.nativeHistoryReadAt.get(id)??0)<10_000)return
    const thread = session.nativeCodex
    const readAt = Date.now()
    this.nativeHistoryReadAt.set(id,readAt)
    const ownsHistory = () => !this.disposed && this.getSession(id) === session && session.nativeCodex === thread &&
      this.isCodexSession(session) && !this.generations.has(id) && this.nativeHistoryReadAt.get(id) === readAt
    if (this.hooks.nativeHistoryPages) {
      await this.executionScope.run(id, () => this.restoreNativePages(session, this.hooks.nativeHistoryPages!(session), ownsHistory))
      return
    }
    const history=await this.hooks.nativeHistory!({...session,nativeCodex:thread})
    if (!ownsHistory()) return
    let videoRoots: Promise<string[]> | undefined
    for(const {turn,items} of history.toReversed()) {
      let reply=session.messages.find(m=>m.nativeTurnId===turn.id && m.role==='assistant')
      if(!reply) {
        // Do not import arbitrary external messages into an unrelated conversation.
        if(!session.messages.some(m=>m.role==='user' && items.some(e=>e.item.type==='userMessage' && e.item.clientId===m.id)))continue
        reply={id:randomUUID(),role:'assistant',content:'',createdAt:(turn.startedAt??Date.now()/1000)*1000,status:'stopped',nativeTurnId:turn.id}
        session.messages.push(reply)
      }
      const canonical = items.flatMap(({ item }) => item.type === 'agentMessage' ? [item.text] : []).join('\n\n').slice(0, MAX_RESPONSE_LENGTH)
      const recorded = reply.execution?.timeline?.filter((event) => event.kind === 'text').map((event) => event.text ?? '').join('')
      const status = turn.status === 'completed' ? 'complete' : 'error'
      const finishedAt = (turn.completedAt ?? Date.now() / 1000) * 1000
      reply.status = turn.status === 'completed' ? 'complete' : turn.status === 'failed' ? 'error' : 'stopped'
      reply.error = turn.status === 'completed' ? undefined : turn.error?.message ?? 'Codex has not reported a completed turn. No operation was replayed.'
      const execution = reply.execution ??= { startedAt: reply.createdAt, updatedAt: finishedAt, status, providerId: 'codex-subscription', activities: [] }
      execution.status = status
      if (execution.browserBlocked && turn.status==='completed') { reply.status='stopped'; execution.status='error'; reply.error=execution.budgetNotice }
      execution.finishedAt = finishedAt
      for (const {item} of items) if (item.type === 'userMessage' && item.clientId) {
        const input = execution.timeline?.find(event => event.kind === 'user-input' && event.id === item.clientId)
        if (input) input.delivery = 'accepted'
      }
      const images = items.map(({ item }) => item).filter(isCompletedCodexImage)
      const missingImageReceipt = images.some(item => !execution.activities.some(activity => activity.id === item.id))
      const missingViewedImagePath = items.some(({ item }) => item.type === 'imageView' &&
        !execution.activities.find(activity => activity.id === item.id)?.targetPaths?.length)
      if (items.length && (missingImageReceipt || missingViewedImagePath || (canonical || !reply.content) &&
          (!execution.timeline?.length || recorded?.trimEnd() !== canonical.trimEnd()))) {
        restoreCodexTimeline(execution, items, turn.status === 'completed')
      }
      if (canonical || !reply.content) reply.content = canonical
      if (turn.status === 'completed' && this.hooks.codexVideoRoots) {
        await this.attachCodexVideos(reply, execution.routing?.workingDirectory ?? thread.cwd,
          () => videoRoots ??= this.hooks.codexVideoRoots!(session), ownsHistory)
        if (!ownsHistory()) return
      }
      if (!this.hooks.storeArtifact) continue
      for (const image of images) {
        const activity = execution.activities.find(entry => entry.id === image.id)
        if (!activity || reply.artifacts?.some(artifact => artifact.id === activity.artifactId)) continue
        if ((reply.artifacts?.length ?? 0) >= 32) break
        const artifact = await importCodexImage(image, thread.threadId, this.hooks.storeArtifact)
        if (!ownsHistory()) return
        if (artifact) {
          (reply.artifacts ??= []).push(artifact)
          activity.artifactId = artifact.id
          activity.status = 'complete'
          if (activity.summary === codexImageUnavailable) activity.summary = undefined
        } else {
          activity.status = 'error'
          activity.summary = codexImageUnavailable
        }
      }
    }
    this.save();this.publish(true)
  }
  private async restoreNativePages(
    session: Conversation,
    pages: ReturnType<NonNullable<ChatHooks['nativeHistoryPages']>>,
    owns: () => boolean,
  ): Promise<void> {
    let turnId: string | undefined
    let reply: ChatMessage | undefined
    let canonical = ''
    let videoRoots: Promise<string[]> | undefined
    for await (const { turn, items, done } of pages) {
      if (!owns()) return
      if (turn.id !== turnId) {
        turnId = turn.id
        canonical = ''
        reply = session.messages.find(message => message.nativeTurnId === turn.id && message.role === 'assistant')
      }
      if (!reply && items.some(({item}) => item.type === 'userMessage' && item.clientId &&
        session.messages.some(message => message.role === 'user' && message.id === item.clientId))) {
        reply = {id:randomUUID(),role:'assistant',content:'',createdAt:(turn.startedAt ?? Date.now()/1000)*1000,status:'stopped',nativeTurnId:turn.id}
        session.messages.push(reply)
      }
      if (!reply) continue
      const end = (turn.completedAt ?? Date.now()/1000)*1000
      const execution = reply.execution ??= {startedAt:reply.createdAt,updatedAt:end,activities:[],timeline:[],status:'working',providerId:'codex-subscription'}
      for (const entry of items) {
        const item = entry.item
        if (item.type === 'userMessage' && item.clientId) {
          const input = execution.timeline?.find(event => event.kind === 'user-input' && event.id === item.clientId)
          if (input) input.delivery = 'accepted'
          continue
        }
        if (item.type === 'agentMessage') {
          canonical = (canonical + (canonical ? '\n\n' : '') + item.text).slice(0, MAX_RESPONSE_LENGTH)
          if (!execution.timeline?.some(event => event.textItemId === item.id) && canonical.length < MAX_RESPONSE_LENGTH) {
            this.timeline(reply, 'text', item.text + '\n\n', undefined, item.id, entry.startedAtMs ?? item.startedAtMs ?? execution.startedAt)
          }
          continue
        }
        const saved = this.activityReceipt(session.id, reply, item.id)
        const activity = nativeItemActivity(item, turn.status === 'completed' || entry.completedAtMs != null)
        if (!activity) continue
        const image = isCompletedCodexImage(item)
        if (image && !saved?.artifactId && this.hooks.storeArtifact && (reply.artifacts?.length ?? 0) < 32) {
          const artifact = await importCodexImage(item, session.nativeCodex!.threadId, this.hooks.storeArtifact)
          if (!owns()) return
          if (artifact) {
            (reply.artifacts ??= []).push(artifact)
            activity.artifactId = artifact.id
          }
        }
        if (!saved || !saved.finishedAt || !saved.targetPaths?.length && !!activity.targetPaths?.length || !!activity.artifactId) {
          this.recordStreamActivity(reply, { ...activity,
            nativeStartedAt:entry.startedAtMs ?? item.startedAtMs ?? saved?.startedAt ?? execution.startedAt,
            nativeFinishedAt:entry.completedAtMs ?? item.completedAtMs ?? (turn.status === 'completed' ? end : undefined),
          })
        }
      }
      if (!done || turn.status === 'inProgress') continue
      if (canonical || !reply.content) reply.content = canonical
      reply.nativeHistorySynced = true
      reply.status = turn.status === 'completed' ? 'complete' : turn.status === 'failed' ? 'error' : 'stopped'
      reply.error = turn.status === 'failed' ? turn.error?.message ?? 'Codex reported a failed turn.' : undefined
      execution.status = turn.status === 'completed' ? 'complete' : turn.status === 'interrupted' ? 'cancelled' : 'error'
      if (execution.browserBlocked && turn.status==='completed') { reply.status='stopped'; execution.status='error'; reply.error=execution.budgetNotice }
      execution.streamPhase = turn.status === 'interrupted' ? 'paused' : undefined
      execution.finishedAt = end
      if (turn.status === 'completed' && this.hooks.codexVideoRoots) {
        await this.attachCodexVideos(reply, execution.routing?.workingDirectory ?? session.nativeCodex!.cwd,
          () => videoRoots ??= this.hooks.codexVideoRoots!(session), owns)
        if (!owns()) return
      }
      this.save()
      this.publish(true)
    }
  }

  async steerNative(id: string, text: string): Promise<ChatResult> {
    const generation = this.generations.get(id)
    if (!generation || !this.nativeSteering.has(id) || !this.getSession(id)?.messages.some(m => m.id === generation.id && m.execution?.providerId === 'codex-subscription')) return {ok:false,message:'This native turn is no longer available.'}
    return this.turnInput({action:'turn-input', id, executionId:generation.id, inputId:randomUUID(), text})
  }

  async turnInput(command: Extract<import('../../../shared/conversations').SessionCommand, {action:'turn-input'}>): Promise<ChatResult> {
    const session = this.getSession(command.id)
    const reply = session?.messages.find(message => message.id === command.executionId)
    const events = reply?.execution?.timeline
    const generation = this.generations.get(command.id)
    const previous = events?.find(event => event.kind === 'user-input' && event.id === command.inputId)
    if (previous) return {ok:['accepted','queued','continued'].includes(previous.delivery ?? ''), message:'This instruction has already been submitted.'}
    if (!session || !reply || reply.role !== 'assistant' || !command.text.trim() || command.text.length > 12000)
      return {ok:false,message:'The turn can no longer accept this instruction. Your text is still available to send.'}

    let choice: ChoiceInteraction | undefined
    if (command.choicePrompt) {
      const identity = { conversationId: session.id, messageId: reply.id }
      const parse = (text: string) => parseChoiceInteraction(text, identity)?.interaction
      const requested = parse(command.choicePrompt) ?? (command.choicePrompt === reply.interaction?.question ? reply.interaction : undefined)
      const latest = coalesceTimelineText(events ?? []).findLast(event => event.kind === 'text' && parse(event.text ?? ''))
      choice = latest ? parse(latest.text ?? '') : parse(reply.content) ?? reply.interaction
      if (reply.nativeCodexQuestion || reply.execution?.approval || !requested || !choice || !sameChoice(requested, choice) ||
        reply.interaction?.status === 'answered' && sameChoice(reply.interaction, choice) ||
        events?.some(event => {
          if (!event.choicePrompt || event.delivery === 'unsent') return false
          const sent = parse(event.choicePrompt)
          return sent ? sameChoice(sent, requested) : event.choicePrompt === command.choicePrompt
        })) return {ok:false,message:'The question changed or already has an answer. Review the current options.'}

      // The provider may finish while the user is selecting an answer.
      if (reply.status !== 'streaming' && session.id === this.library.activeId && session.messages.at(-1)?.id === reply.id) {
        const route = reply.execution?.routing
        const provider = this.executionProvider(session)
        const account = session.config.accountRoute ?? (provider && this.hooks.defaultAccountRoute?.(provider))
        if (route && (route.provider !== provider || route.accountId && route.accountId !== account?.accountId))
          return {ok:false,message:'Select the original provider account to answer this question.'}
        return this.send({text:command.text,sessionId:session.id,requestId:command.inputId}, undefined, 'composer', choice)
      }
    }

    if (!events || generation?.id !== reply.id || reply.status !== 'streaming' || events.length >= 1099)
      return {ok:false,message:'The turn can no longer accept this instruction. Your text is still available to send.'}
    const attachmentIds = new Set(command.attachmentIds)
    const attachments = session.attachments.filter(attachment => attachmentIds.has(attachment.id))
    if (command.attachmentIds && (command.choicePrompt || attachments.length !== command.attachmentIds.length))
      return {ok:false,message:'The composer attachments changed. Review them before sending again.'}
    // The current in-turn adapters accept text only. File references travel
    // through the provider's regular attachment preparation on the next turn.
    const visual = !command.choicePrompt && !!this.hooks.requiresChatComputer?.(session, command.text)
    // Preserve explicitly deferred work, and use a new scoped turn when this
    // transport cannot bind the new target (ACP, recovery or a legacy thread).
    const queueVisual = visual && (!generation.canAdoptComputer || events.some(event => event.delivery === 'queued') ||
      /\b(?:first.{0,80}then|after (?:the |this |your |you |finishing)|when (?:you|it) (?:finish|complete)|jira|intranet|https?:\/\/)\b/is.test(command.text))
    const steer = attachments.length || queueVisual ? undefined : this.nativeSteering.get(session.id)
    const native = generation.executionProvider === 'subscription' || reply.execution?.providerId === 'codex-subscription' || (!generation.executionProvider && this.isCodexSession(session))
    if (native && !steer && !attachments.length && !queueVisual) return {ok:false,message:'Codex is connecting. Your instruction is still in the composer.'}
    const queued = events.filter(e => e.delivery === 'queued')
    if (!steer && (queued.reduce((n,e) => n + (e.text?.length ?? 0) + 2, command.text.length) > 12000 ||
      queued.reduce((n,e) => n + (e.attachments?.length ?? 0), attachments.length) > MAX_ATTACHMENTS))
      return {ok:false,message:'The follow-up queue is full. The message and files are still in the composer.'}
    const event: TimelineEvent = {id:command.inputId,kind:'user-input',text:command.text,createdAt:Date.now(),delivery:steer ? 'sending' : 'queued',
      choicePrompt:command.choicePrompt,attachments:attachments.length ? attachments : undefined}
    const previousAttachments = session.attachments
    if (attachments.length) session.attachments = previousAttachments.filter(attachment => !attachmentIds.has(attachment.id))
    events.push(event)
    if (!this.save()) {
      events.pop()
      session.attachments = previousAttachments
      return {ok:false,message:'Athena could not save this instruction. Your text and files are still available.'}
    }
    this.publish(true)
    if (!steer) return {ok:true}
    try {
      if (visual) {
        generation.canAdoptComputer = false
        await steer(command.text, command.inputId, true)
      } else await steer(command.text, command.inputId)
      event.delivery = 'accepted'
      return {ok:true}
    } catch {
      event.delivery = 'unconfirmed'
      return {ok:false,message:'The provider did not confirm delivery. The instruction is saved in the conversation.'}
    } finally { this.save(); this.publish(true) }
  }

  private followupContext(session: Conversation): string {
    return JSON.stringify([this.executionProvider(session), session.config, session.workspaces.map(w => w.id)])
  }

  private finishQueuedInputs(reply: ChatMessage, generation: Generation, completed: boolean): void {
    const queued = reply.execution?.timeline?.filter(event => event.delivery === 'queued') ?? []
    if (!queued.length) return
    const session = this.current()
    const deliver = completed && generation.queueContext === this.followupContext(session) && session.messages.length < 9998
    for (const event of queued) event.delivery = deliver ? 'continued' : 'unsent'
    if (deliver) {
      session.messages.push({id:randomUUID(),queuedFrom:reply.id,role:'user',content:queued.map(event => event.text).join('\n\n'),attachments:queued.flatMap(event => event.attachments ?? []),status:'complete',createdAt:Date.now()})
      this.start(false, generation.config)
    } else { this.save(); this.publish(true) }
  }

  private readonly nativeAnswers = new Map<string, { record: QuestionRecord; request: NativeCodexQuestion; sessionId: string; executionId: string; resolve(answers: QuestionAnswers): void }>()
  private readonly nativeSteering = new Map<string, (text: string, id: string, computerRequest?:boolean) => Promise<void>>()
  private async generateNative(provider: AIProvider, generation: Generation, reply: ChatMessage, messages: ChatMessage[]): Promise<void> {
    const session = this.current(), signal = generation.abort.signal
    const config = generation.config
    clearTimeout(generation.timeout)
    if (!this.hooks.prepareNative) throw new ChatError('Native Codex workspace configuration is unavailable.')
    if (reply.execution) {
      reply.execution.taskCheckpoint = undefined
      reply.execution.providerId = 'codex-subscription'
      reply.execution.modelId = provider.modelId
    }
    session.contextCheckpoint = undefined
    const input = messages.findLast(m=>m.role==='user')
    const priorCheckpoint = input?.queuedFrom && session.messages.find(m=>m.id===input.queuedFrom)?.execution?.browserCheckpoint
    const restoring = !!(input && priorCheckpoint && priorCheckpoint.nextMessageId===input.id)
    if (restoring) { this.timeline(reply,'status','Restoring browser context…'); this.publish(true) }
    const prepared = await this.hooks.prepareNative({...session,config}, messages, signal)
    if (restoring) { this.timeline(reply,'status','Continuing browser verification…'); this.publish(true) }
    if (reply.execution?.routing) reply.execution.routing.workingDirectory = prepared.cwd
    const user = messages.findLast(message => message.role === 'user')
    const historyEnd = messages.findLastIndex(message => message.id === user?.id)
    const thread = session.nativeCodex
    const nativeStart = thread ? messages.findLastIndex(message =>
      message.id === thread.lastMessageId || Boolean(thread.turnId && message.nativeTurnId === thread.turnId)) : -1
    const prior = messages.slice(Math.max(0, nativeStart + 1), historyEnd).slice(-8)
    const externalHistory = prior.some(message => message.execution?.routing &&
      (message.execution.routing.provider !== 'subscription' || message.execution.routing.accountId !== config.accountRoute?.accountId))
    const conversationHandoff = externalHistory ? prior
      .filter(message => message.status === 'complete' && message.content)
      .map(message => ({ role: message.role, text: redactOutput(message.content).slice(0, 700) })) : undefined
    if (!session.nativeCodex && session.messages.some(message => message.role === 'assistant' && message.id !== reply.id)) {
      this.state.contextNotice = conversationHandoff?.length
        ? 'A new native Codex thread starts here with recent conversation text. Earlier turns and tool actions remain in their original history.'
        : 'A new native Codex thread starts here. Earlier Athena messages remain visible but were not replayed. Include any previous requirements you want Codex to use.'
      this.timeline(reply, 'status', this.state.contextNotice)
    }
    const route = config.accountRoute ?? { provider: 'subscription' as const, accountId: 'codex-local' }
    const routeKey = accountPreferenceKey(route)
    const ownsCurrentRoute = () => this.isCodexSession(session) &&
      accountPreferenceKey(session.config.accountRoute ?? route) === routeKey
    try {
    await this.renderNativeTurn(generation, reply, provider.streamMessage(messages, {
      signal, effort:config.effort, permissionMode:config.agentMode ?? 'ask', conversationId:session.id, executionId:reply.id,
      context:prepared.context,
      storeArtifact: this.hooks.storeArtifact && (input => {
        if ((reply.artifacts?.length ?? 0) >= 32) throw new ChatError('This reply has reached its attachment limit.')
        return this.hooks.storeArtifact!(input)
      }),
      onStreamPhase: phase => {
        if (this.generation !== generation || !reply.execution || reply.execution.streamPhase === phase) return
        reply.execution.streamPhase = phase
        if (!this.publishTimer) this.publishTimer = setTimeout(() => this.publish(false, reply.id), 40)
      },
      onModelResponse:usage=>{if(reply.execution){const previous=reply.execution.providerUsage;reply.execution.providerUsage={inputTokens:(previous?.inputTokens??0)+usage.inputTokens,cachedInputTokens:(previous?.cachedInputTokens??0)+(usage.cachedInputTokens??0),outputTokens:(previous?.outputTokens??0)+usage.outputTokens,reasoningTokens:(previous?.reasoningTokens??0)+(usage.reasoningTokens??0),estimated:!!(previous?.estimated||usage.estimated),requestCount:(previous?.requestCount??0)+1,updatedAt:Date.now()}}},
      nativeCodex:{ historySynchronized:()=>{ reply.nativeHistorySynced = true }, hasActivity:id=>!!this.activityReceipt(session.id,reply,id)?.finishedAt, computerTools:prepared.computer, computerUnavailable:prepared.computerUnavailable, conversationHandoff, fullAccessConfirmed:config.codexFullAccessConfirmed, policyStatus:status=>{if (ownsCurrentRoute() && this.generation === generation) {session.codexAccess=status;this.save();this.publish(true)}}, ready:(steer,canAdoptComputer)=>{if (this.generation === generation) { this.nativeSteering.set(session.id,steer); generation.canAdoptComputer=canAdoptComputer }}, state:session.nativeCodex, cwd:prepared.cwd, writableRoots:prepared.writableRoots,
        computerRoute: summary => { if (reply.execution?.routing) reply.execution.routing.computerRoute = summary },
        finalText: (text, orderedItems) => {
          const canonical = text.slice(0, MAX_RESPONSE_LENGTH)
          if (reply.execution && orderedItems?.length) restoreCodexTimeline(reply.execution, orderedItems, true)
          else if (canonical.trimEnd() !== reply.content.trimEnd() && canonical.startsWith(reply.content)) this.timeline(reply, 'text', canonical.slice(reply.content.length))
          reply.content = canonical
        },
        persist: state => {
          if (!this.getSession(session.id)) return
          if (ownsCurrentRoute()) {
            if (this.generation !== generation && session.nativeCodex?.lastMessageId !== user?.id) return
            session.nativeCodex = state
          } else {
            const archived = (session.previousCodexThreads ??= {})
            if (archived[routeKey]?.lastMessageId && archived[routeKey].lastMessageId !== user?.id) return
            archived[routeKey] = state
          }
          reply.nativeTurnId = state.turnId
          if (reply.execution?.routing) Object.assign(reply.execution.routing, {nativeSessionId:state.threadId,nativeTurnId:state.turnId})
          if (!this.save()) throw new ChatError('Could not save the Codex thread association. No further turn was submitted.')
        },
        questionResolved: (threadId, requestId) => this.resolveQuestion(reply, requestId, threadId),
        requestUserInput: (request, requestSignal) => this.nativeQuestion(session, reply, request, requestSignal),
      },
      requestApproval:(title,description,approvalSignal,changes) => this.executionScope.run(session.id,()=>this.approve({title,description,changes,fullAccessEligible:false},approvalSignal)),
    }), 'Codex')
    const checkpoint = reply.execution?.browserCheckpoint
    if (reply.execution?.browserBlocked) {
      generation.nativeCompletedBeforeBrowserPause=session.nativeCodex?.submission==='completed'
      const settings = this.contextPolicy(session)
      const eligible = checkpoint?.safe && settings.taskCheckpoints && settings.safeTaskRecovery && settings.automaticContinuation &&
        checkpoint.attempt < settings.maxContinuations && session.nativeCodex?.submission === 'completed' &&
        generation.queueContext === this.followupContext(session) && !signal.aborted && this.generation === generation &&
        !reply.execution.timeline?.some(e=>e.delivery==='queued' || e.delivery==='unconfirmed') && session.messages.length < 9998
      if (!checkpoint) throw new ChatError(reply.execution.budgetNotice ?? 'Browser verification paused. Review the last browser action.')
      if (!eligible)
        throw new ChatError((reply.execution.budgetNotice ?? 'Browser verification paused.')+' Automatic continuation is unavailable. Inspect the saved activity and continue the unfinished verification on the authorized tab.')
      const successor:ChatMessage = {id:randomUUID(), queuedFrom:reply.id, role:'user', status:'complete', createdAt:Date.now(),
        content:`Continue the unfinished browser verification on the same authorized tab. The previous Athena budget was ${checkpoint.used}/${checkpoint.maximum}. The pending ${checkpoint.pending} operation was not executed. Use the native thread's original instructions, completed operations, and remaining checks. Verify the outstanding result. Never repeat a completed submission or code change.`}
      checkpoint.nextMessageId = successor.id
      generation.browserSuccessor = successor
      reply.status = 'stopped'
      reply.execution.budgetNotice += ' Preparing browser continuation…'
    } else {
      try { await prepared.computer?.validateCompletion?.() }
      catch (error) {
        if (reply.execution && restoring) { reply.execution.browserBlocked=true; reply.execution.budgetNotice='The saved browser check remains unverified.' }
        throw error
      }
    }
    if (reply.status === 'complete' && this.hooks.codexVideoRoots) {
      await this.attachCodexVideos(reply, prepared.cwd, () => this.hooks.codexVideoRoots!(session),
        () => !this.disposed && this.generation === generation && !signal.aborted && ownsCurrentRoute(), signal)
    }
    } finally { await prepared.computer?.dispose?.() }
  }
  private resolveQuestion(reply: ChatMessage, requestId: string, threadId?: string): void {
    const record = reply.execution?.timeline?.findLast(event => event.question?.request.requestId === requestId &&
      event.question.request.threadId === threadId)?.question
    if (!record || !['pending','submitted'].includes(record.status)) return
    record.status = record.status === 'submitted' ? Object.keys(record.answers ?? {}).length ? 'answered' : 'skipped' : 'closed'
    record.resolvedAt = Date.now()
    this.updatePendingQuestion(reply)
    this.save(); this.publish(true)
  }

  private updatePendingQuestion(reply: ChatMessage): void {
    reply.nativeCodexQuestion = reply.execution?.timeline?.findLast(event => event.question &&
      (event.question.status === 'pending' || event.question.status === 'submitted'))?.question?.request
    if (!reply.nativeCodexQuestion && this.generation?.id === reply.id && !this.generation.abort.signal.aborted) this.generation.resumeTimeout?.()
  }

  private nativeQuestion(session: Conversation, reply: ChatMessage, request: NativeCodexQuestion, signal: AbortSignal): Promise<QuestionAnswers> {
    return this.executionScope.run(session.id, () => new Promise((resolve, reject) => {
      const events = reply.execution?.timeline
      if (!events || signal.aborted || this.generation?.id !== reply.id)
        return reject(new ChatError('The turn can no longer accept a question.'))
      const id = randomUUID()
      const record: QuestionRecord = {request, status:'pending'}
      events.push({id,kind:'question',question:record,createdAt:Date.now()})
      reply.nativeCodexQuestion = request
      if (request.isBlocking !== false) clearTimeout(this.generation?.timeout)
      const clear = () => {
        this.nativeAnswers.delete(id)
      }
      const close = () => this.executionScope.run(session.id, () => {
        clear()
        if (record.status === 'pending' || record.status === 'submitted') {
          record.status = 'closed'
          record.resolvedAt = Date.now()
        }
        this.updatePendingQuestion(reply)
        this.save(); this.publish(true); resolve({})
      })
      signal.addEventListener('abort',close,{once:true})
      this.nativeAnswers.set(id,{request,record,sessionId:session.id,executionId:reply.id,resolve: answers => this.executionScope.run(session.id, () => {
        clear()
        // Secret values travel only in the provider response.
        record.answers = Object.fromEntries(request.questions.filter(q => answers[q.id]).map(q => [q.id, q.isSecret ? {answers:['••••']} : answers[q.id]]))
        record.status = 'submitted'
        this.save(); this.publish(true); resolve(answers)
      })})
      this.save(); this.publish(true)
    }))
  }

  private async generateCursor(provider: AIProvider, generation: Generation, reply: ChatMessage, messages: ChatMessage[]): Promise<void> {
    const session = this.current(), config = generation.config, signal = generation.abort.signal
    const user = messages.findLast(m => m.role === 'user')
    if (!user || !this.hooks.prepareACPAttachments) throw new ChatError('Cursor chat input is unavailable.')
    clearTimeout(generation.timeout)
    const attachments = await this.hooks.prepareACPAttachments(session, user, signal)
    const routing = reply.execution?.routing
    const prior = session.nativeCursor
    const previousUser = prior?.lastMessageId ? session.messages.find(m => m.id === prior.lastMessageId && m.role === 'user') : undefined
    const previousReply = previousUser ? session.messages[session.messages.indexOf(previousUser) + 1] : undefined
    if (routing && prior) Object.assign(routing, { nativeSessionId: prior.id, workingDirectory: prior.cwd })
    const note = (message: string) => { if (!signal.aborted && this.generation === generation) { this.timeline(reply, 'status', message); this.publish(true) } }
    if (!session.nativeCursor && messages.some(m => m.role === 'assistant' && m.id !== reply.id)) note('Earlier messages remain in Athena. This turn starts a native Cursor session.')
    const watch = () => {
      clearTimeout(generation.timeout)
      if (reply.execution?.streamPhase === 'running-tools') generation.timeout = setTimeout(() => note('Cursor is still running a tool. No recent tool update has arrived.'), (config.contextSettings?.acpToolInactivityMinutes ?? 30) * 60_000)
    }
    const mode = config.cursorMode ?? (config.agentMode === 'read-only' ? 'ask' : 'agent')
    if (!config.cursorMode && config.agentMode && !['read-only','ask'].includes(config.agentMode)) throw new ChatError('Choose a supported Cursor access mode in the composer.')
    if (reply.execution) { reply.execution.providerId = 'cursor-subscription'; reply.execution.modelId = provider.modelId }
    await this.renderNativeTurn(generation, reply, provider.streamMessage([user], {
      signal, chatComputer: mode==='agent' ? this.hooks.prepareACPComputer?.({...session,config}, user, signal) : undefined,
      context: { attachments, repositoryText:'', sources:[] }, contextSettings:config.contextSettings ?? this.contextPolicy(session),
      effort:config.effort, permissionMode:config.agentMode, conversationId:session.id, executionId:reply.id, storeArtifact:this.hooks.storeArtifact,
      onMeaningfulProgress:watch, onStreamPhase: phase => {
        if (!reply.execution || this.generation !== generation) return
        reply.execution.streamPhase = phase; watch(); this.publish()
      },
      cursor:{
        state:prior, mode, status:note,
        recoverText: previousUser && previousReply?.role === 'assistant' && previousReply.status !== 'complete'
          ? (userText, response) => {
            if (this.generation === generation && userText === previousUser.content && response.startsWith(previousReply.content)) {
              previousReply.content = response
              this.save()
            }
          } : undefined,
        persist:state => {
          signal.throwIfAborted()
          if (this.generation !== generation) throw new ChatError('This Cursor turn is no longer active.')
          session.nativeCursor = state
          if (routing) Object.assign(routing,{nativeSessionId:state.id,workingDirectory:state.cwd})
          if (reply.execution) reply.execution.accountId = 'cursor:' + state.accountScope
          if (!this.save()) throw new ChatError('Athena could not save the Cursor session association.')
        },
        configured:(effectiveModel,version,nativeMode,sessionOperation,nativeEffort) => {
          if (routing) Object.assign(routing,{effectiveModel:effectiveModel ?? undefined,cliVersion:version ?? undefined,nativeMode,sessionOperation,nativeEffort})
        },
        questionResolved: requestId => this.resolveQuestion(reply, requestId),
        requestUserInput:(request, requestSignal) => this.nativeQuestion(session,reply,request,requestSignal),
        permission:(title,description,requestSignal,nativeRememberLabel) => this.executionScope.run(session.id,async () => {
          let always = false
          const allowed = await this.approve({title,description,nativeRememberLabel,fullAccessEligible:false},requestSignal,() => {always = true})
          return allowed ? always ? 'allow_always' : 'allow_once' : 'reject_once'
        }),
      },
    }), 'Cursor ACP')
  }

  retainObservation(activityId: string, images: string[]): void {
    const reply = this.state.messages.find(message => message.id === this.generation?.id)
    const activity = reply?.execution?.activities.find(entry => entry.id === activityId)
    if (activity) rememberActivityImages(activity, images)
  }

  private readonly activityImageWrites = new WeakMap<ChatMessage, Promise<void>>()

  async snapshotActivityImage(session: Conversation, reply: ChatMessage, activity: AgentActivity, signal?: AbortSignal): Promise<void> {
    const path = activity.targetPaths?.[0]
    const store = this.hooks.storeArtifact
    if (!path || !store || !this.hooks.activityImagesAllowed?.() || !isViewedImage(activity.tool) || activity.status !== 'complete') return
    const owns = () => !this.disposed && !signal?.aborted && this.hooks.activityImagesAllowed?.() &&
      this.getSession(session.id) === session && session.messages.includes(reply) && reply.execution?.activities.includes(activity)
    const pending = (this.activityImageWrites.get(reply) ?? Promise.resolve()).then(async () => {
      if (!owns() || activity.artifactId) return
      const roots = this.hooks.codexVideoRoots && activity.tool === 'codex.imageView'
        ? await this.hooks.codexVideoRoots(session)
        : (await Promise.all(session.workspaces.map(workspace => this.hooks.workspaceRoot?.(workspace.id).catch(() => undefined)))).filter((root): root is string => !!root)
      if (!owns()) return
      const cwd = reply.execution?.routing?.workingDirectory ?? (activity.tool === 'codex.imageView' ? session.nativeCodex?.cwd : undefined) ?? roots[0]
      const image = await readViewedImage(path, cwd, roots, signal)
      if (!image || !owns()) return
      const hash = createHash('sha256').update(image.bytes).digest('hex')
      let artifact = reply.artifacts?.find(entry => entry.activityImageHash === hash)
      if (!artifact && (reply.artifacts?.length ?? 0) < 32) {
        const extension = image.mimeType === 'image/jpeg' ? 'jpg' : image.mimeType.split('/')[1]
        const saved = await store({ ...image, name: 'Viewed image.' + extension })
        if (!owns()) return
        artifact = { ...saved, activityImageHash: hash }
        ;(reply.artifacts ??= []).push(artifact)
      }
      if (artifact) {
        activity.artifactId = artifact.id
        this.save()
      }
    }).catch(() => { /* An unavailable image must not fail the tool or the turn. */ })
    this.activityImageWrites.set(reply, pending)
    await pending
  }

  private async snapshotStreamImage(reply: ChatMessage, chunk: Extract<AIChunk, { type: 'activity' }>, signal: AbortSignal) {
    if (!isViewedImage(chunk.tool) || chunk.status !== 'complete') return
    const activity = reply.execution?.activities.find(entry => entry.id === chunk.id)
    if (activity) await this.snapshotActivityImage(this.current(), reply, activity, signal)
  }

  private recordArtifactEvent(reply: ChatMessage, artifact: GeneratedArtifact, mediaMessageId?: string): void {
    const events = reply.execution?.timeline
    if (!events || artifact.activityImageHash || events.some(event => event.artifactId === artifact.id)) return
    events.push({ id: randomUUID(), kind: 'artifact', artifactId: artifact.id, mediaMessageId, createdAt: Date.now() })
  }

  private recordStreamArtifact(reply: ChatMessage, artifact: GeneratedArtifact): void {
    const artifacts = reply.artifacts ?? []
    if (artifacts.some(entry => entry.id === artifact.id) || artifacts.length >= 32) return
    reply.artifacts = [...artifacts, artifact]
    this.recordArtifactEvent(reply, artifact)
  }

  recordGeneratedArtifact(sessionId: string, artifact: GeneratedArtifact): void {
    const generation = this.generations.get(sessionId)
    const reply = this.getSession(sessionId)?.messages.find(message => message.id === generation?.id)
    if (!generation || generation.abort.signal.aborted || reply?.status !== 'streaming') return
    this.recordStreamArtifact(reply, artifact)
    if (reply.execution) reply.execution.updatedAt = Date.now()
    this.save()
    this.publish(true)
  }

  private recordStreamActivity(reply: ChatMessage, chunk: Extract<AIChunk, { type: 'activity' }>): void {
    const execution = reply.execution
    if (!execution) return
    const { type: _type, changes, imageOutputs, nativeStartedAt, nativeFinishedAt, ...fields } = chunk
    const now = Date.now()
    const inMemory = execution.activities.find((activity) => activity.id === chunk.id)
    const existing = inMemory ?? this.storage?.activity?.(this.scopedId, reply.id, chunk.id)
    if (existing && !inMemory) execution.activities.push(existing)
    if (!existing) {
      const activity = { ...fields, changes, startedAt: nativeStartedAt ?? now, finishedAt: chunk.status === 'running' ? undefined : nativeFinishedAt ?? now }
      execution.activities.push(activity)
      if (imageOutputs?.length) rememberActivityImages(activity, imageOutputs)
      this.timeline(reply, 'activity', undefined, chunk.id, undefined, activity.startedAt)
      const events = execution.timeline
      const output = events?.at(-2)
      const operation = events?.at(-1)
      // Some generators report the file and then its first operation receipt.
      if (events && chunk.artifactId && output?.artifactId === chunk.artifactId && operation?.activityId === chunk.id) {
        events.splice(events.length - 2, 2, operation, output)
      }
    } else {
      // Late starts can supply missing metadata, but cannot reopen a finished operation.
      const lateStart = existing.finishedAt !== undefined && chunk.status === 'running'
      for (const [key, value] of Object.entries(fields)) {
        if (value == null || typeof value === 'string' && !value.trim()) continue
        if (key === 'label' && value === 'Command running' && existing.label?.trim()) continue
        if (lateStart && (key === 'status' || Reflect.get(existing, key) && !(key === 'label' && existing.label === 'Command running'))) continue
        Object.assign(existing, { [key]: value })
      }
      if (imageOutputs?.length) rememberActivityImages(existing, imageOutputs)
      if (nativeStartedAt !== undefined) existing.startedAt = nativeStartedAt
      if (chunk.status !== 'running') existing.finishedAt ??= nativeFinishedAt ?? now
      if (changes?.length) {
        const merged = new Map((existing.changes ?? []).map((change) => [change.id, change]))
        for (const change of changes) merged.set(change.id, change)
        existing.changes = [...merged.values()]
      }
    }
    this.trimActivity(reply)
  }

  private trimActivity(reply: ChatMessage): void {
    const execution = reply.execution
    if (!execution || !this.storage?.trim) return
    // Batch persistence between publication checkpoints, including streams that
    // produce events without yielding long enough for the publish timer.
    const loaded = execution.activities.filter(row => row.status !== 'running' || isReasoningActivity(row)).length
    const nonText = (execution.timeline?.length ?? 0) - (execution.timeline?.filter(event => event.kind === 'text').length ?? 0)
    const threshold = execution.activityHistory ? 208 : 240
    if (loaded < threshold && nonText < Math.max(260, execution.activities.length + 72)) return
    this.storage.trim(this.scopedId, reply)
  }

  activityReceipt(session: string, message: ChatMessage | undefined, id: string): AgentActivity | undefined {
    return message?.execution?.activities.find(row => row.id === id) ??
      (message ? this.storage?.activity?.(session, message.id, id) : undefined)
  }

  activityPage(session: string, turn: string, before?: string): ActivityPage {
    if (!this.getSession(session)?.messages.some(message => message.id === turn && message.execution)) return { activities: [], timeline: [] }
    return this.storage?.activityPage?.(session, turn, before) ?? { activities: [], timeline: [] }
  }

  private recordNativeText(reply: ChatMessage, chunk: Extract<AIChunk, { type: 'text' }>): void {
    const entries = reply.execution?.timeline
    const item = chunk.itemId ? entries?.find(event => event.kind === 'text' && event.textItemId === chunk.itemId) : undefined
    if (!item || !entries) {
      const text = chunk.text.slice(0, Math.max(0, MAX_RESPONSE_LENGTH - reply.content.length))
      reply.content += text
      this.timeline(reply, 'text', text, undefined, chunk.itemId, chunk.nativeStartedAt)
      return
    }

    // A native item may deliver its final text or paragraph separator after
    // tools start. Update the original message without opening a new group.
    const previous = item.text ?? ''
    const prefix = chunk.replace ? '' : previous
    const remaining = MAX_RESPONSE_LENGTH - (reply.content.length - previous.length + prefix.length)
    item.text = prefix + chunk.text.slice(0, Math.max(0, remaining))
    if (!previous.trim() && item.text.trim() && entries.at(-1) !== item) {
      // A leading whitespace delta did not yet display an assistant message.
      entries.splice(entries.indexOf(item), 1)
      item.createdAt = Date.now()
      entries.push(item)
    }
    reply.content = entries.flatMap(event => event.kind === 'text' ? [event.text ?? ''] : []).join('')
  }

  private async renderNativeTurn(generation: Generation, reply: ChatMessage, stream: AsyncIterable<AIChunk>, name: string): Promise<void> {
    let complete = false
    const signal = generation.abort.signal
    for await (const chunk of stream) {
      if (this.generation !== generation || signal.aborted) return
      if (chunk.type === 'done') {complete=true;break}
      if (chunk.type === 'text') {
        this.recordNativeText(reply, chunk)
      } else if (chunk.type === 'artifact') {
        this.recordStreamArtifact(reply, chunk.artifact); this.save()
      } else if (chunk.type === 'activity') {
        this.recordStreamActivity(reply, chunk)
        await this.snapshotStreamImage(reply, chunk, signal)
      }
      if(reply.execution)reply.execution.updatedAt=Date.now()
      if(!this.publishTimer)this.publishTimer=setTimeout(()=>this.publish(false, reply.id),40)
    }
    if (!complete) throw new ChatError(name + ' did not confirm successful turn completion.')
    reply.status = 'complete'
    if (reply.execution) reply.execution.streamPhase = undefined
  }

  private async generateAntigravity(provider: AIProvider, generation: Generation, reply: ChatMessage, messages: ChatMessage[]): Promise<void> {
    const session = this.current(), config = generation.config, signal = generation.abort.signal
    const user = messages.findLast(message => message.role === 'user')
    if (!user || !this.hooks.prepareACPAttachments) throw new ChatError('Antigravity chat input is unavailable.')
    clearTimeout(generation.timeout)
    const attachments = await this.hooks.prepareACPAttachments(session, user, signal)
    const native = session.nativeAntigravity
    const previousUser = native?.lastMessageId && session.messages.find(message => message.id === native.lastMessageId)
    const previous = previousUser ? session.messages[session.messages.indexOf(previousUser) + 1] : undefined
    if (reply.execution) {
      reply.execution.providerId = 'google-antigravity-subscription'
      reply.execution.accountId = 'antigravity:' + (config.accountRoute?.accountId ?? 'antigravity')
      reply.execution.modelId = provider.modelId
    }
    if (!native && session.messages.some(m => m.role === 'assistant' && m.id !== reply.id)) {
      this.state.contextNotice = 'Earlier messages remain in Athena. This turn starts a native Antigravity session.'
    }
    const note = (message: string) => {
      if (this.generation === generation && !signal.aborted) { this.timeline(reply, 'status', message); this.publish(true) }
    }
    const toolWatch = () => {
      clearTimeout(generation.timeout)
      if (reply.execution?.streamPhase === 'running-tools') generation.timeout = setTimeout(() => note('Antigravity is still running a tool. No recent tool update was received. You can wait or stop this turn.'), (config.contextSettings?.acpToolInactivityMinutes ?? 30) * 60_000)
    }
    await this.renderNativeTurn(generation, reply, provider.streamMessage([user], {
      signal, chatComputer: this.hooks.prepareACPComputer?.({...session,config}, user, signal),
      context: { attachments, repositoryText: '', sources: [] }, contextSettings: config.contextSettings,
      effort: config.effort, permissionMode: config.agentMode ?? 'ask', conversationId: session.id, executionId: reply.id,
      antigravity: {
        state: native,
        persist: state => {
          signal.throwIfAborted()
          if (this.generation !== generation) throw new ChatError('This Antigravity turn is no longer active.')
          session.nativeAntigravity = state
          if (reply.execution?.routing) Object.assign(reply.execution.routing, { workingDirectory: state.cwd, nativeSessionId: state.id })
          if (!this.save()) throw new ChatError('Athena could not save the native Antigravity session. No prompt was sent.')
        },
        configured: mode => { if (reply.execution?.routing) reply.execution.routing.nativeMode = mode },
        status: note,
        recoverText: previous?.role === 'assistant' && previous.status !== 'complete' && previousUser
          ? (userText, answer) => { if (this.generation === generation && userText === previousUser.content && answer.startsWith(previous.content)) { previous.content = answer; this.save() } } : undefined,
      },
      onStreamPhase: phase => {
        if (!reply.execution || this.generation !== generation || reply.execution.streamPhase === phase) return
        reply.execution.streamPhase = phase
        toolWatch()
        this.publish()
      },
      onMeaningfulProgress: toolWatch,
      requestApproval: (title, description, approvalSignal, changes) => this.executionScope.run(session.id, () => this.approve({ title, description, changes, fullAccessEligible: false }, approvalSignal)),
    }), 'Antigravity ACP')
  }

  private async generate(generation: Generation, reply: ChatMessage, messages: ChatMessage[], resuming = false): Promise<void> {
    let cursorNativeChanges = false
    try {
      const session = this.current()
      const config = generation.config
      const policy = config.contextSettings ?? this.contextPolicy(session)
      const providerStarted = performance.now()
      const provider = await this.hooks.provider(generation.config, { isolated: false, coding: session.workspaces.length > 0, executionProvider: generation.executionProvider })
      if (generation.abort.signal.aborted || this.generation !== generation) return
      const actualEngine = provider.nativeCodex ? 'codex-app-server' : provider.nativeAntigravity ? 'antigravity-acp' : provider.nativeCursor ? 'cursor-acp' : 'athena-sandbox'
      if (generation.executionProvider && (actualEngine !== executionEngine(generation.executionProvider) ||
        generation.executionProvider === 'third-party' && (provider.nativeAgent || !provider.inferenceConfiguration || !provider.verifyProjectTools))) {
        throw new ChatError('The selected provider resolved to the wrong execution engine. No turn was submitted.')
      }
      if (provider.nativeCursor) { cursorNativeChanges = true; await this.generateCursor(provider, generation, reply, messages); return }
      if (provider.nativeAntigravity) { cursorNativeChanges = true; await this.generateAntigravity(provider, generation, reply, messages); return }
      if (provider.nativeCodex) { await this.generateNative(provider, generation, reply, messages); return }
      const accountId = await this.hooks.accountIdentity?.() ?? null
      if (reply.execution) {
        reply.execution.providerId = this.hooks.usageProviderId?.(provider) ?? (this.hooks.resource === 'local' ? 'local-ai' : 'unknown')
        reply.execution.modelId = provider.modelId?.slice(0, 200)
        if (reply.execution.routing?.provider === 'third-party' && provider.inferenceConfiguration) {
          reply.execution.routing.inferenceConfiguration = provider.inferenceConfiguration
        }
        if (reply.execution.routing && session.workspaces[0] && this.hooks.authorized?.(session.workspaces[0].id)) {
          reply.execution.routing.workingDirectory = await this.hooks.workspaceRoot?.(session.workspaces[0].id)
        }
      }
      if (this.generation !== generation) return
      const instruction=messages.findLast(message=>message.role==='user')
      const thirdPartyReadOnly = generation.executionProvider === 'third-party' && config.agentMode === 'read-only'
      if(this.hooks.resolveComputerCommand && instruction && !instruction.attachments?.length && !resuming && !thirdPartyReadOnly){
        const result=await this.hooks.resolveComputerCommand(session,instruction.content,instruction.id,generation.abort.signal)
        if(this.generation!==generation || generation.abort.signal.aborted)return
        if(result.handled){
          if(result.success===false)throw new ChatError(result.text ?? 'The automation did not complete.')
          reply.content=result.text ?? 'The local action returned a verified receipt.'
          reply.status='complete'
          if(reply.execution){reply.execution.streamPhase=undefined;if(reply.execution.taskCheckpoint)reply.execution.taskCheckpoint.pendingActions=[]}
          return
        }
      }
      let migrationAuthorized = false
      if (resuming) {
        const previous = resumeEvidence(messages)
        const task = previous?.execution?.taskCheckpoint
        const accountChanged = Boolean(task?.accountRoute && task.accountRoute !== JSON.stringify(config.accountRoute ?? null) || previous?.execution?.accountId && previous.execution.accountId !== accountId)
        if (accountChanged) {
          migrationAuthorized = await this.approve({ title: 'Resume with the selected account', description: 'Send this task’s saved conversation, attachments, project context and verified results to the currently selected account/provider? Its own billing or subscription allowance applies. Credentials and native sessions will not be transferred.', fullAccessEligible: false }, generation.abort.signal)
          if (!migrationAuthorized) throw new ChatError('Task transfer was declined. Select the same ChatGPT account or explicitly approve the destination account before resuming. Completed work is preserved.')
        }
        const priorWorkspaces = previous?.execution?.taskCheckpoint?.workspaceIds
        if (priorWorkspaces && (priorWorkspaces.length !== session.workspaces.length || priorWorkspaces.some((id) => !session.workspaces.some((workspace) => workspace.id === id)))) throw new ChatError('The authorized project changed since this task paused. Reconnect the original project before continuing; completed changes remain preserved.')
      }
      if (accountId && reply.execution) reply.execution.accountId = accountId

      if (generation.abort.signal.aborted || this.generation !== generation) return
      clearTimeout(generation.timeout)
      generation.timeout = setTimeout(() => this.stopSession(session.id, 'The configured task deadline was reached. Review Activity for actual changes before continuing.', true, 'task_deadline'), policy.maxExecutionMinutes * 60_000)
      const completeMessages = messages
      const priorIdentity = resuming ? resumeEvidence(messages)?.execution?.taskCheckpoint : undefined
      const identityChanged = Boolean(priorIdentity && (priorIdentity.model !== (provider.modelId ?? config.model) || priorIdentity.accountRoute !== JSON.stringify(config.accountRoute ?? null) || priorIdentity.provider !== (this.hooks.usageProviderId?.(provider) ?? 'unknown')))
      const saved = identityChanged ? undefined : session.contextCheckpoint
      const index = saved ? messages.findIndex((entry) => entry.id === saved.coveredThrough) : -1
      const workspaceAllowed = !session.workspaces.length || session.workspaces.every((workspace) => this.hooks.authorized?.(workspace.id))
      if (resuming && !workspaceAllowed) throw new ChatError('Restore authorization for the original project before Resume Task. No operation was replayed.')
      if (workspaceAllowed && this.hooks.workspaceRoot && reply.execution?.taskCheckpoint) {
        const roots = await Promise.all(session.workspaces.map(workspace => this.hooks.workspaceRoot!(workspace.id)))
        const prior = resuming ? resumeEvidence(completeMessages)?.execution?.taskCheckpoint : undefined
        if (prior?.workspaceRoots && JSON.stringify(prior.workspaceRoots) !== JSON.stringify(roots)) throw new ChatError('The project directory changed since this task paused. Restore its original authorized workspace before resuming.')
        reply.execution.taskCheckpoint.workspaceRoots = roots
      }
      const checkpoint = provider.contextCheckpointFormat === 'openai-responses' && policy.taskCheckpoints && saved && workspaceAllowed && index >= 0 && saved.fingerprint === contextFingerprint(session, messages.slice(0, index + 1)) ? saved.input as unknown as ResponseInput : undefined
      const needsComputerTools = generation.executionProvider === 'third-party' && instruction &&
        (this.hooks.requiresChatComputer?.(session,instruction.content) ?? chatComputerInstruction(instruction.content))
      if (provider.verifyProjectTools && (workspaceAllowed && session.workspaces.length || needsComputerTools)) {
        const capability = reply.execution?.routing?.inferenceConfiguration
        const needsCheck = capability?.toolCalling === 'unverified'
        if (needsCheck) {
          capability.toolCalling = 'checking'
          this.publish()
        }
        try {
          await provider.verifyProjectTools(generation.abort.signal)
        } catch (error) {
          if (capability && capability.toolCalling !== 'disabled') capability.toolCalling = generation.abort.signal.aborted ? 'unverified' : 'failed'
          throw error
        }
        if (capability) capability.toolCalling = 'verified'
        if (generation.abort.signal.aborted || this.generation !== generation) return
      }
      if (checkpoint) messages = messages.slice(index + 1)
      else session.contextCheckpoint = undefined
      const originalUser = resuming ? completeMessages.findLast(entry => entry.role === 'user' && entry.content === priorIdentity?.originalRequest) : undefined
      const invoked = originalUser ?? [...messages].reverse().find((entry) => entry.role === 'user')
      let expandedRequest: string | undefined
      if (invoked?.command) {
        if (!this.hooks.resolveCommand) throw new ChatError('Slash command execution is unavailable.')
        const prompt = await this.hooks.resolveCommand(session, invoked.command, invoked.content, generation.abort.signal)
        expandedRequest = prompt
        if (reply.execution) reply.execution.subagentRequirements = workflowSubagentRequirements(prompt)
        log('ai.command_expanded', { command: invoked.command.name, model: config.model ?? 'provider-default', effort: config.effort, instructionBytes: Buffer.byteLength(prompt), historyMessages: messages.length })
        messages = messages.map((entry) => entry.id === invoked.id ? { ...entry, content: prompt } : entry)
      }
      if (resuming) {
        const previous = resumeEvidence(completeMessages)
        if (reply.execution && previous?.execution?.subagentRequirements?.length) reply.execution.subagentRequirements = previous.execution.subagentRequirements
        const activities = taskLineage(completeMessages, previous).flatMap(message => message.execution?.activities ?? [])
        const task = previous?.execution?.taskCheckpoint
        const recent = activities.slice(-16).map((activity) => {
          const files = activity.changes?.filter((change) => change.status === 'applied').map((change) => change.path).slice(0, 8) ?? []
          return `${activity.status}: ${activity.tool}${files.length ? `; applied: ${files.join(', ')}` : ''}`
        }).join('\n').slice(0, 2400)
        const verified = activities.filter((activity) => task?.verificationOperationIds.includes(activity.id)).slice(-5)
          .map((activity) => `${activity.status}: ${activity.tool}; ${activity.summary?.slice(0, 200) ?? 'No result summary'}`).join('\n')
        const children = [...new Map(activities.flatMap(a => a.subagent ? [[a.subagent.id, { id: a.subagent.id, taskKey: a.subagent.request.taskKey, status: a.subagent.status, role: a.subagent.request.role }] as const] : [])).values()]
        const answers = taskLineage(completeMessages, previous).filter(entry => entry.interaction?.status === 'answered').map(entry => ({question: entry.interaction!.question, answer: entry.interaction!.answer}))
        const credentialSources = new Set(task?.control?.operations.flatMap(op => op.credentialSource ? [JSON.stringify(op.credentialSource)] : []))
        const handoff = [
          'Continue the unfinished request. Do not repeat completed slices. Validate current targets before writes. Reuse verified results and existing child IDs.',
          `Original request: ${expandedRequest ?? task?.originalRequest ?? instruction?.content ?? ''}`,
          ...(instruction && originalUser?.id !== instruction.id ? [`Latest user instruction: ${instruction.content}`] : []),
          `Last recorded branch (revalidate): ${task?.lastKnownBranch ?? 'unknown'}`,
          `Recorded modified paths: ${[...new Set(activities.flatMap(a => a.changes?.filter(c => c.status === 'applied').map(c => c.path) ?? []))].join(', ') || 'none'}`,
          `Recent operations:\n${recent || 'none'}\nLast verification results:\n${verified || 'none'}`,
          `Pending: ${task?.pendingActions.join('; ') || 'Inspect remaining steps.'}`,
          ...(credentialSources.size ? [`Previous command credential references (ask again before use): ${[...credentialSources].join(', ')}`] : []),
          ...(answers.length ? [`Saved questions and user answers: ${JSON.stringify(answers)}`] : []),
          ...(children.length ? [`Saved child executions: ${JSON.stringify(children)}. Inspect or resume the existing ID before considering another assignment.`] : []),
        ].join('\n')
        // Put the original task attachments on the final request so provider history fitting keeps them.
        const attachments = [...new Map([...(originalUser?.attachments ?? []), ...(instruction?.attachments ?? [])].map(a => [a.id, a])).values()]
        const attached = new Set(attachments.map(a => a.id))
        messages = [...messages.map(m => m.attachments?.some(a => attached.has(a.id)) ? { ...m, attachments: m.attachments.filter(a => !attached.has(a.id)) } : m),
          { id: randomUUID(), role: 'user', status: 'complete', createdAt: Date.now(), content: handoff, attachments }]

      }
      if (reply.execution) {
        reply.execution.providerId = this.hooks.usageProviderId?.(provider) ?? (this.hooks.resource === 'local' || this.hooks.origin === 'athena-local' ? 'local-ai' : 'unknown')
        if (provider.modelId) reply.execution.modelId = provider.modelId.slice(0, 200)
        const prior = resuming ? resumeEvidence(completeMessages)?.execution?.taskCheckpoint : undefined
        if (prior?.provider && prior.provider !== reply.execution.providerId && !migrationAuthorized) {
          migrationAuthorized = await this.approve({ title: 'Resume with the selected provider', description: `Transfer saved task context from ${prior.provider} to ${reply.execution.providerId}? The selected provider's billing and data handling apply. No credentials or native session will be transferred.`, fullAccessEligible: false }, generation.abort.signal)
          if (!migrationAuthorized) throw new ChatError('Provider transfer was declined. Completed work remains saved.')
        }
        if (prior && reply.execution.taskCheckpoint) {
          reply.execution.taskCheckpoint.migration = { fromTaskId: prior.taskId, fromProvider: prior.provider, fromModel: prior.model, authorized: true }
          log('ai.task_migration', { taskId: reply.id, fromTaskId: prior.taskId, fromProvider: prior.provider ?? 'unknown', fromModel: prior.model, provider: reply.execution.providerId ?? 'unknown', model: provider.modelId ?? config.model ?? 'default', accountTransfer: migrationAuthorized })
        }
      }
      const historyFit = provider.promptHistoryLimitBytes && policy.automaticCompaction ? fitConversationHistory(messages, provider.promptHistoryLimitBytes) : undefined
      const historyLimitBytes = provider.promptHistoryLimitBytes ?? 0
      if (historyFit?.compacted) {
        messages = historyFit.messages
        const optimizedNotice = 'Conversation context optimized. Older turns were summarized for this provider; the full conversation and attachments remain saved.'
        if (reply.execution) reply.execution.budgetNotice = optimizedNotice
        log('ai.context_compacted', { provider: provider.constructor.name, model: provider.modelId ?? config.model ?? 'unknown', conversationId: session.id, executionId: reply.id,
          estimatedPromptTokens: Math.ceil(historyFit.finalBytes / 3), serializedPayloadBytes: historyFit.finalBytes, historyBytes: historyFit.originalBytes,
          projectContextBytes: 0, attachmentCount: 0, attachmentBytes: 0, compactionStatus: 'history-summary', estimatedContextRemaining: Math.max(0, historyLimitBytes - historyFit.finalBytes), safetyMarginBytes: Math.max(0, historyLimitBytes - historyFit.finalBytes) })
      }
      const activityTimeout = provider.executionTimeoutPolicy === 'activity'
      cursorNativeChanges = activityTimeout
      const progressTimed = activityTimeout || session.workspaces.length > 0 || generation.executionProvider === 'copilot'
      generation.activityTimeout = progressTimed
      const taskInactivityMs = policy.acpInactivityMinutes * 60_000
      // Native ACP tools use their own window, independent of prompt response
      // timing and of the non-ACP overall task deadline.
      const toolInactivityMs = policy.acpToolInactivityMinutes * 60_000
      const refreshTaskDeadline = () => {
        if (!progressTimed || this.generation !== generation || reply.execution?.approval || reply.nativeCodexQuestion && reply.nativeCodexQuestion.isBlocking !== false) return
        clearTimeout(generation.timeout)
        const runningTool = reply.execution?.streamPhase === 'running-tools'
        if (!activityTimeout) {
          generation.timeout = setTimeout(() => this.stopSession(session.id, `No execution progress for ${policy.maxExecutionMinutes} minutes. Last active operation: ${reply.execution?.activities.findLast(a => a.status === 'running')?.tool ?? 'provider response'}. Inspect Activity before resuming.`, true, 'task_deadline'), policy.maxExecutionMinutes * 60_000)
          return
        }
        generation.timeout = setTimeout(() => this.stopSession(session.id, runningTool
          ? 'A provider tool did not complete within its execution window. Review Activity and the current project state before continuing.'
          : 'The provider made no meaningful progress within the configured inactivity window. Review Activity and the current project state before continuing.', true), runningTool ? toolInactivityMs : taskInactivityMs)
      }
      generation.resumeTimeout = refreshTaskDeadline
      refreshTaskDeadline()
      if (this.hooks.resource === 'local') log('ai.local_chat_pipeline', { traceId: reply.id, stage: 'provider-initialization-complete', durationMs: Math.round(performance.now() - providerStarted), model: provider.modelId ?? config.model ?? 'selected-local-model' })
      if (reply.execution?.taskCheckpoint && provider.modelId) reply.execution.taskCheckpoint.model = provider.modelId
      if (this.generation !== generation) return
      const contextStarted = performance.now()
      const context = await this.hooks.prepare?.({ ...session, config: { ...config, contextSettings: policy } }, messages, generation.abort.signal)
      if (this.hooks.resource === 'local') log('ai.local_chat_pipeline', { traceId: reply.id, stage: 'context-preparation-complete', durationMs: Math.round(performance.now() - contextStarted), tools: context?.projectTools?.definitions.length ?? 0, repositoryCharacters: context?.repositoryText.length ?? 0 })
      if (provider.constructor.name === 'AntigravityProvider') log('ai.antigravity_execution', { executionId: reply.id, model: provider.modelId ?? 'unselected', stage: 'context-prepared', durationMs: Math.round(performance.now() - contextStarted), attachmentCount: context?.attachments.length ?? 0, repositoryBytes: Buffer.byteLength(context?.repositoryText ?? '', 'utf8') })
      const preparedHistoryBytes = Buffer.byteLength(JSON.stringify(messages.map(({ role, content, attachments }) => ({ role, content, attachments }))), 'utf8')
      const preparedProjectBytes = Buffer.byteLength(context?.repositoryText ?? '', 'utf8')
      const preparedAttachmentBytes = (context?.attachments ?? []).reduce((sum, attachment) => sum + Buffer.byteLength(attachment.data, 'utf8'), 0)
      const preparedBytes = preparedHistoryBytes + preparedProjectBytes + preparedAttachmentBytes
      log('ai.context_prepared', { provider: provider.constructor.name, model: provider.modelId ?? config.model ?? 'unknown', conversationId: session.id, executionId: reply.id,
        estimatedPromptTokens: Math.ceil(preparedBytes / 3), serializedPayloadBytes: preparedBytes, historyBytes: preparedHistoryBytes,
        projectContextBytes: preparedProjectBytes, attachmentCount: context?.attachments.length ?? 0, attachmentBytes: preparedAttachmentBytes,
        compactionStatus: historyFit?.compacted ? 'structured-history-summary' : provider.promptHistoryLimitBytes ? 'within-history-budget' : 'provider-managed',
        estimatedContextRemaining: provider.promptHistoryLimitBytes ? Math.max(0, provider.promptHistoryLimitBytes - preparedHistoryBytes) : -1,
        safetyMarginBytes: provider.promptHistoryLimitBytes ? Math.max(0, provider.promptHistoryLimitBytes - preparedHistoryBytes) : -1 })
      if (resuming && session.workspaces.length && !context?.projectTools?.definitions.length && !provider.nativeAgent) {
        if (generation.executionProvider === 'third-party') throw new ChatError('Athena could not attach authorized project tools to this request. Check Personal File Access and reconnect the original project, then resume.')
        throw new ChatError('The selected model has no verified project tool support. Choose an agent-capable model to resume this coding task. Completed work is preserved.')
      }
      if (context?.repositoryRef && reply.execution?.taskCheckpoint) {
        if (priorIdentity?.repositoryRef && priorIdentity.repositoryRef !== context.repositoryRef) throw new ChatError(`The repository changed from ${priorIdentity.repositoryRef} to ${context.repositoryRef}. Resume on the original branch or start a new task for this branch.`)
        reply.execution.taskCheckpoint.repositoryRef = context.repositoryRef
      }
      if (resuming) {
        const verifiedFiles = new Map<string, string | null>()
        for (const msg of taskLineage(completeMessages, resumeEvidence(completeMessages))) for (const a of msg.execution?.activities ?? []) for (const change of a.changes ?? []) {
          // Earlier releases recorded paths without hashes. A later write to
          // such a path needs review even after the current file has been read.
          if (change.status === 'applied') verifiedFiles.set(change.path, change.afterHash ?? (change.beforeHash ? null : 'unverified'))
          else verifiedFiles.delete(change.path)
        }
        context?.projectTools?.continuation?.(verifiedFiles)
      }
      if (context?.sources) reply.sources = context.sources
      if (context?.notice) this.state.contextNotice = [this.state.contextNotice, context.notice].filter(Boolean).join(' ')
      if (this.generation !== generation) return
      let complete = false
      const previousTask = resuming ? resumeEvidence(completeMessages)?.execution?.taskCheckpoint : undefined
      if (reply.execution?.taskCheckpoint && previousTask) {
        reply.execution.taskCheckpoint.parentTaskId = previousTask.taskId
        reply.execution.taskCheckpoint.recoveryAttempts = (previousTask.recoveryAttempts ?? 0) + 1
      }
      const continuation = new ContinuationController(policy, (state, durable) => {
        if (this.generation !== generation || !reply.execution?.taskCheckpoint) return
        reply.execution.taskCheckpoint.control = state
        this.checkpointTask(reply, session)
        if (!durable && !this.saveTimer) this.saveTimer = setTimeout(() => this.save(true), 500)
        if (durable && !this.save()) throw new ChatError('The task checkpoint could not be saved. Execution stopped before the next operation to avoid losing recovery records. Check disk space and folder permissions; completed work is preserved.')
      }, previousTask?.control, { taskId: reply.id, conversationId: session.id, provider: reply.execution?.providerId ?? 'unknown', model: provider.modelId ?? config.model ?? 'default', effort: config.effort, mode: config.agentMode ?? 'ask' })
      if (reply.execution?.taskCheckpoint) reply.execution.taskCheckpoint.control = structuredClone(continuation.state)
      // Track the existing executor at its shared boundary. This also covers
      // native SDK/app-server adapters that do not use ToolCallSession.
      if (context?.projectTools) {
        const tools = context.projectTools
        context.projectTools = { ...tools, executionTrackedByHost: true, execute: async (name, input, signal) => {
          signal.throwIfAborted(); tools.assertAccess()
          const risk = classifyOperation(tools, name, input), readOnly = risk === 'read-only'
          if (continuation.isReplay(name, input)) log('ai.operation_replay', { executionId: reply.id, tool: name, risk, confirmationRequired: !readOnly })
          const prior = continuation.previousAttempt(name, input)
          if (!readOnly && prior && (continuation.isReplay(name, input) || risk === 'non-idempotent' || risk === 'destructive' || name === 'execute_command')) {
            const allowed = await this.approve({ title: 'Confirm repeat of a saved operation', description: `This ${name} operation was already attempted in this task. Its effects may already exist. Inspect current Activity and project state before allowing it again.`, fullAccessEligible: false }, signal)
            if (!allowed) {
              const rejection = JSON.stringify({ ok: false, error: { code: 'uncertain_replay', message: `Permission denied for the repeat of ${name}. The operation was not executed.` } })
              const guard = continuation.operationStarted('replay_guard', { tool: name, fingerprint: prior.key }, 'read-only')
              continuation.operationFinished(guard, rejection)
              return rejection
            }
          }
          signal.throwIfAborted(); tools.assertAccess()
          const key = continuation.operationStarted(name, input, risk)
          let output: string
          try { output = await tools.execute(name, input, signal) }
          catch (error) { continuation.operationFinished(key, JSON.stringify({ ok: false, error: signal.aborted ? 'Cancelled' : error instanceof ChatError ? error.userMessage : 'Unverified operation' })); throw error }
          continuation.operationFinished(key, output)
          refreshTaskDeadline()
          return output
        } }
      }
      let recordedCompactions = 0
      for await (const chunk of provider.streamMessage(messages, { signal: generation.abort.signal, effort: config.effort, context, contextSettings: policy, checkpoint, storeArtifact: this.hooks.storeArtifact,
        continuation,
        turnInput: {
          ready: steer => { if (this.generation === generation) this.nativeSteering.set(session.id, steer) },
          question: (request, signal) => this.nativeQuestion(session, reply, request, signal),
          resolved: requestId => this.resolveQuestion(reply, requestId),
        },
        reliabilityIdentity: { provider: config.accountRoute?.provider ?? this.hooks.usageProviderId?.(provider) ?? 'api', model: provider.modelId ?? config.model ?? 'configured-model' },
        runtimeCapacity: provider.contextLimits,
        modelContextWindow: policy.modelContextWindows[contextModelKey(provider.modelId ?? config.model ?? '', config.accountRoute)],
        onResponseModel: model => { if (this.generation === generation && reply.execution?.taskCheckpoint && /^[a-zA-Z0-9._:/-]{1,200}$/.test(model)) reply.execution.taskCheckpoint.responseModel = model },
        onNativeSession: id => { if (reply.execution?.taskCheckpoint && this.generation === generation) { reply.execution.taskCheckpoint.nativeSessionId = id.slice(0, 256); this.save() } },
        activeRequest: [...messages].reverse().find(message => message.role === 'user')?.content,
        onMeaningfulProgress: refreshTaskDeadline,
        traceId: reply.id,
        onLocalInferenceTrace: event => log('ai.local_inference_trace', { traceId: reply.id, fromInputMs: Math.round(performance.now() - generation.startedAt), ...event }),
        executionId: reply.id,
        conversationId: session.id,
        diagnosticCounts: () => ({
          completedTools: reply.execution?.activities.filter((activity) => activity.status === 'complete').length ?? 0,
          fileChanges: new Set(reply.execution?.activities.flatMap((activity) => activity.changes?.filter((change) => change.status === 'applied').map((change) => change.path) ?? []) ?? []).size,
        }),
        onStreamPhase: (phase) => {
          if (this.generation !== generation || !reply.execution) return
          if (reply.execution.streamPhase !== phase) { reply.execution.streamPhase = phase; reply.execution.updatedAt = Date.now(); refreshTaskDeadline(); this.publish() }
          if (reply.execution.taskCheckpoint?.control) reply.execution.taskCheckpoint.control.status = phase === 'waiting-approval' ? 'waiting-permission' : phase === 'running-tools' ? 'waiting-tool' : 'running'
        },
        onStreamDiagnostic: (diagnostic) => {
          if (this.generation !== generation || !reply.execution) return
          reply.execution.streamDiagnostics = [...(reply.execution.streamDiagnostics ?? []), diagnostic].slice(-20)
          reply.execution.updatedAt = Date.now(); this.save(); this.publish()
        },
        permissionMode: config.agentMode ?? 'ask',
        permissionStateVersion: this.permissionVersions.get(session.id) ?? 0,
        onBudget: (notice) => {
          if (this.generation !== generation || !reply.execution || reply.execution.budgetNotice === notice) return
          reply.execution.budgetNotice = notice; this.publish()
        },
        onBudgetSummary: (summary) => {
          if (this.generation !== generation || !reply.execution) return
          reply.execution.budgetSummary = summary
          reply.execution.updatedAt = Date.now(); this.save(); this.publish()
        },
        requestApproval: async (title, description, signal, changes, rememberScope, fullAccessEligible, operation) => {
          const input = { title, description }
          const risk = operation?.risk ?? 'unknown'
          const replay = risk !== 'read-only' && resuming && continuation.isReplay('native_permission', input)
          const allowed = await this.approve({ title: replay ? `Confirm repeat: ${title}` : title, description: replay ? `This native operation was already authorized during the saved task and may have taken effect. Inspect current state before repeating it.\n\n${description}` : description, changes, rememberScope: replay ? undefined : rememberScope, fullAccessEligible: replay ? false : fullAccessEligible }, signal)
          const grant = continuation.operationStarted('native_permission', input, risk)
          continuation.operationFinished(grant, JSON.stringify(allowed ? {ok:true} : {error:'Permission denied'}))
          return allowed
        },
        onPromptBudget: budget => {
          if (this.generation !== generation || !reply.execution) return
          reply.execution.promptBudget = { ...budget, routeKey: contextModelKey(provider.modelId ?? config.model ?? '', config.accountRoute) }
          this.publish()
        },
        onUsage: (usage) => {
          if (this.generation !== generation || !reply.execution) return
          for (; recordedCompactions < usage.compactions; recordedCompactions++) {
            this.recordStreamActivity(reply, { type: 'activity', id: randomUUID(), tool: 'context_compaction', label: 'Compacted context', status: 'complete',
              summary: `Provider context after compaction: ${usage.contextTokens.toLocaleString()} tokens.` })
          }
          reply.execution.contextUsage = usage; reply.execution.updatedAt = Date.now(); this.publish()
        },
        onModelResponse: (usage) => {
          if (this.generation !== generation || !reply.execution) return
          const previous = reply.execution.providerUsage
          reply.execution.providerUsage = {
            inputTokens: (previous?.inputTokens ?? 0) + usage.inputTokens,
            cachedInputTokens: (previous?.cachedInputTokens ?? 0) + (usage.cachedInputTokens ?? 0),
            cacheCreationInputTokens: (previous?.cacheCreationInputTokens ?? 0) + (usage.cacheCreationInputTokens ?? 0),
            outputTokens: (previous?.outputTokens ?? 0) + usage.outputTokens,
            reasoningTokens: (previous?.reasoningTokens ?? 0) + (usage.reasoningTokens ?? 0),
            requestCount: (previous?.requestCount ?? 0) + 1,
            incompleteRequests: previous?.incompleteRequests,
            estimated: Boolean(previous?.estimated || usage.estimated), updatedAt: Date.now(),
          }
          reply.execution.updatedAt = Date.now(); this.publish()
        },
        onModelRequestUnresolved: () => {
          if (this.generation !== generation || !reply.execution) return
          const previous = reply.execution.providerUsage
          reply.execution.providerUsage = {
            inputTokens: previous?.inputTokens ?? 0, cachedInputTokens: previous?.cachedInputTokens ?? 0,
            cacheCreationInputTokens: previous?.cacheCreationInputTokens ?? 0, outputTokens: previous?.outputTokens ?? 0,
            reasoningTokens: previous?.reasoningTokens ?? 0, requestCount: previous?.requestCount ?? 0,
            incompleteRequests: (previous?.incompleteRequests ?? 0) + 1, estimated: true, updatedAt: Date.now(),
          }
          reply.execution.updatedAt = Date.now(); this.publish()
        },
        onRecovery: (recovery) => {
          if (this.generation !== generation || !reply.execution) return
          reply.execution.recovery = recovery
          if (reply.execution.taskCheckpoint) reply.execution.taskCheckpoint.pendingActions = [...recovery.pendingTools.map((tool) => `Unexecuted interrupted request: ${tool}`), 'Finish the original request; review current files and verification before further changes.']
          this.checkpointTask(reply, session)
          reply.execution.updatedAt = Date.now(); this.phase('thinking'); this.save(); this.publish()
        },
        onCheckpointUnavailable: () => {
          if (this.generation === generation && session.contextCheckpoint) { session.contextCheckpoint = undefined; this.save() }
        },
        onCheckpoint: (input) => {
          if (this.generation !== generation || !completeMessages.length || !policy.taskCheckpoints) return
          session.contextCheckpoint = { fingerprint: contextFingerprint(session, completeMessages), coveredThrough: completeMessages.at(-1)!.id, savedAt: Date.now(), input: input as unknown as Array<Record<string, unknown>> }
          this.save()
        },
      })) {
        if (this.generation !== generation) return
        if (chunk.type === 'done') { complete = true; break }
        if (chunk.type === 'interaction') {
          const parsed = choiceInteractionSchema.safeParse(chunk.interaction)
          if (parsed.success && parsed.data.conversationId === session.id && parsed.data.messageId === reply.id) {
            reply.interaction = parsed.data
            if (reply.execution) reply.execution.updatedAt = Date.now()
            this.publish()
          }
          continue
        }
        if (chunk.type === 'activity') {
          this.recordStreamActivity(reply, chunk)
          await this.snapshotStreamImage(reply, chunk, generation.abort.signal)
          if (reply.execution) reply.execution.updatedAt = Date.now()
          if (activityTimeout && chunk.status !== 'running') { this.checkpointTask(reply, session); this.save() }
          if (activityTimeout && chunk.status !== 'running') refreshTaskDeadline()
          if (chunk.status === 'running' && this.state.phase !== 'thinking') this.phase('thinking')
          if (!this.publishTimer) this.publishTimer = setTimeout(() => this.publish(false, reply.id), 80)
          continue
        }
        if (chunk.type === 'artifact') {
          this.recordStreamArtifact(reply, chunk.artifact)
          if (reply.execution) reply.execution.updatedAt = Date.now()
          this.publish(true); this.save()
          continue
        }
        if (reply.content.length + chunk.text.length > MAX_RESPONSE_LENGTH) throw new ChatError('The response reached Athena’s display limit. Ask for a shorter answer.')
        if (progressTimed && chunk.text.trim()) refreshTaskDeadline()
        reply.content += chunk.text
        this.timeline(reply, 'text', chunk.text)
        if (reply.execution) reply.execution.updatedAt = Date.now()
        if (this.state.phase !== 'speaking') this.phase('speaking')
        if (!this.publishTimer) this.publishTimer = setTimeout(() => this.publish(false, reply.id), 40)
      }
      if (this.generation !== generation) return
      if (!complete) throw new ChatError('The response ended unexpectedly. Please retry.')
      await context?.projectTools?.validateCompletion?.()
      if (this.generation !== generation) return
      reply.content = stripTrailingSourcesSection(reply.content)
      reply.interaction ??= parseChoiceInteraction(reply.content, { conversationId: session.id, messageId: reply.id })?.interaction
      const timeline = reply.execution?.timeline
      if (timeline?.length) {
        let trailingTextStart = timeline.length
        while (trailingTextStart > 0 && timeline[trailingTextStart - 1].kind === 'text') trailingTextStart--
        if (trailingTextStart < timeline.length) {
          const trailingText = timeline.slice(trailingTextStart)
          const combined = trailingText.map((event) => event.text ?? '').join('')
          const visible = stripTrailingSourcesSection(combined)
          if (visible !== combined) timeline.splice(trailingTextStart, trailingText.length, ...(visible ? [{ ...trailingText[0], text: visible }] : []))
        }
      }
      reply.status = 'complete'
      if (reply.execution) reply.execution.streamPhase = undefined
      if (reply.execution?.taskCheckpoint) {
        // A normal provider turn end is not proof that a development objective
        // was verified. Preserve unresolved operations and interactive pauses.
        const latestByTool = new Map(reply.execution.activities.map(activity => [activity.tool, activity]))
        const latestByInput = new Map(continuation.state.operations.filter(op => op.runId === reply.id).map(op => [op.key, op]))
        const unresolvedCommand = [...latestByInput.values()].some(op => op.tool === 'execute_command' && op.status !== 'complete')
        const failed = unresolvedCommand || [...latestByTool.values()].some(activity => (activity.status === 'error' || activity.status === 'cancelled') && activity.summary !== 'This operation already succeeded in this request; do not duplicate it.')
        if (!failed && !reply.interaction) reply.execution.taskCheckpoint.pendingActions = []
        if (failed && !reply.interaction) reply.execution.taskCheckpoint.pendingActions = ['Review failed or unconfirmed operations in Activity and verify the remaining objective.']
        if (reply.execution.taskCheckpoint.control) reply.execution.taskCheckpoint.control.status = reply.interaction ? 'waiting-user' : failed ? 'blocked' : 'responded'
      }
      log('ai.request_completed')
      log('ai.task_outcome', { provider: reply.execution?.providerId ?? 'unknown', model: reply.execution?.modelId ?? config.model ?? 'default', effort: config.effort, taskId: reply.id, conversationId: session.id, durationMs: Date.now() - reply.createdAt, status: reply.execution?.taskCheckpoint?.control?.status ?? 'responded', continuations: continuation.state.continuations, compactions: continuation.state.compactions, toolCalls: reply.execution?.activities.length ?? continuation.state.toolCalls })
    } catch (error) {
      if (this.generation !== generation) return
      reply.status = 'error'
      if (reply.execution) reply.execution.streamPhase = 'paused'
      reply.error = error instanceof ChatError ? error.userMessage : 'Athena could not complete the request. Please retry.'
      if (error instanceof ChatError && error.code === 'codex-input-size') {
        const session = this.current(), user = messages.findLast(message => message.role === 'user')
        // The native turn was never submitted. Return it to the composer when
        // it is safe to do so without overwriting anything entered meanwhile.
        if (user && !session.draft && !session.attachments.length && session.messages.at(-2)?.id === user.id && session.messages.at(-1)?.id === reply.id) {
          session.draft = user.content
          session.attachments = user.attachments ?? []
          session.messages.splice(-2)
        }
      }
      if (reply.execution?.taskCheckpoint?.control) {
        reply.execution.taskCheckpoint.control.status = 'resumable'
        reply.execution.taskCheckpoint.control.stopReason ??= 'provider-or-tool-interrupted'
      }
      if (error instanceof ChatError && error.code === 'auth-reconnect' && reply.execution) {
        reply.execution.status = 'waiting-auth'
        if (reply.execution.taskCheckpoint) reply.execution.taskCheckpoint.pendingActions = ['Reconnect the same ChatGPT account, inspect current project state, then continue unfinished work without repeating completed changes.']
        this.timeline(reply, 'status', 'ChatGPT authorization needs reconnection. Completed operations and file changes remain recorded.')
      } else if (error instanceof ChatError && error.code === 'auth-refreshed') this.timeline(reply, 'status', 'ChatGPT authorization was renewed. Continue the unfinished task from the recorded results.')
      if (reply.execution?.activities.length) {
        const finished = reply.execution.activities.filter((activity) => activity.status === 'complete').length
        const modified = new Set(reply.execution.activities.flatMap((activity) => activity.changes?.filter((change) => change.status === 'applied').map((change) => change.path) ?? [])).size
        reply.error += modified || !cursorNativeChanges
          ? ` ${finished} completed operations; ${modified} recorded file change${modified === 1 ? '' : 's'}. See Activity for results and remaining verification before resuming.`
          : ` ${finished} completed operations. Athena has no verified file-change count for this turn; inspect the project before resuming.`
      }
      this.state.error = reply.error
      log('ai.request_failed')
    } finally {
      clearTimeout(generation.timeout)
      if (this.generation === generation) {
        const request = messages.findLast(m=>m.role==='user')
        const priorRun = request?.queuedFrom && this.current().messages.find(m=>m.id===request.queuedFrom)?.execution
        if (priorRun && priorRun.browserCheckpoint?.nextMessageId===request?.id) {
          const note = reply.status==='complete' ? 'The continuation verified the pending operation.' :
            generation.browserSuccessor ? 'The continuation reached its next checkpoint.' : 'The continuation paused. See the following turn for the blocker.'
          priorRun.budgetNotice=priorRun.budgetNotice?.replace('Preparing browser continuation…',note)
        }
        this.nativeSteering.delete(this.current().id)
        if (reply.execution?.browserBlocked && reply.status==='complete') {
          reply.status='stopped'
          reply.error=reply.execution.budgetNotice
        }
        if (reply.execution) { for (const activity of reply.execution.activities) if (activity.status === 'running') { activity.status = 'cancelled'; activity.finishedAt = Date.now(); activity.summary = 'The provider did not report a final status for this operation.' }; this.checkpointTask(reply, this.current()); if (reply.execution.recovery) reply.execution.recovery.continuing = false; reply.execution.finishedAt = Date.now(); if (reply.execution.status !== 'waiting-auth') reply.execution.status = reply.status === 'complete' && reply.execution.taskCheckpoint?.control?.status !== 'blocked' ? 'complete' : 'error' }
        generation.abort.abort()
        generation.releaseResource?.(); generation.releaseResource = undefined
        this.generation = undefined
        if (generation.browserSuccessor && reply.status==='stopped' && !reply.error && generation.queueContext===this.followupContext(this.current()) &&
            !reply.execution?.timeline?.some(e=>e.delivery==='queued')) {
          if (generation.controllerReserved) this.running--
          this.current().messages.push(generation.browserSuccessor)
          if (this.save()) {
            this.start(false,generation.config)
            return
          }
          this.current().messages.pop()
          generation.controllerReserved=false
          reply.error='Could not save the continuation. The browser operation was not submitted.'
        }
        this.applyPendingCursorModel()
        this.phase('idle'); this.publish(true)
        this.hooks.taskEnded?.(this.current().id, reply)
        const session = this.current()
        if (!(this.hooks.isViewed?.(session.id) ?? session.id === this.library.activeId)) {
          session.unreadCompletion = reply.status === 'complete' && reply.execution?.status !== 'error' ? 'complete' : 'failed'
          const event = { sessionId: session.id, title: session.title, executionId: reply.id, status: session.unreadCompletion, unreadCount: this.unreadCount() }
          this.hooks.unreadChanged?.(event.unreadCount)
          this.hooks.executionEnded?.(event)
          this.publish(true)
          this.save()
        }
        if (generation.controllerReserved) this.running--
        this.drain()
        this.finishQueuedInputs(reply, generation, generation.nativeCompletedBeforeBrowserPause===true || reply.status === 'complete' && reply.execution?.status === 'complete')
      }
    }
  }
  stop(message?: string, failed = false, reason?: StreamFailureKind): ChatResult {
    const generation = this.generation
    if (!generation) return { ok: true }
    this.generation = undefined
    this.nativeSteering.delete(this.current().id)
    generation.abort.abort(reason ? new StreamFault(reason, message ?? 'Execution stopped.') : undefined); clearTimeout(generation.timeout)
    generation.releaseResource?.(); generation.releaseResource = undefined
    if (generation.queued) {
      const index = this.queue.findIndex(entry => entry.id === this.current().id)
      if (index >= 0) this.queue.splice(index, 1)
    }
    const reply = this.state.messages.find((entry) => entry.id === generation.id)
    if (reply) { reply.status = failed ? 'error' : 'stopped'; reply.error = message }
    if (reply?.execution) {
      // Local providers share the guarded filesystem executor. Preserve the
      // same partial-change summary for Ollama and future local runtimes; the
      // model identifier must not decide whether cancellation is reported.
      const localExecution = generation.executionProvider === 'local' || this.hooks.resource === 'local' || this.hooks.origin === 'athena-local' || this.current().config.model?.startsWith('mlx:')
      if (!failed && localExecution && this.current().workspaces.length) {
        const applied = [...new Set(reply.execution.activities.flatMap(activity => (activity.changes ?? []).filter(change => change.status === 'applied').map(change => change.path)))]
        const summary = applied.length
          ? `Partially completed; remaining operations cancelled. Applied file changes: ${applied.slice(0, 12).join(', ')}${applied.length > 12 ? ' (see Activity for all changes)' : ''}. Review Activity for verification results; completed work is preserved.`
          : 'Cancelled. Pending operations were stopped. No completed file changes are recorded in Activity.'
        reply.content = [reply.content.trimEnd(), summary].filter(Boolean).join('\n\n')
      }
      if (reply.execution.taskCheckpoint?.control) { reply.execution.taskCheckpoint.control.status = failed ? 'resumable' : 'cancelled'; reply.execution.taskCheckpoint.control.stopReason = reason ?? (failed ? 'execution-deadline-or-permission-change' : 'user-cancelled') }
      this.checkpointTask(reply, this.current())
      if (reply.execution.recovery) reply.execution.recovery.continuing = false
      reply.execution.finishedAt = Date.now(); reply.execution.status = failed ? 'error' : 'cancelled'; reply.execution.streamPhase = 'paused'; reply.execution.approval = undefined
      for (const activity of reply.execution.activities) if (activity.status === 'running') { activity.status = 'cancelled'; activity.finishedAt = Date.now() }
    }
    this.state.error = message ?? null
    this.applyPendingCursorModel()
    this.phase('idle'); this.publish(true)
    if (reply) this.finishQueuedInputs(reply, generation, false)
    if (reply) this.hooks.taskEnded?.(this.current().id, reply)
    if (generation.controllerReserved) { this.running--; this.drain() }
    log('ai.request_stopped')
    return { ok: true }
  }
  stopSession(id: string, message?: string, failed = false, reason?: StreamFailureKind): ChatResult { return this.executionScope.run(id, () => this.stop(message, failed, reason)) }
  stopAll(message?: string): void {
    this.drainingPaused = true
    try { for (const id of [...this.generations.keys()]) this.stopSession(id, message) }
    finally { this.drainingPaused = false; this.drain() }
  }
  clear(): ChatResult {
    this.clearHandsFreeContext()
    this.stop()
    this.media?.release(this.current())
    if (this.current().nativeCodex || this.current().previousCodexThreads || this.current().nativeAntigravity || this.current().nativeCursor) {
      this.storage?.archive(this.current())
      if (this.current().nativeAntigravity) this.hooks.releaseAntigravity?.(this.current().nativeAntigravity!.id)
      if (this.current().nativeCursor) this.hooks.releaseCursor?.(this.current().nativeCursor!.id)
      this.current().nativeCursor = undefined
      this.current().nativeAntigravity = undefined
      this.current().nativeCodex = undefined
      this.current().previousCodexThreads = undefined
      this.current().codexAccess = undefined
    }
    this.current().messages = []; this.current().contextCheckpoint = undefined; this.state.messages = this.current().messages; this.current().attachments = []; this.current().draft = ''; this.state.error = null
    this.publish()
    return { ok: true }
  }
  dispose(): void {
    if (this.disposed) return
    this.media?.dispose()
    this.disposed = true
    this.cancelHandsFreeReply()
    this.stopAll()
    for (const timer of this.publishTimers.values()) clearTimeout(timer)
    this.publishTimers.clear()
    this.save()
    this.storage?.close?.()
    this.state.messages = []
  }
}

function resumeEvidence(messages: ChatMessage[]): ChatMessage | undefined {
  const last = messages.findLast(message => message.role === 'assistant' && message.execution?.taskCheckpoint)
  if (!last) return undefined
  // A reconnect or initialization failure can have an empty control record.
  // Follow only this task’s parents, never take receipts from another user task.
  return taskLineage(messages, last).reverse().find(m => m.execution?.activities.length || m.execution?.taskCheckpoint?.control?.operations.length) ?? last
}

function taskLineage(messages: ChatMessage[], last?: ChatMessage): ChatMessage[] {
  const byId = new Map(messages.map(message => [message.id, message]))
  const result: ChatMessage[] = [], seen = new Set<string>()
  while (last && !seen.has(last.id)) {
    seen.add(last.id); result.push(last)
    last = byId.get(last.execution?.taskCheckpoint?.parentTaskId ?? '')
  }
  return result.reverse()
}
