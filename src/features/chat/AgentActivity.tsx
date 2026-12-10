import { CodexQuestions } from './CodexQuestions'
import { ChatChoices, parseChoiceInteraction } from './ChatChoices'
import { matchingChoiceOption, sameChoice } from '../../../shared/chatInteraction'
import { agentModes } from '../../../shared/agent'
import { scrollWithinTranscript } from './scrollTranscript'
import { createContext, Fragment, memo, useContext, useEffect, useState } from 'react'
import { elapsedLabel, isReasoningActivity, type ActivityPage, type AgentExecution, type ChangePreview, type TimelineEvent } from '../../../shared/agent'
import { useChat } from '../../store/chatStore'
import { desktop } from '../../services/desktop'
import { ActivityImagePreview } from './ActivityImagePreview'
import { ArtifactCards } from './ArtifactCards'
import { MediaJobControls } from './MediaJobControls'
import { MessageMarkdown } from './MessageMarkdown'
import { UserMessageReceipt } from './UserMessageReceipt'
import { Bot, BookOpen, Camera, CircleAlert, ChevronRight, ClipboardList, Copy, FilePenLine, FilePlus, Film, FolderOpen, Folders, GitBranch, Globe, Image, Info, Layers, Monitor, MoveRight, Search, ShieldCheck, SquareTerminal, Trash2, Wrench } from 'lucide-react'
import type { AgentActivity as Operation } from '../../../shared/agent'
import type { ChatMessage } from '../../../shared/chat'
import { useAthena } from '../../store/athenaStore'
import { activityFamily, activitySectionId, isVisibleActivity, normalizeActivityFileIdentity, reportedFileChanges } from './agentTimelinePresentation'
import { activeActivityHeader, activityGroupTitle, conversationActivityBlocks, conversationOperations, type ConversationOperation } from './conversationActivity'
import type { StreamDiagnostic, StreamPhase } from '../../../shared/streamDiagnostics'

function StreamDiagnostics({ items }: { items?: StreamDiagnostic[] }) {
  if (!items?.length) return null
  const report = JSON.stringify({ format: 'Athena sanitized stream diagnostics v1', failures: items }, null, 2)
  return <details className="agent-stream-diagnostics"><summary>Connection diagnostics · {items.length} {items.length === 1 ? 'event' : 'events'}</summary>
    <p>Request identifiers and counters only; no message contents or credentials are included.</p>
    <button className="chat-action" onClick={() => void desktop.copyChatText({ text: report })}>Copy sanitized report</button>
    <pre>{report}</pre>
  </details>
}

type ActivityControls = {
  context: typeof desktop.chatContext
  command: ReturnType<typeof useChat.getState>['command']
  pending: boolean
}
const ActivityControlsContext = createContext<{ controls?: ActivityControls; messageId?: string }>({})

const categoryIcons = { files: Folders, search: Search, terminal: SquareTerminal, git: GitBranch, computer: Monitor, agent: Bot, media: Image, context: Layers, other: Wrench }
const operationIcons: Partial<Record<ConversationOperation['action'], typeof Wrench>> = {
  read: BookOpen, list: FolderOpen, listDirectory: FolderOpen, create: FilePlus, createDirectory: FolderOpen,
  update: FilePenLine, write: FilePenLine, delete: Trash2, deleteDirectory: Trash2, rename: MoveRight, move: MoveRight, copy: Copy,
  inspect: Search, patch: FilePenLine, restore: FilePenLine, browser: Globe, plan: ClipboardList, screenshot: Camera,
  generateVideo: Film, attachVideo: Film,
}

const interruptPhaseLabels: Partial<Record<StreamPhase, string>> = {
  'waiting-approval': 'Waiting for approval',
  recovering: 'Reconnecting...',
  cancelling: 'Stopping',
  disconnected: 'Disconnected',
  paused: 'Paused',
}
const thinkingLabel = 'Thinking...'

function isStreaming(message: ChatMessage): boolean {
  const { execution } = message
  return message.status === 'streaming' && (!execution || execution.status === 'working' && execution.finishedAt === undefined)
}

export function showActivityShimmer(message: ChatMessage): boolean {
  const { execution } = message
  const phase = execution?.streamPhase
  return isStreaming(message) && !message.nativeCodexQuestion && !execution?.approval && !(phase && interruptPhaseLabels[phase])
}

export function AgentLiveStatus({ message }: { message: ChatMessage }) {
  const execution = message.execution
  if (!isStreaming(message)) return null
  const phase = execution?.streamPhase
  const phaseLabel = phase ? interruptPhaseLabels[phase] : undefined
  const toolRunning = phase === 'running-tools' ||
    execution?.activities.some(activity => activity.status === 'running' && !isReasoningActivity(activity))
  const label = execution?.approval ? 'Waiting for approval'
    : message.nativeCodexQuestion ? 'Awaiting user input...'
    : phaseLabel ?? (phase === 'waiting-subagents' || phase === 'connecting' || phase === 'preparing' ? 'Waiting...'
      : toolRunning ? 'Running tools...' : thinkingLabel)
  return <div className="agent-live-status" role="status"><span className={label === thinkingLabel ? 'agent-status-shimmer' : undefined}>{label}</span></div>
}

function changeKind(change: ChangePreview): string {
  if (change.diff.startsWith('--- /dev/null')) return 'Created'
  if (change.diff.split('\n').slice(0, 2).some((line) => line === '+++ /dev/null')) return 'Deleted'
  return 'Modified'
}
function changeCounts(changes: ChangePreview[]): { added: number; removed: number } {
  let added = 0, removed = 0
  for (const change of changes) for (const line of change.diff.split('\n').slice(2)) {
    if (line.startsWith('+')) added++
    else if (line.startsWith('-')) removed++
  }
  return { added, removed }
}

function StatusMark({ status }: { status: Operation['status'] | 'proposed' | 'conflict' }) {
  if (status === 'complete') return null
  return <span className="agent-timeline-state" aria-hidden="true">
    {status === 'error' ? <><CircleAlert size={12} /> Failed</> : { running: 'Running', cancelled: 'Cancelled', proposed: 'Proposed', conflict: 'Conflict' }[status]}
  </span>
}

function terminalResult(activity: Operation): { output: string; exitCode?: number | null } {
  if (!activity.fullOutput) return { output: '' }
  if (activity.status === 'running') return { output: activity.fullOutput.slice(-2400) }
  try {
    const parsed: unknown = JSON.parse(activity.fullOutput)
    if (parsed && typeof parsed === 'object' && 'output' in parsed && typeof parsed.output === 'string') {
      const exitCode = 'exitCode' in parsed && (typeof parsed.exitCode === 'number' || parsed.exitCode === null) ? parsed.exitCode : undefined
      return { output: parsed.output, exitCode }
    }
  } catch { /* Older saved activities may contain plain output. */ }
  return { output: activity.fullOutput }
}

function OperationDetails({ row, sessionId, canRevert }: { row: ConversationOperation; sessionId?: string; canRevert: boolean }) {
  const { activity } = row
  const { controls, messageId } = useContext(ActivityControlsContext)
  if (row.action === 'image') return <div className="agent-timeline-details">
    <ActivityImagePreview activity={activity} sessionId={sessionId} messageId={messageId} context={controls?.context} />
  </div>
  const terminal = activityFamily(activity) === 'terminal'
  const result = terminal ? terminalResult(activity) : undefined
  const output = result?.output ?? activity.fullOutput ?? ''
  const exitCode = activity.exitCode === undefined ? result?.exitCode : activity.exitCode
  const duration = activity.durationMs ?? (activity.finishedAt === undefined ? undefined : Math.max(0, activity.finishedAt - activity.startedAt))
  const changes = row.change && row.action !== 'move' && row.action !== 'rename' ? [row.change] : activity.changes
  return <div className="agent-timeline-details">
    <p><span className="chat-sr-only">Tool:</span><code>{activity.tool}</code> · {activity.status} · Started {new Date(activity.startedAt).toLocaleTimeString()}{activity.finishedAt ? ` · Finished ${new Date(activity.finishedAt).toLocaleTimeString()}` : ''}{duration !== undefined ? ` · ${(duration / 1000).toFixed(1)}s` : ''}{exitCode !== undefined ? ` · Exit ${exitCode ?? 'unknown'}` : ''}</p>
    {row.target && <p>Target <code>{row.target}</code></p>}
    {terminal ? <div className="agent-original-command"><span>Original command</span><pre>{activity.rawCommand?.trim() ? activity.rawCommand : activity.label}</pre></div>
      : activity.label !== row.target && <p>{activity.label}</p>}
    {activity.summary && <p>{activity.summary}</p>}
    {activity.hasImagePreview && <ActivityImagePreview activity={activity} sessionId={sessionId} messageId={messageId} context={controls?.context} />}
    {output && <details className="agent-operation-output"><summary>Output · {output.length.toLocaleString('en-US')} characters</summary><pre>{output}</pre></details>}
    {changes?.map((change) => <ChangeReview key={change.id} change={change} sessionId={sessionId} canRevert={canRevert} />)}
  </div>
}

function SubagentDetails({ activity, children, detailsPrefix, sessionId, canRevert }: { activity: Operation; children: Operation[]; detailsPrefix: string; sessionId?: string; canRevert: boolean }) {
  const { controls } = useContext(ActivityControlsContext)
  const onlineCommand = useChat(state => state.command)
  const onlinePending = useChat(state => state.pending)
  const command = controls?.command ?? onlineCommand
  const pending = controls?.pending ?? onlinePending
  const run = activity.subagent!
  const result = run.result
  const budget = run.budget
  const executionBudget = run.executionBudget
  const tokens = (value: number) => value.toLocaleString('en-US')
  return <div className="agent-timeline-details agent-subagent-details">
    <p>{run.request.task}</p>
    <p>{run.request.mode.replaceAll('_', ' ')} · {run.status} · {run.model ?? 'Provider default'} · {run.effort} effort</p>
    <p>{run.iterations} iterations · {run.toolCalls} tool calls{run.attempts > 1 ? ` · attempt ${run.attempts}` : ''}</p>
    {executionBudget ? <div aria-label="Sub-agent execution limits">
      <p>Tool calls: Settings {executionBudget.configuredToolCalls} · {executionBudget.requestedToolCalls === null ? 'Inherited allocation' : `Task / workflow cap ${executionBudget.requestedToolCalls}`} · Effective {executionBudget.effectiveToolCalls} · Consumed {run.toolCalls} · Remaining {executionBudget.remainingToolCalls}</p>
      <p>Iterations: Settings {executionBudget.configuredIterations} · {executionBudget.requestedIterations === null ? 'Inherited allocation' : `Task / workflow cap ${executionBudget.requestedIterations}`} · Effective {executionBudget.effectiveIterations} · Consumed {run.iterations} · Remaining {executionBudget.remainingIterations}</p>
      <p>Each attempted tool counts once, including failed/invalid calls. Deferred calls do not count. Iterations include model-request retries and the reserved final assessment.</p>
      {!!executionBudget.repeatedResults && <p>Repeated results {executionBudget.repeatedResults} · Consecutive calls without new evidence {executionBudget.noProgressCalls}</p>}
      {executionBudget.lastBatch && <p>Limited batch: {executionBudget.lastBatch.requested} requested · {executionBudget.lastBatch.executed} admitted · {executionBudget.lastBatch.deferred} not executed</p>}
      {executionBudget.finalization && <p>Final assessment reason: {executionBudget.finalization.reason.replaceAll('_', ' ')} — {executionBudget.finalization.message}</p>}
    </div> : <p>Legacy execution limits: {run.request.maxToolCalls === undefined ? 'inherited tool allowance (not recorded)' : `Task tool cap ${run.request.maxToolCalls}`} · {run.request.maxIterations === undefined ? 'inherited iteration allowance (not recorded)' : `Task iteration cap ${run.request.maxIterations}`}. Current Settings do not change historical allocations.</p>}
    {budget ? <div aria-label="Sub-agent token budget">
      <p>Configured {tokens(budget.configuredTokens)} · {budget.requestedTokens === null ? 'Inherited allocation' : `Child allocation ${tokens(budget.requestedTokens)}`} · Effective {tokens(budget.effectiveTokens)} tokens</p>
      <p>Consumed {tokens(budget.consumedTokens)} · Remaining {tokens(budget.remainingTokens)} · Reserved for active request {tokens(budget.reservedInput + budget.reservedOutput)} · Available {tokens(budget.availableTokens)}</p>
      <p>Provider-reported {tokens(budget.measuredInput + budget.measuredOutput)} · Estimated / unreported {tokens(budget.estimatedInput + budget.estimatedOutput)}{budget.legacyEstimate ? ' (includes preserved legacy estimates)' : ''}</p>
      <p>Input {tokens(run.inputTokens)} · Output {tokens(run.outputTokens)} · Reported reasoning {tokens(budget.reasoningTokens)} (already included in output). Tool results count as input when sent; they are not added again.</p>
      <p>Configured per-request context {tokens(budget.configuredContext)} · {budget.requestedContext === null ? 'Inherited allocation' : `Task allocation ${tokens(budget.requestedContext)}`} · Effective context cap {tokens(budget.effectiveContext)} · Model context {budget.modelContext === null ? 'not reported' : tokens(budget.modelContext)}{budget.modelContext !== null && !budget.modelLimitsVerified ? ' (conservative fallback)' : ''} · Model output limit {budget.modelMaxOutput === null ? 'not reported' : tokens(budget.modelMaxOutput)}{!budget.outputLimitEnforced && ' · Output length is provider-managed; reservations are estimates, not a provider quota.'}</p>
      {budget.contextLimitReason && <p>{budget.contextLimitReason}</p>}
      {budget.lastRequest && <p>Last request check: {tokens(budget.lastRequest.inputTokens)} {budget.lastRequest.inputEstimated ? 'estimated' : 'measured'} input + {tokens(budget.lastRequest.outputTokens)} output reserve; {tokens(budget.lastRequest.remainingBefore)} remaining before request.</p>}
      {budget.termination && <p>Termination reason: {budget.termination.code.replaceAll('_', ' ')}</p>}
    </div> : <p>Legacy budgeted estimate: {tokens(run.inputTokens + run.outputTokens)} tokens (not measured usage). {run.request.tokenBudget !== undefined ? `Child-requested total cap: ${tokens(run.request.tokenBudget)}.` : 'Child inherited Settings.'} Effective settings and per-request diagnostics were not recorded by this app version.</p>}
    {run.progress && <p>{run.progress}</p>}
    <StreamDiagnostics items={run.streamDiagnostics} />
    {run.error && <p className="chat-error" role="alert">{run.error}</p>}
    {result && <><p>{result.assessment && <strong>{result.assessment} · </strong>}{result.summary}</p>{result.findings.length > 0 && <ul aria-label="Review findings">{result.findings.map((finding, index) => <li key={index}><strong>{finding.severity}</strong> · {finding.description}{finding.evidence.length > 0 && <p>{finding.evidence.join(' · ')}</p>}</li>)}</ul>}
      {(['blockers', 'evidence', 'filesReviewed', 'checksPerformed', 'limitations', 'nextActions'] as const).map((key) => result[key].length > 0 && <details key={key}><summary>{{ blockers: 'Blockers', evidence: 'Evidence', filesReviewed: 'Files reviewed', checksPerformed: 'Checks performed', limitations: 'Limitations', nextActions: 'Next actions' }[key]}</summary><ul>{result[key].map((entry, index) => <li key={index}>{entry}</li>)}</ul></details>)}
    </>}
    {run.resultDiagnostics && <details><summary>Result diagnostics</summary><p>Termination: {run.resultDiagnostics.terminationReason}</p><p>JSON candidates: {run.resultDiagnostics.candidateCount}</p>{run.resultDiagnostics.missingFields.length > 0 && <p>Missing fields: {run.resultDiagnostics.missingFields.join(' · ')}</p>}{run.resultDiagnostics.validationErrors.length > 0 && <ul aria-label="Result schema validation errors">{run.resultDiagnostics.validationErrors.map((entry, index) => <li key={index}>{entry}</li>)}</ul>}</details>}
    {result && <details><summary>Parsed result</summary><pre>{JSON.stringify(result, null, 2)}</pre></details>}
    {run.rawResponse && <details><summary>Raw child response</summary><pre>{run.rawResponse}</pre></details>}
    {run.reconciliation && <p>Parent review · {run.reviewAccepted ? 'Accepted' : 'Not accepted'}: {run.reconciliation}</p>}
    {sessionId && ['queued', 'running'].includes(run.status) && <button className="chat-action" disabled={pending} onClick={() => void command({ action: 'cancel-subagent', id: sessionId, subagentId: run.id })}>Cancel this sub-agent</button>}
    {!!children.length && <details><summary>Child operations · {children.length}</summary>{children.flatMap((child) => conversationOperations(child)).map((row) => <ActivityRow key={row.id} row={row} detailsPrefix={detailsPrefix} sessionId={sessionId} canRevert={canRevert} />)}</details>}
  </div>
}

function ActivityRow({ row, detailsPrefix, sessionId, canRevert, children = [], standalone = false }: { row: ConversationOperation; detailsPrefix: string; sessionId?: string; canRevert: boolean; children?: Operation[]; standalone?: boolean }) {
  const { activity } = row
  const Icon = operationIcons[row.action] ?? categoryIcons[row.category]
  const viewedImage = row.action === 'image'
  const label = viewedImage ? 'Viewed an image' : row.label
  const target = viewedImage || row.action === 'context' ? undefined : row.target
  const status = activity.status === 'complete' && (row.change?.status === 'proposed' || row.change?.status === 'conflict') ? row.change.status : activity.status
  const [expanded, setExpanded] = useState(false)
  const detailsId = `${detailsPrefix}-operation-${row.id}`
  return <details className={`agent-timeline-operation ${activity.status}${standalone ? ' standalone-compaction' : ''}`} open={expanded}>
    <summary onClick={(event) => { event.preventDefault(); setExpanded((value) => !value) }} aria-controls={detailsId} aria-expanded={expanded} aria-label={`${activity.subagent ? 'Sub-agent' : label}${target ? `: ${target}` : ''}${viewedImage && status === 'complete' ? '' : ` (${status})`}`}>
      <Icon size={15} strokeWidth={1.7} aria-hidden="true" />
      {(row.action !== 'command' || !target) && <span className="agent-timeline-kind">{label}</span>}
      {target && <span className="agent-timeline-label" title={target}>{target}</span>}
      <StatusMark status={status} />
      <ChevronRight className="agent-timeline-chevron" size={13} aria-hidden="true" />
    </summary>
    <div id={detailsId}>{expanded && (activity.subagent ? <SubagentDetails activity={activity} children={children} detailsPrefix={detailsPrefix} sessionId={sessionId} canRevert={canRevert} /> : <OperationDetails row={row} sessionId={sessionId} canRevert={canRevert} />)}</div>
  </details>
}

function PermissionDecisionRow({ decisions, id }: { decisions: NonNullable<AgentExecution['permissionDecisions']>; id: string }) {
  const [expanded, setExpanded] = useState(false)
  const counts = {
    automatic: decisions.filter((entry) => entry.decision === 'automatic').length,
    manual: decisions.filter((entry) => entry.decision === 'manual').length,
    rejected: decisions.filter((entry) => entry.decision === 'rejected').length,
  }
  const countLabel = [
    counts.automatic ? `${counts.automatic} automatically approved` : '',
    counts.manual ? `${counts.manual} manually approved` : '',
    counts.rejected ? `${counts.rejected} rejected` : '',
  ].filter(Boolean).join(' · ')
  const detailsId = `${id}-permission-details`
  return <details className="agent-timeline-operation" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
    <summary onClick={(event) => { event.preventDefault(); setExpanded((value) => !value) }} aria-controls={detailsId} aria-expanded={expanded} aria-label={`Permissions: ${countLabel}`}>
      <ShieldCheck size={15} strokeWidth={1.7} aria-hidden="true" />
      <span className="agent-timeline-kind">Permissions</span><span className="agent-timeline-separator">·</span>
      <span className="agent-timeline-label">{countLabel}</span>
      <ChevronRight className="agent-timeline-chevron" size={13} aria-hidden="true" />
    </summary>
    {expanded && <div id={detailsId} className="agent-timeline-details"><ol>{decisions.map((entry) => <li key={entry.id}>{entry.title} · {entry.decision === 'automatic' ? 'Automatically approved' : entry.decision === 'manual' ? 'Manually approved' : 'Rejected'} · {new Date(entry.at).toLocaleTimeString()}</li>)}</ol></div>}
  </details>
}

function ActivityGroup({ id, progressId, rows, execution, permissionDecisions, sessionId, workspaceRoot, includeDiagnostics, activeHeader }: {
  id: string
  progressId?: string
  rows: ConversationOperation[]
  execution: AgentExecution
  permissionDecisions?: AgentExecution['permissionDecisions']
  sessionId?: string
  workspaceRoot?: string
  includeDiagnostics: boolean
  activeHeader?: ReturnType<typeof activeActivityHeader>
}) {
  const { controls, messageId } = useContext(ActivityControlsContext)
  const onlineCommand = useChat(state => state.command)
  const onlinePending = useChat(state => state.pending)
  const command = controls?.command ?? onlineCommand
  const pending = controls?.pending ?? onlinePending
  const [expanded, setExpanded] = useState(false)
  const [visibleCount, setVisibleCount] = useState(100)
  const activeEnd = expanded && activeHeader ? rows.findLastIndex(row => row.activity.id === activeHeader.activityId) + 1 : 0
  const shownCount = Math.max(visibleCount, activeEnd)
  useEffect(() => { if (activeEnd > visibleCount) setVisibleCount(activeEnd) }, [activeEnd, visibleCount])
  const topLevel = [...new Map(rows.map((row) => [row.activity.id, row.activity])).values()]
  const childrenByParent = new Map<string, Operation[]>()
  for (const activity of new Map(execution.activities.map((item) => [item.id, item])).values()) {
    if (!activity.parentActivityId || !isVisibleActivity(activity)) continue
    const children = childrenByParent.get(activity.parentActivityId) ?? []
    children.push(activity)
    childrenByParent.set(activity.parentActivityId, children)
  }
  const children = topLevel.flatMap((activity) => childrenByParent.get(activity.id) ?? [])
  const childCount = topLevel.filter((activity) => activity.subagent).length
  const failed = [...topLevel, ...children].filter((activity) => activity.status === 'error').length
  const attempted = topLevel.length + children.length
  const canRevert = execution.status !== 'working'
  const Icon = activeHeader ? operationIcons[activeHeader.action] ?? categoryIcons[activeHeader.category]
    : rows[0] ? categoryIcons[rows[0].category] : ShieldCheck
  const imageGroup = rows.length > 0 && rows.every(row => row.action === 'image')
  const summary = activeHeader?.label ?? activityGroupTitle(rows, workspaceRoot)
  const detailsId = `${id}-operations`
  const groupId = `agent-inline-group-${id}`
  const pendingSubagents = topLevel.some((activity) => activity.subagent && ['queued', 'running'].includes(activity.subagent.status))
  return <details id={groupId} className="agent-inline-activity-group" data-progress-id={progressId} open={expanded}>
    <summary onClick={(event) => { event.preventDefault(); setExpanded((value) => !value) }} aria-controls={detailsId} aria-expanded={expanded}>
      <Icon size={15} strokeWidth={1.7} aria-hidden="true" />
      <span className={`agent-inline-activity-summary${activeHeader ? ' agent-inline-activity-summary-active agent-status-shimmer' : ''}`} title={summary} aria-live="polite">{summary}</span>
      <span className="agent-inline-operation-count chat-sr-only">{attempted} {attempted === 1 ? 'operation' : 'operations'}{childCount ? ` · ${childCount} ${childCount === 1 ? 'sub-agent' : 'sub-agents'}` : ''}{failed ? ` · ${failed} failed` : ''}</span>
      <ChevronRight className="agent-timeline-chevron" size={13} aria-hidden="true" />
    </summary>
    {expanded && sessionId && pendingSubagents && <button className="chat-action" disabled={pending} onClick={() => void command({ action: 'cancel-subagent', id: sessionId })}>Cancel sub-agents</button>}
    {expanded && <ol id={detailsId} className="agent-inline-activity-operations" aria-label="Operations in chronological order">
      {rows.slice(0, shownCount).map(row => <li key={row.id}>
        {imageGroup ? <><StatusMark status={row.activity.status} />
          <ActivityImagePreview activity={row.activity} sessionId={sessionId} messageId={messageId} context={controls?.context} /></>
          : <ActivityRow row={row} children={childrenByParent.get(row.activity.id)} detailsPrefix={id} sessionId={sessionId} canRevert={canRevert} />}
      </li>)}
      {permissionDecisions?.length ? <li><PermissionDecisionRow decisions={permissionDecisions} id={id} /></li> : null}
      {rows.length > shownCount && <li><button className="chat-action" onClick={() => setVisibleCount(shownCount + 100)}>Show more operations ({rows.length - shownCount} remaining)</button></li>}
      {includeDiagnostics && <li><ExecutionDiagnostics execution={execution} /></li>}
    </ol>}
  </details>
}

/** Ordered, provider-neutral presentation over the unchanged persisted event stream. */
function EarlierActivity({ sessionId, executionId, before, execution, workspaceRoot, controls }: {
  sessionId: string; executionId: string; before: string; execution: AgentExecution; workspaceRoot?: string; controls?: ActivityControls
}) {
  const [page, setPage] = useState<ActivityPage>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [opened, setOpened] = useState(false)
  const read = async (cursor: string) => {
    setLoading(true)
    setError(false)
    try {
      const load = controls ? desktop.athenaChatActivityHistory : desktop.chatActivityHistory
      setPage(await load({ session:sessionId, turn:executionId, before:cursor }))
    } catch { setError(true) }
    finally { setLoading(false) }
  }
  return <details className="agent-inline-activity-group" onToggle={event => {
    const expanded = event.currentTarget.open
    setOpened(expanded)
    if (expanded && !page && !loading) void read(before)
  }}>
    <summary>Earlier activity</summary>
    {opened && <div>
      {loading && <p role="status">Loading activity...</p>}
      {error && <button className="chat-action" type="button" onClick={() => void read(before)}>Retry loading activity</button>}
      {page?.before && <button className="chat-action" type="button" disabled={loading} onClick={() => void read(page.before!)}>Older activity</button>}
      {page && <button className="chat-action" type="button" disabled={loading} onClick={() => void read(before)}>Latest earlier activity</button>}
      {page && !page.timeline.length && <p>No earlier activity.</p>}
      {page && <AgentTimeline
        execution={{ startedAt: execution.startedAt, updatedAt: execution.updatedAt, finishedAt: execution.finishedAt,
          status: execution.status, activities: page.activities, timeline: page.timeline }}
        executionId={executionId + '-history'} sessionId={sessionId} workspaceRoot={workspaceRoot} controls={controls}/>}
    </div>}
  </details>
}

export function AgentTimeline({ execution, message, executionId, sessionId, fallbackText, canAnswerChoice, workspaceRoot, controls, mediaMessages, restoreInput }: {
  execution: AgentExecution; message?: ChatMessage; executionId?: string; sessionId?: string; fallbackText?: string
  canAnswerChoice?: boolean; restoreInput?(inputId: string): Promise<void>; workspaceRoot?: string; controls?: ActivityControls; mediaMessages?: ChatMessage[]
}) {
  const changesByPath = new Map<string, { path: string; changes: ChangePreview[] }>()
  for (const activity of execution.activities) for (const change of activity.changes ?? []) {
    if (activity.status === 'running') continue
    const key = normalizeActivityFileIdentity(change.path, workspaceRoot) ?? change.path
    const existing = changesByPath.get(key)
    if (existing) {
      const index = existing.changes.findIndex((entry) => entry.id === change.id)
      if (index >= 0) existing.changes[index] = change
      else existing.changes.push(change)
    } else changesByPath.set(key, { path: change.path, changes: [change] })
  }
  for (const [key, entry] of changesByPath) {
    const active = entry.changes.filter((change) => change.status === 'applied')
    if (active.length) changesByPath.set(key, { ...entry, changes: active })
    else changesByPath.delete(key)
  }
  const changed = [...changesByPath.values()].flatMap((entry) => entry.changes)
  const changedFileCount = changesByPath.size
  const counts = changeCounts(changed)
  const uncapturedFileOperations = execution.status !== 'working'
    ? execution.activities.filter((activity) => activity.status === 'complete'
      && /^(?:create_file|write_file|edit_file|apply_patch|delete_file|rename_file|move_file)$/.test(activity.tool)
      && !activity.changes?.some((change) => change.status === 'applied')).length
    : 0
  const verifiedPaths = new Set(changesByPath.keys())
  const reportedFiles = uncapturedFileOperations
    ? reportedFileChanges(execution.activities, workspaceRoot).filter((file) => {
      const identity = normalizeActivityFileIdentity(file.path, workspaceRoot)
      return !identity || !verifiedPaths.has(identity)
    })
    : []
  const historyBoundary = execution.activityHistory && execution.timeline?.find(event => event.id === execution.activityHistory?.before)
  const visibleExecution = historyBoundary ? {
    ...execution,
    timeline: execution.timeline?.filter(event => event.createdAt >= historyBoundary.createdAt || event.kind !== 'text'),
  } : execution
  const blocks = conversationActivityBlocks(visibleExecution, executionId, workspaceRoot, message?.artifacts, mediaMessages)
  const mediaJobs = new Map(mediaMessages?.map(job => [job.id, job]))
  const timelineHasText = blocks.some((block) => block.kind === 'text' && block.text.trim())
  const fallback = fallbackText
  if (fallback?.trim() && !timelineHasText && !execution.activityHistory) {
    const unplaced = blocks.findIndex((block) => block.kind === 'artifacts' || block.kind === 'activity-group' && block.legacy)
    blocks.splice(unplaced < 0 ? blocks.length : unplaced, 0, { kind: 'text', id: `fallback-${activitySectionId(execution, executionId)}`, text: fallback })
  }
  const lastActivityIndex = blocks.findLastIndex((block) => block.kind === 'activity-group')
  const hasMediaJob = !!sessionId && !!message?.mediaJob
  const lastBlock = blocks.at(-1)
  const waitingForApproval = !!execution.approval || execution.streamPhase === 'waiting-approval'
  const hasQuestionStatus = !!sessionId && blocks.some(block => block.kind === 'interaction' &&
    (block.event.question?.status === 'pending' || block.event.question?.status === 'submitted'))
  const diagnostics = hasExecutionDiagnostics(execution)
  const finalTextIndex = lastActivityIndex >= 0 ? blocks.findIndex((block, index) => index > lastActivityIndex && block.kind === 'text') : -1
  const combinedChangesIndex = changed.length || uncapturedFileOperations ? finalTextIndex >= 0 ? finalTextIndex : blocks.length : -1
  const renderCombinedChanges = () => changed.length || reportedFiles.length
    ? <FinalChangeSummary key="final-combined-changes" changesByPath={changesByPath} changedFileCount={changedFileCount} reportedFiles={reportedFiles} counts={counts} sessionId={sessionId} canRevert={execution.status !== 'working'} />
    : <details key="final-combined-changes" className="agent-timeline-change-summary"><summary><span>Final combined changes · diffs unavailable</span><ChevronRight size={13} aria-hidden="true" /></summary><div><div className="agent-timeline-change-row"><span>{uncapturedFileOperations} completed file {uncapturedFileOperations === 1 ? 'operation has' : 'operations have'} no identifiable file path or captured diff.</span></div></div></details>
  const sendCommand = controls ? desktop.athenaChatSession : desktop.chatSession
  const choiceIdentity = sessionId && executionId ? { conversationId: sessionId, messageId: executionId } : undefined
  const choices = blocks.flatMap((block, index) => {
    if (block.kind !== 'text' || !choiceIdentity) return []
    const parsed = parseChoiceInteraction(block.text, choiceIdentity)
    if (!parsed) return []
    const native = blocks.some(candidate => candidate.kind === 'interaction' && candidate.event.question?.request.questions.some(question =>
      question.question.trim() === parsed.interaction.question || question.options?.length === parsed.interaction.options.length &&
      question.options.every((option, index) => option.label === parsed.interaction.options[index])))
    return [{ index, block, parsed, native }]
  })
  const latestChoice = choices.findLast(choice => !choice.native)
  const active = !!message && isStreaming(message)
  // A blank line or a later timeline block closes a streamed list.
  const unfinishedChoices = active && !!latestChoice && !latestChoice.parsed.optionsTerminated &&
    !blocks.slice(latestChoice.index + 1).some(block => block.kind === 'text' || block.kind === 'activity-group' || block.kind === 'artifacts')
  const stored = message?.interaction?.messageId === executionId && message?.interaction?.conversationId === sessionId ? message?.interaction : undefined
  const receipts = new Map<number, TimelineEvent>()
  const manualAnswers = new Map<string, string>()
  for (const [i, choice] of choices.entries()) {
    if (choice.native) continue
    let allowManual = true
    for (let j = choice.index + 1; j < (choices[i + 1]?.index ?? blocks.length); j++) {
      const block = blocks[j]
      if (block.kind === 'text' || (block.kind === 'interaction' && block.event.question)) allowManual = false
      if (block.kind !== 'interaction' || block.event.kind !== 'user-input') continue
      const event = block.event
      if (event.choicePrompt) {
        const parsed = parseChoiceInteraction(event.choicePrompt, choiceIdentity!)
        if (parsed && sameChoice(parsed.interaction, choice.parsed.interaction)) receipts.set(choice.index, event)
      } else if (allowManual && (event.delivery === 'accepted' || event.delivery === 'continued') && !event.attachments?.length) {
        const answer = matchingChoiceOption(choice.parsed.interaction, event.text)
        if (answer) {
          receipts.set(choice.index, event)
          manualAnswers.set(block.id, answer)
        }
      }
      allowManual = false
    }
  }
  const receiptFor = (choice: NonNullable<typeof latestChoice>) => receipts.get(choice.index)
  const latestDelivery = latestChoice && receiptFor(latestChoice)?.delivery
  const canContinue = active && !hasQuestionStatus && !waitingForApproval && !!message && showActivityShimmer(message)
  const waitingForChoice = canContinue && (!!latestChoice || !!stored && stored.status !== 'answered') &&
    latestDelivery !== 'accepted' && latestDelivery !== 'continued'
  // A streaming group stays active between tool results until a visible response follows it.
  const activeHeader = lastBlock?.kind === 'activity-group' && !lastBlock.legacy && !hasQuestionStatus && !waitingForChoice && !hasMediaJob &&
    message && showActivityShimmer(message) ? activeActivityHeader(lastBlock.rows) : undefined
  function renderText(text: string, index: number) {
    const choice = choices.find(entry => entry.index === index)
    if (!choice) return <ProgressMessage content={text}/>
    const { parsed, native } = choice
    const receipt = receiptFor(choice)
    const savedInteraction = stored && sameChoice(stored, parsed.interaction) ? stored : parsed.interaction
    const acknowledged = receipt?.delivery === 'continued' || receipt?.delivery === 'accepted'
    const enabled = choice === latestChoice && (active ? canContinue : canAnswerChoice)
    const settling = choice === latestChoice && unfinishedChoices
    return <>{parsed.bodyContent && <ProgressMessage content={parsed.bodyContent}/>}
      {!native && <ChatChoices interaction={acknowledged ? {...savedInteraction,status:'answered',answer:receipt.text} : savedInteraction}
        disabled={!enabled} settling={settling} delivery={receipt?.delivery} activeTurn
        onAnswer={async answer => (await sendCommand({action:'turn-input',id:sessionId!,executionId:executionId!,inputId:crypto.randomUUID(),text:answer,choicePrompt:text})).ok}/>}
      {parsed.followingContent && <ProgressMessage content={parsed.followingContent}/>}</>
  }
  function renderMediaJob(mediaMessageId: string) {
    const job = mediaJobs.get(mediaMessageId)
    return job && sessionId && <div id={job.artifacts?.length ? undefined : `chat-message-${job.id}`}>
      <ProgressMessage content={job.content} />
      <MediaJobControls sessionId={sessionId} message={job} context={controls?.context} />
    </div>
  }
  return <ActivityControlsContext.Provider value={{ controls, messageId: message?.id ?? executionId }}><div id={activitySectionId(execution, executionId)} className="agent-timeline" aria-label="Live agent progress">
    {execution.activityHistory && sessionId && executionId && <EarlierActivity key={executionId}
      sessionId={sessionId} executionId={executionId} before={execution.activityHistory.before}
      execution={execution} workspaceRoot={workspaceRoot} controls={controls}/>}
    {diagnostics && lastActivityIndex < 0 && <ExecutionDiagnostics execution={execution} />}
    {lastActivityIndex < 0 && !!execution.permissionDecisions?.length &&
      <PermissionDecisionRow decisions={execution.permissionDecisions} id={activitySectionId(execution, executionId)} />}
    {blocks.map((block, index) => <Fragment key={block.id}>
    {index === combinedChangesIndex && renderCombinedChanges()}
    {block.kind === 'text' && block.text.trim() && renderText(block.text, index)}
    {block.kind === 'artifacts' && block.artifacts.length > 0 && sessionId && <ArtifactCards
      containerId={block.mediaMessageId ? `chat-message-${block.mediaMessageId}` : undefined}
      sessionId={sessionId} artifacts={block.artifacts}
      job={block.mediaMessageId ? mediaJobs.get(block.mediaMessageId)?.mediaJob : message?.mediaJob} context={controls?.context} />}
    {block.kind === 'media-job' && renderMediaJob(block.mediaMessageId)}
    {block.kind === 'interaction' && block.event.question && sessionId && <CodexQuestions eventId={block.id} record={block.event.question} sessionId={sessionId} active={message?.status === 'streaming'} submit={sendCommand}/>}
    {block.kind === 'interaction' && block.event.kind === 'user-input' && <UserMessageReceipt id={block.id} text={manualAnswers.get(block.id) ?? block.event.text ?? ''}
      attachments={block.event.attachments} sessionId={sessionId} context={controls?.context}
      restore={block.event.delivery === 'unsent' && restoreInput ? () => restoreInput(block.id) : undefined}
      note={({
      sending:'Sending your instruction',accepted:undefined,queued:'Queued for the next turn',continued:'Sent in the next turn',unsent:'Follow-up not sent',restored:'Restored to composer',unconfirmed:'Delivery unconfirmed',
    })[block.event.delivery ?? 'accepted']} />}
    {block.kind === 'note' && <p className="agent-timeline-note">{block.text}</p>}
    {block.kind === 'compaction' && <ActivityRow row={block.row} standalone detailsPrefix={executionId ?? String(execution.startedAt)} sessionId={sessionId} canRevert={false} />}
    {block.kind === 'activity-group' && <ActivityGroup id={`${executionId ?? execution.startedAt}-${block.id}`} progressId={block.progressId} rows={block.rows} execution={execution} permissionDecisions={index === lastActivityIndex ? execution.permissionDecisions : undefined} sessionId={sessionId} workspaceRoot={workspaceRoot} includeDiagnostics={diagnostics && index === lastActivityIndex} activeHeader={index === lastActivityIndex ? activeHeader : undefined} />}
  </Fragment>)}
    {stored && !choices.length && !hasQuestionStatus && sessionId && executionId &&
      <ChatChoices interaction={stored} disabled={!(active ? canContinue : canAnswerChoice)} activeTurn
        onAnswer={async answer => (await sendCommand({action:'turn-input',id:sessionId,executionId,inputId:crypto.randomUUID(),text:answer,choicePrompt:stored.question})).ok}/>}
    {combinedChangesIndex === blocks.length && renderCombinedChanges()}
    {hasMediaJob && <MediaJobControls sessionId={sessionId} message={message} context={controls?.context} />}
    {!activeHeader && message && (!hasQuestionStatus || waitingForApproval) && !waitingForChoice &&
    <AgentLiveStatus message={message} />}</div></ActivityControlsContext.Provider>
}

function ChangeReview({ change, sessionId, canRevert }: { change: ChangePreview; sessionId?: string; canRevert: boolean }) {
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const context = useContext(ActivityControlsContext).controls?.context ?? desktop.chatContext
  const counts = changeCounts([change])
  const revert = async () => {
    if (!sessionId) return
    setBusy(true); setError('')
    try { const result = await context({ action: 'revert-change', sessionId, id: change.id, confirmed: true }); if (!result.ok) setError(result.message ?? 'Could not revert this change.'); else setConfirm(false) }
    catch { setError('Could not reach Athena.') } finally { setBusy(false) }
  }
  return <details className="agent-change" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}><summary onClick={(event) => { event.preventDefault(); setExpanded((value) => !value) }}><code>{change.path}</code>{change.reviewChunk ? ` · Review chunk ${change.reviewChunk.index}/${change.reviewChunk.total} · ${change.reviewChunk.status}` : ''} · <span className="agent-change-add">+{counts.added}</span> <span className="agent-change-remove">−{counts.removed}</span> · {change.status}</summary>
    {expanded && <><div className="agent-change-diff"><MessageMarkdown content={`\`\`\`diff\n${change.diff}\n\`\`\``} /></div>
      {canRevert && change.revertible !== false && (change.status === 'applied' || change.status === 'proposed' || change.status === 'conflict') && (confirm ? <div className="agent-actions"><span>Restore the previous version if this change was applied? Newer edits will not be overwritten.</span><button disabled={busy} onClick={() => void revert()}>Revert change</button><button disabled={busy} onClick={() => setConfirm(false)}>Cancel</button></div> : <button className="chat-action" onClick={() => setConfirm(true)}>{change.status === 'applied' ? 'Revert this file' : 'Recover interrupted change'}</button>)}
      {error && <p className="chat-error" role="alert">{error}</p>}</>}
  </details>
}

const ProgressMessage = memo(function ProgressMessage({ content }: { content: string }) {
  return <div className="chat-message-content"><MessageMarkdown content={content} /></div>
})

function FinalChangeSummary({ changesByPath, changedFileCount, reportedFiles, counts, sessionId, canRevert }: { changesByPath: Map<string, { path: string; changes: ChangePreview[] }>; changedFileCount: number; reportedFiles: Array<{ path: string; operation: string }>; counts: { added: number; removed: number }; sessionId?: string; canRevert: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const totalFiles = changedFileCount + reportedFiles.length
  return <details className="agent-timeline-change-summary" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}><summary onClick={(event) => { event.preventDefault(); setExpanded((value) => !value) }} title="Line totals count only captured, verified diffs."><span>Final combined changes · {totalFiles} {totalFiles === 1 ? 'file' : 'files'}</span>{changedFileCount > 0 && <><span className="agent-change-add">+{counts.added}</span><span className="agent-change-remove">−{counts.removed}</span></>}<ChevronRight size={13} aria-hidden="true" /></summary>{expanded && <div>{[...changesByPath].map(([key, entry]) => <div key={key} className="agent-timeline-change-row"><span>{changeKind(entry.changes[0])} <code>{entry.path}</code>{entry.changes.length > 1 ? ` · ${entry.changes.length} edits` : ''}</span>{entry.changes.map((change) => <ChangeReview key={change.id} change={change} sessionId={sessionId} canRevert={canRevert} />)}</div>)}{reportedFiles.map(file => <div key={`reported-${file.path}`} className="agent-timeline-change-row"><span>{file.operation} <code>{file.path}</code> · reported complete · diff unavailable</span></div>)}{reportedFiles.length > 0 && <div className="agent-timeline-change-row"><span>Exact diffs weren’t captured for the reported entries. Line totals above include captured diffs only.</span></div>}</div>}</details>
}

function hasExecutionDiagnostics(execution: AgentExecution): boolean {
  return Boolean(execution.taskCheckpoint?.control?.operations.length
    || execution.routing && (execution.routing.provider === 'third-party' || execution.activities.length > 0 || execution.status === 'error'))
}

function ExecutionDiagnostics({ execution }: { execution: AgentExecution }) {
  return <details className="agent-timeline-operation agent-stream-diagnostics">
    <summary><Info size={15} strokeWidth={1.7} aria-hidden="true" /><span>Execution diagnostics</span><ChevronRight className="agent-timeline-chevron" size={13} aria-hidden="true" /></summary>
    <div className="agent-timeline-details">
      {execution.routing ? <>
        <p>{execution.routing.provider === 'third-party' ? 'Third-Party Inference' : execution.routing.provider} · {execution.routing.engine === 'codex-app-server' ? 'Codex App Server' : execution.routing.engine === 'antigravity-acp' ? 'Antigravity ACP' : execution.routing.engine === 'cursor-acp' ? 'Cursor ACP' : 'Athena Sandbox'} · {execution.routing.effort} effort · {agentModes[execution.routing.access]}</p>
        {execution.routing.provider === 'third-party' && <p>{execution.routing.inferenceConfiguration?.name && <>Configuration {execution.routing.inferenceConfiguration.name} · </>}Tool calling {execution.routing.inferenceConfiguration?.toolCalling ?? 'unverified'}</p>}
        <p>Requested {execution.routing.requestedModel ?? 'provider default'}{execution.modelId && ` · Actual ${execution.modelId}`}{execution.taskCheckpoint?.responseModel && ` · Provider reported ${execution.taskCheckpoint.responseModel}`}</p>
        {execution.routing.engine === 'cursor-acp' && <p>Cursor CLI {execution.routing.cliVersion} · {execution.routing.effectiveModel ?? 'Model unconfirmed'} · {execution.routing.nativeMode ?? 'Mode unconfirmed'}{execution.routing.nativeEffort && <> · {execution.routing.nativeEffort} effort</>}{execution.routing.nativeSessionId && <> · {execution.routing.sessionOperation === 'load' ? 'Loaded' : 'Session'} <code>{execution.routing.nativeSessionId}</code></>}</p>}
        <p>Conversation <code>{execution.routing.conversationId}</code>{execution.routing.accountId && <> · Account <code>{execution.routing.accountId}</code></>}</p>
        {execution.routing.computerRoute && <p>Desktop controls · {execution.routing.computerRoute}<br />Thread <code>{execution.routing.nativeSessionId}</code>{execution.routing.nativeTurnId && <> · Turn <code>{execution.routing.nativeTurnId}</code></>}</p>}
        {execution.routing.workingDirectory && <p>Working directory <code>{execution.routing.workingDirectory}</code></p>}
        <p>{execution.routing.toolPath === 'codex-native' ? 'Codex native tools' : execution.routing.toolPath === 'cursor-native' ? 'Cursor native tools' : execution.routing.toolPath === 'antigravity-native' ? 'Antigravity native tools' : 'Athena-authorized tools'} · Provider fallback {execution.routing.fallback}</p>
      </> : execution.taskCheckpoint && <p>{execution.providerId} · Requested {execution.taskCheckpoint.requestedModel ?? execution.modelId ?? execution.taskCheckpoint.model}{execution.taskCheckpoint.requestedModel && execution.modelId && execution.taskCheckpoint.requestedModel !== execution.modelId && ` · Resolved ${execution.modelId}`} · {execution.taskCheckpoint.effort ?? 'auto'} effort{execution.taskCheckpoint.responseModel && ` · Provider reported ${execution.taskCheckpoint.responseModel}`}</p>}
      {execution.taskCheckpoint?.control?.operations.length ? <>
        <p>Run <code>{execution.taskCheckpoint.taskId}</code></p>
        <ol>{execution.taskCheckpoint.control.operations.filter(op => !op.runId || op.runId === execution.taskCheckpoint?.taskId).map((op, i) =>
          <li key={op.id ?? i} title={op.id}><code>{op.tool}</code>{op.risk && ` · ${op.risk}`} · {op.outcome ?? (op.status === 'started' && execution.finishedAt ? 'unconfirmed' : op.status)}{typeof op.exitCode === 'number' && ` · exit ${op.exitCode}`} · {new Date(op.at).toLocaleTimeString()}{op.finishedAt !== undefined && ` · ${((op.finishedAt - op.at) / 1000).toFixed(1)}s`}</li>)}</ol>
      </> : null}
    </div>
  </details>
}

export function AgentActivity({ execution, executionId, error }: { execution: AgentExecution; executionId?: string; error?: string }) {
  const setPage = useAthena((state) => state.setPage)
  const working = execution.status === 'working' && !execution.finishedAt
  const hasActivity = execution.permissionDecisions?.length || execution.activities.some((activity) => !activity.parentActivityId && isVisibleActivity(activity))
  const recoveringCheckpoint = working && !hasActivity && execution.streamPhase === 'recovering' && execution.routing?.engine !== 'codex-app-server'
  const recovery = !working || !hasActivity ? execution.recovery : undefined
  const budgetNotice = execution.budgetNotice && !error?.startsWith(execution.budgetNotice) ? execution.budgetNotice : undefined
  const blocked = execution.taskCheckpoint?.control?.status === 'blocked'
  if (execution.status !== 'waiting-auth' && !budgetNotice && !recovery && !recoveringCheckpoint && !blocked && !execution.streamDiagnostics?.length) return null
  const reviewChanges = () => {
    const timeline = document.getElementById(activitySectionId(execution, executionId))
    const target = timeline?.querySelector('.agent-timeline-change-summary, .agent-inline-activity-group')
    const details = target instanceof HTMLDetailsElement ? target : null
    const summary = details?.querySelector(':scope > summary')
    if (details && !details.open && summary instanceof HTMLElement) summary.click()
    scrollWithinTranscript(target ?? null)
    summary instanceof HTMLElement && summary.focus({ preventScroll: true })
  }
  return <section className="agent-execution" aria-label="Agent activity">
    {execution.status === 'waiting-auth' && <div className="agent-auth-recovery" role="alert"><strong>Execution paused — ChatGPT connection expired</strong><p>Completed changes are preserved. Reconnect the same account in Settings → AI, review Activity, then use Continue unfinished task.</p><button className="chat-action" onClick={() => setPage('ai')}>Reconnect account</button>{!!execution.activities.length && <button className="chat-action" onClick={reviewChanges}>Review completed work</button>}</div>}
    {budgetNotice && <p className="chat-context-notice" role="status">{budgetNotice}</p>}
    {recovery && <p className="chat-context-notice" role="status">{working && recovery.continuing ? 'Continuing task…' : `${recovery.attempts} automatic ${recovery.reason === 'stream_interrupted' ? 'connection recovery' : 'output continuation'}${recovery.attempts === 1 ? '' : 's'}`}{working && recovery.continuing ? ` · attempt ${recovery.attempts}` : ''}</p>}
    {recoveringCheckpoint && <p className="chat-context-notice" role="status">Reconnecting to ChatGPT from the last checkpoint…</p>}
    {blocked && <p className="chat-context-notice" role="status">Execution ended with unresolved operations. Review their outcomes before continuing.</p>}
    <StreamDiagnostics items={execution.streamDiagnostics} />
  </section>
}

/** Kept separate from operation details so the duration can sit above response text. */
export function AgentDuration({ execution }: { execution: AgentExecution }) {
  const [now, setNow] = useState(Date.now())
  const working = execution.status === 'working' && !execution.finishedAt
  useEffect(() => {
    if (!working) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [working, execution.startedAt])
  const questions = execution.timeline?.filter(event => event.question && event.question.request.isBlocking !== false) ?? []
  const end = execution.finishedAt ?? now
  let accountedUntil = execution.startedAt, waiting = 0
  for (const event of questions) {
    const until = event.question!.resolvedAt ?? end
    waiting += Math.max(0, until - Math.max(accountedUntil,event.createdAt))
    accountedUntil = Math.max(accountedUntil, until)
  }
  if (working && questions.some(event => !event.question?.resolvedAt)) return null
  return <p className="agent-duration" role="timer">{elapsedLabel(execution.startedAt, end - waiting, working)}</p>
}
