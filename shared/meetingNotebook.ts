import type { MeetingNotebook, MeetingSession } from './meetings'

export function meetingNotebook(session: MeetingSession): MeetingNotebook | undefined {
  const notes = session.notes?.trim() ?? ''
  const entries: MeetingNotebook['entries'] = []
  const seen = new Set<string>([notes])
  for (const answer of [...(session.answers ?? [])].reverse()) {
    if (answer.status !== 'complete' || answer.kind === 'notes') continue
    const text = answer.text.trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    const title = answer.document === 'minutes' ? 'Meeting minutes' : answer.document === 'summary' ? 'Meeting summary' : answer.question
    entries.push({ id: answer.id, createdAt: answer.createdAt, title, text })
  }
  if (!notes && !entries.length) return
  const updatedAt = Math.max(session.createdAt, session.endedAt || 0, session.segments?.at(-1)?.end || 0, ...entries.map(entry => entry.createdAt))
  return { id: session.id, title: session.title, createdAt: session.createdAt, updatedAt, notes, entries,
    ...(session.awareness && !session.saveNotes && !session.keepHistory ? {temporary:true} : {}) }
}
