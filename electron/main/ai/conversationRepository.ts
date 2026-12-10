import { DatabaseSync } from './conversationSQLite'
import { ActivityJournal } from './activityJournal'
import type { ActivityPage, AgentActivity } from '../../../shared/agent'
import type { ChatMessage } from '../../../shared/chat'
import { cursorSessionSchema } from '../../../shared/cursor'
import { antigravitySessionSchema } from '../../../shared/antigravity'
import { nativeCodexThreadSchema, nativeCodexQuestionSchema, codexAccessStatusSchema } from '../../../shared/codex'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { executionSchema } from '../../../shared/agent'
import { contextCheckpointSchema } from '../../../shared/context'
import { attachmentSchema, conversationConfigSchema, defaultConversationConfig, MAX_ATTACHMENTS, MAX_DRAFT_LENGTH, workspaceSchema, type ConversationConfig } from '../../../shared/conversations'
import { slashCommandMetaSchema } from '../../../shared/slashCommands'
import { aiOwnershipSchema } from '../../../shared/aiOwnership'
import { choiceInteractionSchema } from '../../../shared/chatInteraction'

import { mediaJobSchema } from '../../../shared/mediaGeneration'
const storedArtifact = z.object({ activityImageHash:z.string().regex(/^[a-f0-9]{64}$/).optional(), duration:z.number().positive().optional(), parentId:z.string().uuid().optional(), id: z.string().uuid(), name: z.string().max(255), mimeType: z.string().max(160), size: z.number().int().nonnegative(), createdAt: z.number(), storageKey: z.string().max(500), status: z.enum(['generated', 'saving', 'ready', 'failed', 'cancelled']).optional(), width: z.number().int().positive().optional(), height: z.number().int().positive().optional(), provider: z.string().max(80).optional(), error: z.string().max(500).optional() })
const artifactSchema = storedArtifact.extend({thumbnail:storedArtifact.optional()})
const messageSchema = z.object({ queuedFrom:z.string().uuid().optional(), nativeCodexQuestion: nativeCodexQuestionSchema.optional(), nativeTurnId: z.string().optional(), nativeHistorySynced:z.boolean().optional(), mediaJob: mediaJobSchema.optional(),mediaPreview:artifactSchema.optional(), ownership: aiOwnershipSchema.optional(), id: z.string().uuid(), role: z.enum(['user', 'assistant']), content: z.string().max(48_000), status: z.enum(['complete', 'streaming', 'stopped', 'error']), createdAt: z.number(), error: z.string().optional(), requestId: z.string().uuid().optional(), execution: executionSchema.optional(), interaction: choiceInteractionSchema.optional(), attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).optional(), artifacts: z.array(artifactSchema).max(32).optional(), sources: z.array(z.object({ workspace: z.string(), path: z.string(), start: z.number(), end: z.number() })).optional(), command: slashCommandMetaSchema.optional() })
// A saved location is a hint for rediscovery. All grants and observations expire independently.
const computerLocation = z.object({
  owner:z.string(), thread:z.string(), account:z.string(), model:z.string(), userMessageId:z.string(),
  app:z.string(), pid:z.number().int().positive(), window:z.string(), tab:z.string().optional(), origin:z.string().optional(),
})
export const sessionSchema = z.object({ computerLocation:computerLocation.optional(), nativeCursor: cursorSessionSchema.optional(), nativeAntigravity: antigravitySessionSchema.optional(), codexAccess: codexAccessStatusSchema.optional(), nativeCodex: nativeCodexThreadSchema.optional(), previousCodexThreads: z.record(z.string(), nativeCodexThreadSchema).optional(), id: z.string().uuid(), title: z.string().max(120), createdAt: z.number(), updatedAt: z.number(), config: conversationConfigSchema, messages: z.array(messageSchema).max(10_000), draft: z.string().max(MAX_DRAFT_LENGTH).default(''), attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).default([]), workspaces: z.array(workspaceSchema).max(8).default([]), contextCheckpoint: contextCheckpointSchema.optional().catch(undefined), unreadCompletion: z.enum(['complete', 'failed']).optional() })
export type Conversation = z.infer<typeof sessionSchema>
export const librarySchema = z.object({ version: z.literal(1), activeId: z.string().uuid(), sessions: z.array(sessionSchema).min(1).max(500) })
export type ConversationLibrary = z.infer<typeof librarySchema>
export function newConversation(config: ConversationConfig = defaultConversationConfig()): Conversation {
  // Full Access is an explicit per-conversation and per-workspace decision.
  const { fullAccessWorkspaceId: _scope, codexFullAccessConfirmed: _codexConfirmation, mediaMode: _mediaMode, mediaParentId: _mediaParent, mediaOperation: _mediaOperation, ...inherited } = config
  return { id: randomUUID(), title: 'New conversation', createdAt: Date.now(), updatedAt: Date.now(), config: { ...inherited, ...(config.agentMode === 'full-access' ? { agentMode: 'ask' as const } : {}) }, messages: [], draft: '', attachments: [], workspaces: [] }
}
export interface ConversationStorage {
  load(): ConversationLibrary
  save(library: ConversationLibrary, progress?: ReadonlyMap<string, string>): void
  archive(session: Conversation): void
  trim?(session: string, reply: ChatMessage): void
  activity?(session: string, turn: string, id: string): AgentActivity | undefined
  activityPage?(session: string, turn: string, before?: string): ActivityPage
  close?(): void
}
export class ConversationRepository implements ConversationStorage {
  private db?: InstanceType<typeof DatabaseSync>
  private journal?: ActivityJournal

  constructor(private directory: string) {}

  private open(): InstanceType<typeof DatabaseSync> {
    if (this.db) return this.db
    mkdirSync(this.directory, { recursive: true, mode: 0o700 })
    const file = join(this.directory, 'conversations.sqlite')
    const db = new DatabaseSync(file)
    try {
      chmodSync(file, 0o600)
      db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = FULL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 3000;
        CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY CHECK (id = 1), active TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS conversation (id TEXT PRIMARY KEY, ordinal INTEGER NOT NULL, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS message (
          session TEXT NOT NULL REFERENCES conversation(id) ON DELETE CASCADE,
          id TEXT NOT NULL, ordinal INTEGER NOT NULL, data TEXT NOT NULL,
          PRIMARY KEY(session, id)
        ) WITHOUT ROWID;
        CREATE INDEX IF NOT EXISTS message_order ON message(session, ordinal);
      `)
      this.journal = new ActivityJournal(db)
      this.db = db
      return db
    } catch (error) {
      db.close()
      throw error
    }
  }

  private transaction<T>(write: (db: InstanceType<typeof DatabaseSync>) => T): T {
    const db = this.open()
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = write(db)
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  load(): ConversationLibrary {
    const db = this.open()
    const active = db.prepare('SELECT active FROM library WHERE id = 1').get()
    const legacy = join(this.directory, 'conversations.json')
    if (!active && !existsSync(legacy)) {
      const session = newConversation()
      return { version: 1, activeId: session.id, sessions: [session] }
    }
    const messages = db.prepare('SELECT data FROM message WHERE session = ? ORDER BY ordinal')
    const data = librarySchema.parse(active ? {
      version: 1, activeId: active.active,
      sessions: db.prepare('SELECT id, data FROM conversation ORDER BY ordinal').all().map(row => ({
        ...JSON.parse(String(row.data)), messages: messages.all(row.id).map(message => JSON.parse(String(message.data))),
      })),
    } : JSON.parse(readFileSync(legacy, 'utf8')))
    for (const session of data.sessions) for (const message of session.messages) {
      if (message.nativeCodexQuestion && message.execution) {
        const events = message.execution.timeline ??= []
        if (!events.some(event => event.question?.request.requestId === message.nativeCodexQuestion?.requestId)) {
          events.push({id:randomUUID(),kind:'question',createdAt:message.execution.updatedAt,question:{request:message.nativeCodexQuestion,status:'closed',resolvedAt:message.execution.updatedAt}})
        }
      }
      for (const event of message.execution?.timeline ?? []) {
        if (event.delivery === 'queued') event.delivery = 'unsent'
        if (event.delivery === 'sending') event.delivery = 'unconfirmed'
        if (event.question && ['pending','submitted'].includes(event.question.status)) {
          event.question.status = 'closed'
          event.question.resolvedAt ??= message.execution?.updatedAt
        }
      }
      message.nativeCodexQuestion = undefined
      if (message.execution?.approval) {
        message.execution.approval = undefined
        message.execution.status = 'cancelled'
        message.execution.finishedAt = Date.now()
        message.error = [message.error, 'Athena restarted before this approval was answered. The request was cancelled safely; review and submit the operation again if it is still needed.'].filter(Boolean).join(' ')
        session.unreadCompletion = 'failed'
      }
      for (const activity of message.execution?.activities ?? []) if (activity.subagent && ['queued', 'running'].includes(activity.subagent.status)) {
        activity.subagent.status = 'interrupted'; activity.subagent.reviewAccepted = false
        activity.subagent.error = 'Athena restarted. Resume explicitly from saved child observations after validating the project and artifacts.'
        activity.status = 'error'
      }
      // Preserve recoverability for runs interrupted by token expiry before
      // structured waiting-auth states existed. No tool is replayed on load.
      if (message.execution?.status === 'error' && message.error && /ChatGPT authorization.*token_expired/i.test(message.error)) {
        message.execution.status = 'waiting-auth'
        if (message.execution.taskCheckpoint) message.execution.taskCheckpoint.pendingActions = ['Reconnect the ChatGPT account used for this run, inspect current files, then explicitly continue unfinished work.']
      }
    }
    for (const session of data.sessions) for (const message of session.messages) if (message.status === 'streaming') {
      message.status = 'stopped'; message.error = 'Request interrupted when Athena closed. Review any completed changes before continuing.'
      if (message.execution) { message.execution.status = 'cancelled'; message.execution.finishedAt = message.execution.updatedAt; message.execution.approval = undefined; if (message.execution.recovery) message.execution.recovery.continuing = false; for (const activity of message.execution.activities) if (activity.status === 'running') activity.status = 'cancelled' }
      session.unreadCompletion = 'failed'
      const checkpoint = message.execution?.taskCheckpoint
      if (checkpoint) {
        checkpoint.resumable = session.config.contextSettings?.safeTaskRecovery !== false
        if (checkpoint.control) { checkpoint.control.status = 'resumable'; checkpoint.control.stopReason = 'application-restart' }
      }
    }
    // Migrate older interrupted tasks without deleting their activity or
    // inventing a successful operation receipt. Resume remains explicit.
    for (const session of data.sessions) for (const message of session.messages) {
      const checkpoint = message.execution?.taskCheckpoint
      if (checkpoint && message.status !== 'complete' && checkpoint.pendingActions.length && checkpoint.resumable === undefined) checkpoint.resumable = session.config.contextSettings?.safeTaskRecovery !== false
    }
    if (!data.sessions.some((session) => session.id === data.activeId)) data.activeId = data.sessions[0].id
    // Commit the journal and its library marker together. Keep the original JSON
    // as the migration backup, including when parsing or importing fails.
    if (!active) {
      this.save(data, undefined, true)
    }
    return data
  }

  save(library: ConversationLibrary, progress?: ReadonlyMap<string, string>, compact = false): void {
    this.transaction(db => {
      const stored = db.prepare('SELECT active FROM library WHERE id = 1').get()
      if (!stored) progress = undefined
      const writeConversation = db.prepare(`
        INSERT INTO conversation VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET ordinal=excluded.ordinal, data=excluded.data
        WHERE ordinal <> excluded.ordinal OR data <> excluded.data
      `)
      const writeMessage = db.prepare(`
        INSERT INTO message VALUES (?, ?, ?, ?) ON CONFLICT(session, id) DO UPDATE SET ordinal=excluded.ordinal, data=excluded.data
        WHERE ordinal <> excluded.ordinal OR data <> excluded.data
      `)
      const savedMessages = db.prepare('SELECT id FROM message WHERE session = ?')
      const deleteMessage = db.prepare('DELETE FROM message WHERE session = ? AND id = ?')
      const savedConversations = progress ? [] : db.prepare('SELECT id FROM conversation').all()
      const sessionIds = new Set(library.sessions.map(session => session.id))
      for (const row of savedConversations) if (!sessionIds.has(String(row.id))) {
        for (const message of savedMessages.all(row.id)) this.journal!.deleteTurn(String(row.id), String(message.id))
        db.prepare('DELETE FROM conversation WHERE id = ?').run(row.id)
      }
      for (const [ordinal, session] of library.sessions.entries()) {
        const target = progress?.get(session.id)
        if (progress && !target) continue
        const { messages, ...metadata } = session
        writeConversation.run(session.id, ordinal, JSON.stringify(metadata))
        const index = target ? messages.findIndex(message => message.id === target) : -1
        const dirty = progress ? index < 0 ? [] : [[index, messages[index]] as const] : messages.entries()
        if (!progress) {
          const ids = new Set(messages.map(message => message.id))
          for (const row of savedMessages.all(session.id)) if (!ids.has(String(row.id))) {
            this.journal!.deleteTurn(session.id, String(row.id))
            deleteMessage.run(session.id, row.id)
          }
        }
        for (const [position, message] of dirty) {
          if (message.execution) this.journal!.save(session.id, message.id, message.execution, compact)
          writeMessage.run(session.id, message.id, position, JSON.stringify(message))
        }
      }
      db.prepare('INSERT INTO library VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET active=excluded.active WHERE active <> excluded.active').run(library.activeId)
    })
  }

  trim(session: string, reply: ChatMessage): void {
    if (reply.execution) this.transaction(() => this.journal!.save(session, reply.id, reply.execution!))
  }

  activity(session: string, turn: string, id: string): AgentActivity | undefined {
    this.open()
    return this.journal!.activity(session, turn, id)
  }

  activityPage(session: string, turn: string, before?: string): ActivityPage {
    this.open()
    return this.journal!.page(session, turn, before)
  }

  close(): void {
    this.db?.close()
    this.db = undefined
    this.journal = undefined
  }

  archive(session: Conversation): void {
    const directory = join(this.directory, 'conversation-archive')
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    this.transaction(() => {
      for (const message of session.messages) if (message.execution) {
        this.journal!.save(session.id, message.id, message.execution, false)
        this.journal!.archiveTurn(session.id, message.id)
      }
    })
    writeFileSync(join(directory, `${session.id}-${Date.now()}.json`), JSON.stringify(session), { mode: 0o600 })
  }
}
