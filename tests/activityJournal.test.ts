// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { expect, it, vi } from 'vitest'
import { ChatController } from '../electron/main/ai/chatController'
import { ConversationRepository, newConversation } from '../electron/main/ai/conversationRepository'
import type { AIProvider } from '../electron/main/ai/AIProvider'
import { applyChatUpdate, diffChat } from '../shared/chatUpdates'
import type { ChatSnapshot } from '../shared/chat'

const workspace = async () => ({ cwd: '/fixture', writableRoots: [], context: { attachments: [], repositoryText: '', sources: [] } })

it('streams two independent turns for over an hour and pages every stored activity beyond 10,000 entries', async () => {
  vi.useFakeTimers()
  const path = mkdtempSync(join(tmpdir(), 'athena-activity-stress-'))
  const storage = new ConversationRepository(path)
  let displayed: ChatSnapshot | undefined
  let wire = 0, snapshots = 0, maxRetained = 0
  let maxPublishMs = 0
  const counts = new Map<string, number>()
  const start = performance.now()
  const rss = process.memoryUsage().rss
  const cpu = process.cpuUsage()
  const provider: AIProvider = {
    nativeCodex: true, testConnection: async () => true,
    async *streamMessage(messages, options) {
      const request = messages.at(-1)!.content
      const count = request === 'Long turn' ? 10_050 : 1_105
      counts.set(request, count)
      const anchor = { type: 'activity' as const, id: 'open-operation', tool: 'codex.commandExecution', label: 'Pinned process' }
      yield { ...anchor, status: 'running' }
      for (let index = 0; index < count; index++) {
        const activity = { type: 'activity' as const, id: 'item-' + index, tool: 'codex.commandExecution', label: 'Command ' + index }
        yield { ...activity, status: 'complete', fullOutput: 'result ' + index, durationMs: index }
        if (index % 10 === 0) yield { type: 'activity', id: 'reasoning-' + index, tool: 'codex.reasoning', label: 'Reasoning', status: 'complete' }
        if (index % 20 === 0) {
          // Let debounced publication run. Simulated time spans 62 minutes.
          await new Promise<void>(resolve => setTimeout(resolve, request === 'Long turn' ? 7_500 : 60))
        }
      }
      yield {type:'activity', id:'item-0', tool:'codex.commandExecution', label:'Duplicate start', status:'running'}
      yield { ...anchor, status: 'complete' }
      yield {type:'text', text:'Finished.', itemId:'final'}
      options?.onStreamPhase?.('streaming')
      yield { type: 'done' }
    },
  }
  const hooks = {
    provider: async () => provider, nativeExecution: () => true, prepareNative: workspace, phase: () => {}, maxConcurrent: () => 2,
    changed: (snapshot: ChatSnapshot, messageId?: string) => {
      const now = performance.now()
      const update = diffChat(displayed, snapshot, messageId)
      wire += Buffer.byteLength(JSON.stringify(update))
      snapshots += Buffer.byteLength(JSON.stringify(snapshot))
      displayed = applyChatUpdate(displayed, update)
      maxRetained = Math.max(maxRetained, displayed?.messages.at(-1)?.execution?.activities.length ?? 0)
      maxPublishMs = Math.max(maxPublishMs, performance.now() - now)
    },
  }
  const controller = new ChatController(hooks, storage)
  try {
    const first = controller.current().id
    expect(controller.command({action:'create'})).toMatchObject({ok:true})
    const second = controller.current().id
    expect(controller.send({text:'Second turn',sessionId:second}).ok).toBe(true)
    expect(controller.command({action:'switch',id:first})).toMatchObject({ok:true})
    expect(controller.send({text:'Long turn',sessionId:first}).ok).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000 * 60 + 100)
    const working = controller.snapshot().messages.at(-1)!
    expect(working.status).toBe('streaming')
    expect(working.execution?.activities.find(a => a.id === 'open-operation')?.status).toBe('running')
    expect(working.execution?.activities.some(a => +a.id.slice(5) > 5000)).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000 * 25)
    expect(counts.size).toBe(2)
    expect(maxRetained).toBeLessThan(250)
    expect(wire).toBeLessThan(snapshots * 0.5)
    const current = controller.current().messages.at(-1)!
    expect(current.status).toBe('complete')
    expect(current.execution!.finishedAt! - current.execution!.startedAt).toBeGreaterThan(3_600_000)
    controller.dispose()
    const restored = new ConversationRepository(path)
    try {
      const library = restored.load()
      for (const session of library.sessions) {
        const reply = session.messages.at(-1)!
        const expected = session.id === first ? 10_050 : 1_105
        expect(reply.execution?.activityHistory?.before).toBeTruthy()
        const ids = new Set<string>()
        let cursor: string | undefined
        let last = Infinity
        do {
          const page = restored.activityPage(session.id, reply.id, cursor)
          expect(page.timeline.length).toBeLessThanOrEqual(80)
          for (const event of page.timeline.toReversed()) {
            expect(event.createdAt).toBeLessThanOrEqual(last)
            last = event.createdAt
            if (event.activityId) {
              expect(ids.has(event.activityId)).toBe(false)
              ids.add(event.activityId)
            }
          }
          cursor = page.before
        } while (cursor)
        expect(ids.size).toBe(expected + 1)
        expect(restored.activity(session.id, reply.id, 'item-0')).toMatchObject({status:'complete', fullOutput:'result 0'})
        expect(restored.activity(session.id, reply.id, 'item-' + (expected - 1))?.durationMs).toBe(expected - 1)
        expect(restored.activity(session.id, reply.id, 'reasoning-0')).toMatchObject({tool:'codex.reasoning'})
      }
    } finally { restored.close() }
    const time = process.cpuUsage(cpu)
    console.info('Activity stress measurements', { elapsedMs: Math.round(performance.now()-start), cpuMs: Math.round((time.user+time.system)/1000),
      rssDeltaMiB: Math.round((process.memoryUsage().rss-rss)/1048576), maximumPublishMs: Math.round(maxPublishMs), wireBytes:wire, snapshotBytes:snapshots, maxRetained })
  } finally {
    controller.dispose()
    vi.useRealTimers()
    rmSync(path,{recursive:true,force:true})
  }
}, 45_000)

it('migrates legacy JSON transactionally and retains the original backup', () => {
  const path = mkdtempSync(join(tmpdir(), 'athena-activity-migration-'))
  const storage = new ConversationRepository(path)
  try {
    const session = newConversation()
    const executionId = randomUUID()
    const entries = Array.from({length: 1_101}, (_, index) => ({
      id:'legacy-' + index, tool:'read_file', label:'Read ' + index, startedAt:index+1, finishedAt:index+2, status:'complete' as const,
      fullOutput:'result ' + index,
    }))
    session.messages.push({id:executionId, role:'assistant', status:'complete', content:'Original response', createdAt:1,
      execution:{startedAt:1,updatedAt:2000,finishedAt:2000,status:'complete', activities:entries,
        timeline:entries.map(row => ({id:'timeline-' + row.id,kind:'activity',activityId:row.id,createdAt:row.startedAt}))}})
    const legacy = JSON.stringify({version:1,activeId:session.id,sessions:[session]})
    const file = join(path,'conversations.json')
    writeFileSync(file,legacy)
    for (let attempt=0;attempt<2;attempt++) {
      expect(storage.load().sessions[0].messages[0].content).toBe('Original response')
      expect(storage.activity(session.id,executionId,'legacy-0')?.fullOutput).toBe('result 0')
      expect(storage.activity(session.id,executionId,'legacy-1100')?.fullOutput).toBe('result 1100')
    }
    expect(readFileSync(file,'utf8')).toBe(legacy)
  } finally { storage.close(); rmSync(path,{recursive:true,force:true}) }
})

it('detects an IPC revision gap and applies a full resync without duplicating records', () => {
  const first: ChatSnapshot = { revision:1, messages:[], phase:'thinking', error:null }
  const second = { ...first, revision:2, messages:[{id:'a',role:'assistant',status:'streaming',createdAt:1,content:'First'} as const] }
  const third = { ...second, revision:3, messages:[{...second.messages[0], content:'Final'}] }
  expect(applyChatUpdate(first,diffChat(second,third))).toBeUndefined()
  expect(applyChatUpdate(first,{snapshot:third})).toEqual(third)
  expect(applyChatUpdate(third,diffChat(first,second))).toEqual(third)
})
