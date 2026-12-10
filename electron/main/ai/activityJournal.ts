import { DatabaseSync } from 'node:sqlite'
import type { AgentActivity, AgentExecution, ActivityPage, TimelineEvent } from '../../../shared/agent'
import { isReasoningActivity } from '../../../shared/agent'

const visibleWindow = 120
const reasoningWindow = 24
const eventWindow = 180
const pageSize = 80

type EventRow = { id: string; position: number; at: number; data: string; activity: string | null }

export class ActivityJournal {
  private statements: ReturnType<ActivityJournal['prepareStatements']>

  constructor(private db: DatabaseSync) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS activity (
        session TEXT NOT NULL, turn TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
        PRIMARY KEY(session, turn, id)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS activity_event (
        position INTEGER PRIMARY KEY, session TEXT NOT NULL, turn TEXT NOT NULL, id TEXT NOT NULL,
        at INTEGER NOT NULL, data TEXT NOT NULL, activity_id TEXT, visible INTEGER NOT NULL,
        UNIQUE(session, turn, id)
      );
      CREATE INDEX IF NOT EXISTS activity_page ON activity_event(session, turn, visible, at DESC, position DESC);
      CREATE INDEX IF NOT EXISTS activity_link ON activity_event(session, turn, activity_id);
      CREATE TABLE IF NOT EXISTS archived_activity_turn (
        session TEXT NOT NULL, turn TEXT NOT NULL, PRIMARY KEY(session, turn)
      ) WITHOUT ROWID;
    `)
    this.statements = this.prepareStatements()
  }

  private prepareStatements() {
    return {
      writeActivity: this.db.prepare(`
    INSERT INTO activity VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET data = excluded.data
    WHERE data <> excluded.data
  `),
      writeEvent: this.db.prepare(`
    INSERT INTO activity_event(session, turn, id, at, data, activity_id, visible) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(session, turn, id) DO UPDATE SET at = excluded.at, data = excluded.data, visible = excluded.visible
    WHERE at <> excluded.at OR data <> excluded.data OR visible <> excluded.visible
  `),
      getActivity: this.db.prepare('SELECT data FROM activity WHERE session = ? AND turn = ? AND id = ?'),
      getLink: this.db.prepare('SELECT id FROM activity_event WHERE session = ? AND turn = ? AND activity_id = ? LIMIT 1'),
      deleteSynthetic: this.db.prepare('DELETE FROM activity_event WHERE session = ? AND turn = ? AND id = ?'),
      hasEarlier: this.db.prepare('SELECT 1 FROM activity_event WHERE session = ? AND turn = ? AND visible = 1 AND (at, position) < (?, ?) LIMIT 1'),
      getCursor: this.db.prepare('SELECT at, position FROM activity_event WHERE session = ? AND turn = ? AND id = ?'),
      earlier: this.db.prepare(`
    SELECT e.id, e.position, e.at, e.data, a.data AS activity
    FROM activity_event e LEFT JOIN activity a ON (a.session, a.turn, a.id) = (e.session, e.turn, e.activity_id)
    WHERE e.session = ? AND e.turn = ? AND e.visible = 1 AND (e.at, e.position) < (?, ?)
    ORDER BY e.at DESC, e.position DESC LIMIT ?
  `),
      latest: this.db.prepare(`
    SELECT e.id, e.position, e.at, e.data, a.data AS activity
    FROM activity_event e LEFT JOIN activity a ON (a.session, a.turn, a.id) = (e.session, e.turn, e.activity_id)
    WHERE e.session = ? AND e.turn = ? AND e.visible = 1
    ORDER BY e.at DESC, e.position DESC LIMIT ?
  `)
    }
  }

  activity(session: string, turn: string, id: string): AgentActivity | undefined {
    const row = this.statements.getActivity.get(session, turn, id)
    return row ? JSON.parse(String(row.data)) as AgentActivity : undefined
  }

  save(session: string, turn: string, execution: AgentExecution, compact = true): void {
    const activities = new Map(execution.activities.map(row => [row.id, row]))
    for (const row of activities.values()) this.statements.writeActivity.run(session, turn, row.id, JSON.stringify(row))
    for (const event of execution.timeline ?? []) {
      const linked = event.activityId
      const activity = linked ? activities.get(linked) ?? this.activity(session, turn, linked) : undefined
      if (linked && event.id !== 'archived-activity:' + linked) this.statements.deleteSynthetic.run(session, turn, 'archived-activity:' + linked)
      this.statements.writeEvent.run(session, turn, event.id, event.createdAt, JSON.stringify(event), linked ?? null,
        activity && isReasoningActivity(activity) ? 0 : 1)
    }
    for (const row of activities.values()) {
      if (this.statements.getLink.get(session, turn, row.id)) continue
      const event: TimelineEvent = { id: 'archived-activity:' + row.id, kind: 'activity', activityId: row.id, createdAt: row.startedAt }
      this.statements.writeEvent.run(session, turn, event.id, event.createdAt, JSON.stringify(event), row.id, isReasoningActivity(row) ? 0 : 1)
    }
    if (compact) this.retain(session, turn, execution)
  }

  private retain(session: string, turn: string, execution: AgentExecution): void {
    const visible = execution.activities.filter(row => !isReasoningActivity(row)).sort((a,b) => a.startedAt - b.startedAt)
    const reasoning = execution.activities.filter(isReasoningActivity)
    const keep = new Set([...visible.slice(-visibleWindow), ...reasoning.slice(-reasoningWindow)].map(row => row.id))
    // Keep running descendants and their ancestors together.
    const byId = new Map(execution.activities.map(row => [row.id, row]))
    for (const row of execution.activities) if (row.status === 'running' && !isReasoningActivity(row)) {
      let parent: AgentActivity | undefined = row
      const visited = new Set<string>()
      while (parent && !visited.has(parent.id)) {
        visited.add(parent.id)
        keep.add(parent.id)
        parent = parent.parentActivityId ? byId.get(parent.parentActivityId) : undefined
      }
    }
    const timeline = execution.timeline ?? []
    const boundary = visible.length > visibleWindow ? visible.at(-visibleWindow)!.startedAt : -Infinity
    const recent = new Set(timeline.slice(-eventWindow).map(event => event.id))
    const retained = timeline.filter(event => {
      if (event.activityId) return keep.has(event.activityId)
      // Response text is independently bounded by the response character budget.
      if (event.kind === 'text' || event.kind === 'artifact' || event.kind === 'media-job') return true
      if (event.question && ['pending', 'submitted'].includes(event.question.status)) return true
      if (event.kind === 'user-input' && ['queued','sending','unconfirmed'].includes(event.delivery ?? '')) return true
      return event.createdAt >= boundary && recent.has(event.id)
    })
    if (execution.activities.length !== keep.size) execution.activities = execution.activities.filter(row => keep.has(row.id))
    if (execution.timeline && retained.length !== timeline.length) execution.timeline = retained
    if (visible.length > visibleWindow || execution.activityHistory || retained.length < timeline.length && reasoning.length <= reasoningWindow) {
      const oldestRecent = visible.slice(-visibleWindow)[0]
      const recentEvent = oldestRecent ? this.statements.getLink.get(session, turn, oldestRecent.id)?.id : retained.find(event => recent.has(event.id))?.id
      const cursor = recentEvent ? this.statements.getCursor.get(session, turn, recentEvent) : undefined
      if (cursor && this.statements.hasEarlier.get(session, turn, cursor.at, cursor.position)) {
        execution.activityHistory = { before: String(recentEvent) }
      }
    }
  }

  page(session: string, turn: string, before?: string): ActivityPage {
    const cursor = before ? this.statements.getCursor.get(session, turn, before) : undefined
    if (before && !cursor) return { activities: [], timeline: [] }
    const rows = (cursor ? this.statements.earlier.all(session, turn, cursor.at, cursor.position, pageSize + 1)
      : this.statements.latest.all(session, turn, pageSize + 1)) as EventRow[]
    const window = rows.slice(0, pageSize).reverse()
    const activities = new Map(window.flatMap(row => {
      const activity = row.activity ? JSON.parse(row.activity) as AgentActivity : undefined
      return activity ? [[activity.id, activity] as const] : []
    }))
    for (const row of [...activities.values()]) {
      let parentId = row.parentActivityId
      while (parentId && !activities.has(parentId)) {
        const parent = this.activity(session, turn, parentId)
        if (!parent) break
        activities.set(parent.id, parent)
        parentId = parent.parentActivityId
      }
    }
    return {
      before: rows.length > pageSize ? window[0]?.id : undefined,
      timeline: window.map(row => JSON.parse(row.data) as TimelineEvent),
      activities: [...activities.values()],
    }
  }

  archiveTurn(session: string, turn: string): void {
    this.db.prepare('INSERT OR IGNORE INTO archived_activity_turn VALUES (?, ?)').run(session, turn)
  }

  deleteTurn(session: string, turn: string): void {
    if (this.db.prepare('SELECT 1 FROM archived_activity_turn WHERE session = ? AND turn = ?').get(session, turn)) return
    this.db.prepare('DELETE FROM activity_event WHERE session = ? AND turn = ?').run(session, turn)
    this.db.prepare('DELETE FROM activity WHERE session = ? AND turn = ?').run(session, turn)
  }
}
