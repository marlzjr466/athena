import { MAX_RESPONSE_LENGTH } from '../../../shared/chat'
import { coalesceTimelineText, type AgentActivity, type AgentExecution, type TimelineEvent } from '../../../shared/agent'
import { nativeItemActivity } from './CodexAppServerProvider'
import type { ThreadItemEntry } from './codexProtocol/v2/ThreadItemEntry'

/** Links the provider's ordered history to the existing local activity receipts. */
export function restoreCodexTimeline(execution: AgentExecution, items: ThreadItemEntry[], completed: boolean): void {
  const activities = new Map(execution.activities.map((activity) => [activity.id, activity]))
  const nativeIds = new Set(items.map(({ item }) => item.id))
  const aliases = new Map(execution.activities.flatMap(activity => activity.nativeCompactionId
    ? [[activity.nativeCompactionId, activity.id] as const] : []))
  const oldCompactions = execution.activities.filter(activity => activity.tool === 'codex.contextCompaction' &&
    !activity.nativeCompactionId && !nativeIds.has(activity.id))
  const unmatchedCompactions = items.filter(({ item }) => item.type === 'contextCompaction' && !activities.has(item.id) && !aliases.has(item.id))
  if (oldCompactions.length === unmatchedCompactions.length) {
    unmatchedCompactions.forEach(({item}, index) => aliases.set(item.id, oldCompactions[index].id))
  }
  const recorded = coalesceTimelineText(execution.timeline ?? [])
  const saved = new Map(recorded.flatMap((event) => {
    const id = event.activityId ?? event.textItemId
    return id ? [[id, event] as const] : []
  }))
  const inputs = new Map(execution.timeline?.filter(event => event.kind === 'user-input').map(event => [event.id,event]))
  const events: TimelineEvent[] = []
  const seen = new Set<string>()
  let textLength = 0
  for (const entry of items) {
    const { item } = entry
    const id = aliases.get(item.id) ?? item.id
    if (seen.has(id)) continue
    seen.add(id)
    const at = entry.startedAtMs ?? item.startedAtMs ?? execution.startedAt
    if (item.type === 'userMessage' && item.clientId) {
      const input = inputs.get(item.clientId)
      if (input) { input.delivery = 'accepted'; events.push(input) }
      continue
    }
    if (item.type === 'agentMessage') {
      const text = (item.text + '\n\n').slice(0, MAX_RESPONSE_LENGTH - textLength)
      if (text) events.push({ id: saved.get(id)?.id ?? `codex-text-${id}`, kind: 'text', textItemId: id, text, createdAt: at })
      textLength += text.length
      continue
    }
    let activity = activities.get(id)
    if (!activity) {
      const finishedAt = entry.completedAtMs ?? item.completedAtMs ?? (completed ? execution.finishedAt : undefined)
      const receipt = nativeItemActivity(item, completed || finishedAt != null)
      if (receipt) {
        const { type: _type, ...fields } = receipt
        const restored: AgentActivity = { ...fields, startedAt: at, finishedAt: finishedAt ?? undefined }
        activity = restored
        activities.set(id, restored)
      }
    }
    if (activity && item.type === 'imageView' && !activity.targetPaths?.length) {
      activity.targetPaths = nativeItemActivity(item, completed)?.targetPaths
    }
    if (activity) events.push({ id: saved.get(id)?.id ?? `codex-activity-${id}`, kind: 'activity', activityId: id, createdAt: activity.startedAt })
  }
  // Keep Athena's own notes and linked operations around their recorded anchors.
  const ids = new Set(events.map((event) => event.id))
  const before = new Map<string, TimelineEvent[]>()
  let pending: TimelineEvent[] = []
  for (const event of recorded) {
    if (ids.has(event.id)) {
      if (pending.length) before.set(event.id, [...(before.get(event.id) ?? []), ...pending])
      pending = []
    } else if (event.kind === 'started') {
      const first = events[0]
      if (first) before.set(first.id, [...(before.get(first.id) ?? []), event])
      else pending.push(event)
    } else if (event.kind !== 'text') {
      pending.push(event)
    }
  }
  execution.timeline = [...events.flatMap((event) => [...(before.get(event.id) ?? []), event]), ...pending]
  execution.activities = [...activities.values()]
}
