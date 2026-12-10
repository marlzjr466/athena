import { attachmentSchema, MAX_ATTACHMENTS } from './attachments'
import { questionRecordSchema } from './codex'
import { executionProviderSchema } from './unifiedAccounts'
import { rememberedScopeSchema } from './permissions'
import { z } from 'zod'
import { contextUsageSchema, promptBudgetSchema } from './context'
import { recoveryStateSchema, taskCheckpointSchema } from './generation'
import { subagentRunSchema, subagentRequirementSchema } from './subagents'
import { streamDiagnosticSchema, streamPhaseSchema } from './streamDiagnostics'

export const agentModeSchema = z.enum(['read-only', 'ask', 'workspace-auto', 'advanced', 'full-access'])
export type AgentMode = z.infer<typeof agentModeSchema>
export const agentModes: Record<AgentMode, string> = { 'read-only': 'Read Only', ask: 'Ask Before Changes', 'workspace-auto': 'Workspace Auto Edit', advanced: 'Advanced Agent', 'full-access': 'Full Access' }
export const reviewChunkSchema = z.object({ fileHash: z.string().regex(/^[a-f0-9]{64}$/), chunkHash: z.string().regex(/^[a-f0-9]{64}$/), index: z.number().int().positive(), total: z.number().int().positive(), status: z.enum(['complete', 'incomplete']) }).strict()
export const changePreviewSchema = z.object({
  id: z.string(), path: z.string(), diff: z.string().max(60_000), status: z.enum(['proposed', 'applied', 'reverted', 'conflict']),
  operation: z.enum(['create', 'edit', 'patch', 'delete', 'rename', 'move', 'terminal']).optional(),
  previousPath: z.string().max(2000).optional(),
  operationId: z.string().max(500).optional(), beforeHash: z.string().regex(/^[a-f0-9]{64}$/).optional(), afterHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  conversationId: z.string().max(180).optional(), executionId: z.string().max(180).optional(), providerId: z.string().max(80).optional(),
  fileIdentity: z.string().max(512).optional(), completedAt: z.number().optional(), verified: z.boolean().optional(), revertible: z.boolean().optional(),
  reviewChunk: reviewChunkSchema.optional(),
})
export type ChangePreview = z.infer<typeof changePreviewSchema>
const commandActionSchema = z.enum(['read', 'listFiles', 'search', 'unknown'])
export type CommandActionKind = z.infer<typeof commandActionSchema>
const commandPartSchema = z.object({ kind: commandActionSchema, path: z.string().max(2000).optional(), query: z.string().max(500).optional() })
export const activitySchema = z.object({
  nativeCompactionId: z.string().max(500).optional(),
  id: z.string(), tool: z.string(), label: z.string().nullish().transform(label => label ?? ''), startedAt: z.number(), finishedAt: z.number().optional(), status: z.enum(['running', 'complete', 'error', 'cancelled']),
  summary: z.string().max(8000).optional(), fullOutput: z.string().max(70000).optional(), changes: z.array(changePreviewSchema).optional(),
  commandActions: z.array(commandActionSchema).max(4).optional(), commandParts: z.array(commandPartSchema).max(64).optional(),
  targetPaths: z.array(z.string().max(2000)).max(24).optional(), rawCommand: z.string().max(16_000).optional(),
  artifactId: z.string().optional(), hasImagePreview: z.boolean().optional(),
  exitCode: z.number().int().nullable().optional(), durationMs: z.number().nonnegative().optional(),
  parentActivityId: z.string().optional(), subagent: subagentRunSchema.optional(),
})
export type AgentActivity = z.infer<typeof activitySchema>
export const timelineEventSchema = z.object({ id: z.string(), kind: z.enum(['started', 'text', 'activity', 'artifact', 'media-job', 'status', 'question', 'user-input']), question: questionRecordSchema.optional(), delivery: z.enum(['sending', 'accepted', 'queued', 'continued', 'unsent', 'unconfirmed', 'restored']).optional(), attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).optional(), choicePrompt: z.string().optional(), createdAt: z.number(), text: z.string().max(48_000).optional(), activityId: z.string().optional(), artifactId: z.string().optional(), mediaMessageId: z.string().uuid().optional(), textItemId: z.string().optional() })
export type TimelineEvent = z.infer<typeof timelineEventSchema>

/** Older timelines can contain several fragments of one native assistant item,
 * including its trailing separator after a tool event. Keep its first visible anchor. */
export function coalesceTimelineText(events: TimelineEvent[]): TimelineEvent[] {
  const items = new Map<string, { anchor: TimelineEvent; text: string }>()
  for (const event of events) {
    if (event.kind !== 'text' || !event.textItemId) continue
    const item = items.get(event.textItemId)
    if (!item) items.set(event.textItemId, { anchor: event, text: event.text ?? '' })
    else {
      if (!item.text.trim() && event.text?.trim()) item.anchor = event
      item.text += event.text ?? ''
    }
  }
  return events.flatMap(event => {
    const item = event.kind === 'text' && event.textItemId ? items.get(event.textItemId) : undefined
    if (!item) return [event]
    return event === item.anchor ? [{ ...event, text: item.text }] : []
  })
}
export const approvalSchema = z.object({ id: z.string(), title: z.string(), description: z.string(), changes: z.array(changePreviewSchema).optional(), rememberScope: rememberedScopeSchema.optional(), nativeRememberLabel: z.string().max(300).optional(), fullAccessEligible: z.boolean().optional() })
export type AgentApproval = z.infer<typeof approvalSchema>
export const providerUsageSchema = z.object({ inputTokens: z.number().nonnegative(), cachedInputTokens: z.number().nonnegative().optional(), cacheCreationInputTokens: z.number().nonnegative().optional(), outputTokens: z.number().nonnegative(), reasoningTokens: z.number().nonnegative().optional(), requestCount: z.number().int().nonnegative(), incompleteRequests: z.number().int().nonnegative().optional(), estimated: z.boolean(), updatedAt: z.number() })
export type ProviderUsage = z.infer<typeof providerUsageSchema>
const budgetPhaseSchema = z.object({ iterations: z.number().int().nonnegative(), toolCalls: z.number().int().nonnegative(), durationMs: z.number().nonnegative() })
export const agentBudgetSummarySchema = z.object({ iterations: z.number().int().nonnegative(), toolCalls: z.number().int().nonnegative(), phases: z.object({ exploration: budgetPhaseSchema, implementation: budgetPhaseSchema, verification: budgetPhaseSchema, other: budgetPhaseSchema }), repeatedReads: z.number().int().nonnegative(), repeatedSearches: z.number().int().nonnegative(), successfulModifications: z.number().int().nonnegative(), failedOperations: z.number().int().nonnegative(), compactionAttempts: z.number().int().nonnegative(), durationMs: z.number().nonnegative() })
/** ChatGPT accounts are UUIDs. Copilot and Codex store a prefixed account key. Either form must load, or one saved turn hides the whole history. */
export const executionAccountIdSchema = z.string().max(180).regex(/^[A-Za-z0-9][A-Za-z0-9:._@-]{0,179}$/)
export const permissionDecisionSchema = z.object({ id: z.string().uuid(), title: z.string().max(300), decision: z.enum(['automatic', 'manual', 'rejected']), at: z.number(), workspaceId: z.string().uuid().optional() })
const executionRoutingSchema = z.object({
  conversationId: z.string().uuid(), provider: executionProviderSchema,
  accountId: z.string().max(200).optional(), requestedModel: z.string().max(300).nullable(),
  engine: z.enum(['codex-app-server', 'antigravity-acp', 'cursor-acp', 'athena-sandbox']),
  effort: z.enum(['auto', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']),
  access: agentModeSchema, workingDirectory: z.string().optional(),
  toolPath: z.enum(['codex-native', 'antigravity-native', 'cursor-native', 'athena-tools']),
  inferenceConfiguration: z.object({
    name: z.string().max(80).optional(),
    toolCalling: z.enum(['unverified', 'checking', 'verified', 'disabled', 'failed']),
  }).optional(),
  nativeSessionId: z.string().max(256).optional(), nativeMode: z.string().max(100).optional(),
  computerRoute: z.string().max(300).optional(), nativeTurnId: z.string().max(256).optional(),
  cliVersion: z.string().max(100).optional(), effectiveModel: z.string().max(350).optional(), nativeEffort: z.string().max(120).optional(), sessionOperation: z.enum(['new', 'load','reuse']).optional(),
  fallback: z.literal('none'),
})
const browserCheckpointSchema = z.object({
  used:z.number().int(), maximum:z.number().int(), pending:z.string(), pendingKey:z.string(), objective:z.string(), engine:z.string(),
  target:z.string().optional(), pin:z.string().optional(), attempt:z.number().int(), safe:z.boolean(),
  mutations:z.array(z.string()), nextMessageId:z.string().uuid().optional(),
})
export type BrowserCheckpoint = z.infer<typeof browserCheckpointSchema>
export const executionSchema = z.object({ browserCheckpoint: browserCheckpointSchema.optional(), browserBlocked:z.boolean().optional(), routing: executionRoutingSchema.optional(), startedAt: z.number(), updatedAt: z.number(), finishedAt: z.number().optional(), status: z.enum(['working', 'waiting-auth', 'complete', 'error', 'cancelled']), accountId: executionAccountIdSchema.optional(), providerId: z.string().max(80).optional(), modelId: z.string().max(200).optional(), providerUsage: providerUsageSchema.optional(), activities: z.array(activitySchema), activityHistory: z.object({before:z.string()}).optional(), permissionDecisions: z.array(permissionDecisionSchema).max(1000).optional(), timeline: z.array(timelineEventSchema).optional(), budgetNotice: z.string().max(2000).optional(), budgetSummary: agentBudgetSummarySchema.optional(), approval: approvalSchema.optional(), contextUsage: contextUsageSchema.optional(), promptBudget: promptBudgetSchema.optional(), recovery: recoveryStateSchema.optional(), streamPhase: streamPhaseSchema.optional(), streamDiagnostics: z.array(streamDiagnosticSchema).max(20).optional(), taskCheckpoint: taskCheckpointSchema.optional(), subagentRequirements: z.array(subagentRequirementSchema).max(12).optional() })
export type AgentExecution = z.infer<typeof executionSchema>
export interface ActivityPage { activities: AgentActivity[]; timeline: TimelineEvent[]; before?: string }
export function isReasoningActivity(activity: Pick<AgentActivity, 'tool'>): boolean {
  return /^(?:codex\.)?(?:think|thinking|reason|reasoning)$/i.test(activity.tool)
}

export function elapsedLabel(start: number, end: number, live = false): string {
  const totalSeconds = Math.max(0, Math.floor((end - start) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor(totalSeconds / 60) % 60
  const seconds = totalSeconds % 60
  const duration = hours ? `${hours}hr ${minutes}min ${seconds}s` : minutes ? `${minutes}min ${seconds}s` : `${seconds}s`
  return `${live ? 'Working' : 'Worked'} for ${duration}${live ? '...' : ''}`
}
export function fileDiff(path: string, before: string | null, after: string | null): string {
  const a = before?.split('\n') ?? [], b = after?.split('\n') ?? []
  let prefix = 0, suffix = 0
  while (prefix < Math.min(a.length, b.length) && a[prefix] === b[prefix]) prefix++
  while (suffix < Math.min(a.length, b.length) - prefix && a[a.length - suffix - 1] === b[b.length - suffix - 1]) suffix++
  const context = Math.max(0, prefix - 3)
  const lines = [`--- ${before === null ? '/dev/null' : path}`, `+++ ${after === null ? '/dev/null' : path}`, `@@ -${context + 1},${a.length - context - suffix} +${context + 1},${b.length - context - suffix} @@`, ...a.slice(context, prefix).map((line) => ` ${line}`), ...a.slice(prefix, a.length - suffix).map((line) => `-${line}`), ...b.slice(prefix, b.length - suffix).map((line) => `+${line}`), ...a.slice(a.length - suffix, a.length - suffix + Math.min(3, suffix)).map((line) => ` ${line}`)]
  const text = lines.join('\n')
  return text.length > 59_000 ? text.slice(0, 59_000) + '\n[Preview truncated; reject and request a smaller change to review it fully.]' : text
}
