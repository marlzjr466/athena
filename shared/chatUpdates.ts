import type { AgentActivity, AgentExecution, TimelineEvent } from './agent'
import type { ChatMessage, ChatSnapshot } from './chat'

interface CollectionDelta<T> { upsert: T[]; remove?: string[]; order?: string[] }
type ExecutionFields = Omit<AgentExecution, 'activities' | 'timeline'>
interface MessageDelta {
  id: string
  fields?: Omit<ChatMessage,'execution'>
  execution?: ExecutionFields | null
  activities?: CollectionDelta<AgentActivity>
  timeline?: CollectionDelta<TimelineEvent>
}

export type ChatUpdate =
  | { snapshot: ChatSnapshot }
  | { base: number; revision: number; fields: Partial<Omit<ChatSnapshot,'messages' | 'revision'>>;
      messages: MessageDelta[]; order?: string[] }

const equal = (left: unknown, right: unknown): boolean => left === right || JSON.stringify(left) === JSON.stringify(right)

function collectionDelta<T extends { id: string }>(previous: T[], current: T[]): CollectionDelta<T> | undefined {
  const old = new Map(previous.map(item => [item.id, item]))
  const remaining = new Set(current.map(item => item.id))
  const upsert = current.filter(item => !equal(old.get(item.id), item))
  const remove = previous.filter(item => !remaining.has(item.id)).map(item => item.id)
  const assumed = [...previous.filter(item => remaining.has(item.id)), ...upsert.filter(item => !old.has(item.id))]
  const order = current.some((item, index) => item.id !== assumed[index]?.id) ? current.map(item => item.id) : undefined
  return upsert.length || remove.length || order ? { upsert, remove: remove.length ? remove : undefined, order } : undefined
}

export function diffChat(previous: ChatSnapshot | undefined, current: ChatSnapshot, streamingMessageId?: string): ChatUpdate {
  if (!previous || previous.sessionId !== current.sessionId) return { snapshot: current }
  const fields: Extract<ChatUpdate, { base: number }>['fields'] = {}
  const { messages, revision, ...rest } = current
  const keys = new Set([...Object.keys(previous), ...Object.keys(rest)] as Array<keyof typeof rest>)
  keys.delete('messages' as keyof typeof rest)
  keys.delete('revision' as keyof typeof rest)
  for (const key of keys) if (!equal(previous[key], rest[key])) Object.assign(fields, { [key]: rest[key] })
  const order = messages.length !== previous.messages.length || messages.some((message, index) => message.id !== previous.messages[index]?.id)
    ? messages.map(message => message.id) : undefined
  const old = new Map(previous.messages.map(message => [message.id, message]))
  const changes: MessageDelta[] = []
  for (const message of messages) {
    if (streamingMessageId && !order && message.id !== streamingMessageId) continue
    const before = old.get(message.id)
    const { execution, ...body } = message
    const { execution: prior, ...priorBody } = before ?? {}
    const patch: MessageDelta = { id: message.id }
    if (!before || !equal(body, priorBody)) patch.fields = body
    if (execution) {
      const { activities, timeline, ...metadata } = execution
      const { activities: oldActivities, timeline: oldTimeline, ...oldMetadata } = prior ?? {}
      if (!prior || !equal(metadata, oldMetadata)) patch.execution = metadata
      patch.activities = collectionDelta(oldActivities ?? [], activities)
      patch.timeline = collectionDelta(oldTimeline ?? [], timeline ?? [])
    } else if (prior) patch.execution = null
    if (patch.fields || patch.execution !== undefined || patch.activities || patch.timeline) changes.push(patch)
  }
  return { base: previous.revision, revision, fields, messages: changes, order }
}

function applyCollection<T extends { id: string }>(current: T[], delta?: CollectionDelta<T>): T[] {
  if (!delta) return current
  const rows = new Map([...current, ...delta.upsert].map(row => [row.id, row]))
  for (const id of delta.remove ?? []) rows.delete(id)
  return delta.order ? delta.order.flatMap(id => rows.has(id) ? [rows.get(id)!] : []) : [...rows.values()]
}

export function applyChatUpdate(current: ChatSnapshot | undefined, update: ChatUpdate): ChatSnapshot | undefined {
  if ('snapshot' in update) return !current || update.snapshot.revision >= current.revision ? update.snapshot : current
  if (current && update.revision <= current.revision) return current
  if (!current || current.revision !== update.base) return undefined
  const upsert = update.messages.map(patch => {
    const before = current.messages.find(message => message.id === patch.id)
    const body = patch.fields ?? before!
    const previous = before?.execution
    const execution = patch.execution === null ? undefined : patch.execution ?? previous
    return {
      ...body, execution: execution && {
        ...execution,
        activities: applyCollection(previous?.activities ?? [], patch.activities),
        timeline: patch.timeline ? applyCollection(previous?.timeline ?? [], patch.timeline) : previous?.timeline,
      },
    }
  })
  return {
    ...current, ...update.fields, revision: update.revision,
    messages: applyCollection(current.messages, update.order || upsert.length ? { upsert, order: update.order } : undefined),
  }
}
