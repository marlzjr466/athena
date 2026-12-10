// @vitest-environment node
import { expect,it,vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { ChatController } from '../electron/main/ai/chatController'
import { ChatError, type AIProvider, type StreamOptions } from '../electron/main/ai/AIProvider'
import type { AIChunk, ChatMessage } from '../shared/chat'
import type { MediaService } from '../electron/main/media/mediaService'
import { ConversationRepository } from '../electron/main/ai/conversationRepository'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ThreadItemEntry } from '../electron/main/ai/codexProtocol/v2/ThreadItemEntry'
import type { Turn } from '../electron/main/ai/codexProtocol/v2/Turn'

it('keeps native activity between progress and final text when the turn completes', async () => {
  const provider: AIProvider = { nativeCodex: true, testConnection: async () => true, async *streamMessage(_messages, options) {
    yield { type: 'text', text: 'Reviewing', itemId: 'progress' }
    yield { type: 'activity', id: 'command', tool: 'codex.commandExecution', label: 'npm test', status: 'running' }
    yield { type: 'text', text: ' the project.\n\n', itemId: 'progress' }
    yield { type: 'text', text: 'Running a verification.\n\n', itemId: 'verification' }
    yield { type: 'activity', id: 'verify', tool: 'codex.commandExecution', label: 'npm run verify', status: 'running' }
    yield { type: 'activity', id: 'command', tool: 'codex.commandExecution', label: '  ', status: 'complete' }
    yield { type:'activity', id:'command', tool:'codex.commandExecution', label:'Command running', rawCommand:'npm test', status:'running' }
    yield { type: 'text', text: 'Checking the tests.\n\n', itemId: 'progress', replace: true }
    yield { type: 'activity', id: 'verify', tool: 'codex.commandExecution', label: 'npm run verify', status: 'complete' }
    yield { type: 'text', text: 'Tests passed.\n\n', itemId: 'final' }
    options?.nativeCodex?.finalText?.('Checking the tests.\n\nRunning a verification.\n\nTests passed.')
    yield { type: 'done' }
  } }
  const chat = new ChatController({ provider: async () => provider, nativeExecution: () => true,
    prepareNative: async () => ({ cwd: '/fixture', writableRoots: [], context: { attachments: [], repositoryText: '', sources: [] } }), phase: () => {}, changed: () => {} })
  try {
    expect(chat.send({ text: 'Check the tests.' }).ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages.at(-1)?.status).toBe('complete'))
    const reply = chat.current().messages.at(-1)
    expect(reply?.execution?.activities.find(a=>a.id==='command')).toMatchObject({label:'npm test',rawCommand:'npm test',status:'complete'})
    expect(reply?.content).toBe('Checking the tests.\n\nRunning a verification.\n\nTests passed.')
    expect(reply?.execution?.timeline?.filter(event => event.kind === 'text' || event.kind === 'activity')).toMatchObject([
      { kind: 'text', text: 'Checking the tests.\n\n' },
      { kind: 'activity', activityId: 'command' },
      { kind: 'text', text: 'Running a verification.\n\n' },
      { kind: 'activity', activityId: 'verify' },
      { kind: 'text', text: 'Tests passed.\n\n' },
    ])
  } finally { chat.dispose() }
})

it.each([true, false])('persists artifact boundaries through the shared stream recorder (native: %s)', async native => {
  const directory = await mkdtemp(join(tmpdir(), 'athena-artifact-order-'))
  const storage = new ConversationRepository(directory)
  const artifact = { id: randomUUID(), name: 'Generated image.png', mimeType: 'image/png', storageKey: 'image.png', createdAt: 1, size: 68 }
  const activity = { type: 'activity' as const, id: 'first', tool: 'execute_command', label: 'prepare assets' }
  const provider: AIProvider = { nativeCodex: native, testConnection: async () => true, async *streamMessage() {
    yield { type: 'text', text: 'Preparing images.' }
    yield { ...activity, status: 'running' }
    yield { type: 'artifact', artifact }
    yield { type: 'activity', id: 'generated', tool: 'generate_image', label: 'Generated image', artifactId: artifact.id, status: 'complete' }
    yield { type: 'activity', id: 'next', tool: 'read_file', label: 'Check output', status: 'complete' }
    yield { ...activity, status: 'complete' }
    yield { type: 'artifact', artifact }
    yield { type: 'text', text: 'Finished.' }
    yield { type: 'done' }
  } }
  const chat = new ChatController({ provider: async () => provider, nativeExecution: () => native,
    prepareNative: async () => ({ cwd: '/fixture', writableRoots: [], context: { attachments: [], repositoryText: '', sources: [] } }),
    phase: () => {}, changed: () => {} }, storage)
  try {
    expect(chat.send({ text: 'Generate a preview.' }).ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages.at(-1)?.status).toBe('complete'))
    const reply = chat.current().messages.at(-1)!
    expect(reply.artifacts).toEqual([artifact])
    expect(reply.execution?.timeline?.filter(event => ['text', 'activity', 'artifact'].includes(event.kind))).toMatchObject([
      { kind: 'text', text: 'Preparing images.' }, { kind: 'activity', activityId: 'first' }, { kind: 'activity', activityId: 'generated' },
      { kind: 'artifact', artifactId: artifact.id }, { kind: 'activity', activityId: 'next' }, { kind: 'text', text: 'Finished.' },
    ])
    expect(storage.load()?.sessions.find(session => session.id === chat.current().id)?.messages.at(-1)?.execution?.timeline)
      .toEqual(reply.execution?.timeline)
  } finally {
    chat.dispose()
    await rm(directory, { recursive: true, force: true })
  }
})

it('records asynchronous media job progress and output around the operations that followed each', async () => {
  let finishMedia!: () => void
  const media: Pick<MediaService, 'intent' | 'recover' | 'create' | 'dispose'> = {
    intent: () => undefined, recover: () => {}, dispose: () => {},
    create(host, session, request) {
      const now = Date.now()
      const job: ChatMessage = { id: randomUUID(), role: 'assistant', content: 'Rendering video.', status: 'complete', createdAt: now,
        mediaJob: { ...request, status: 'processing', selected: 'fixture', started: now, updated: now, attempted: [] } }
      session.messages.push(job)
      host.persist(session, job)
      finishMedia = () => {
        job.mediaJob!.status = 'ready'
        job.artifacts = [{ id: randomUUID(), name: 'Preview.webm', mimeType: 'video/webm', storageKey: 'preview.webm', size: 42, createdAt: Date.now() }]
        host.persist(session, job)
      }
      return job
    },
  }
  const provider: AIProvider = { testConnection: async () => true, async *streamMessage(messages, options) {
    yield { type: 'activity', id: 'start', tool: 'generate_media', label: 'Generate a video', status: 'running' }
    const session = chat.current()
    const tool = chat.mediaTools(session, messages.findLast(message => message.role === 'user')!)!
    await tool.execute('generate_media', { operation: 'video', prompt: 'Render a preview' }, options!.signal!)
    yield { type: 'activity', id: 'middle', tool: 'execute_command', label: 'check captions', status: 'complete' }
    finishMedia()
    yield { type: 'activity', id: 'last', tool: 'execute_command', label: 'verify export', status: 'complete' }
    yield { type: 'done' }
  } }
  const chat = new ChatController({ provider: async () => provider, phase: () => {}, changed: () => {} })
  vi.spyOn(chat, 'approve').mockResolvedValue(true)
  chat.attachMedia(media as MediaService)
  try {
    expect(chat.send({ text: 'Prepare a preview.' }).ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages[1].status).toBe('complete'))
    const [, parent, job] = chat.current().messages
    expect(parent.artifacts).toBeUndefined()
    expect(parent.execution?.timeline).toMatchObject([
      { kind: 'activity', activityId: 'start' }, { kind: 'media-job', mediaMessageId: job.id },
      { kind: 'activity', activityId: 'middle' }, { kind: 'artifact', mediaMessageId: job.id, artifactId: job.artifacts![0].id },
      { kind: 'activity', activityId: 'last' },
    ])
  } finally { chat.dispose() }
})

it('restores old Codex turns from native item order and retains intact timeline IDs on refresh', async () => {
  const turn = (id: string): Turn => ({ id, rootTurnId: null, items: [], itemsView: 'notLoaded', status: 'completed', error: null, startedAt: 1, completedAt: 4, durationMs: 3000 })
  const entry = (item: ThreadItemEntry['item'], index: number, turnId = 'older'): ThreadItemEntry => ({ turnId, item, startedAtMs: index * 1000, completedAtMs: index * 1000 })
  const text = (id: string, value: string): ThreadItemEntry['item'] => ({ type: 'agentMessage', id, text: value, phase: null, moderation: null, memoryCitation: null, delivery: null, questions: null })
  const items = [entry(text('progress', 'Checking the project.'), 1),
    entry({ type: 'imageView', id: 'image', path: 'preview.png' }, 2), entry(text('final', 'The preview is ready.'), 3)]
  const nativeHistory = vi.fn(async () => [{ turn: turn('recent'), items: [entry(text('one', 'Already saved.'), 1, 'recent')] }, { turn: turn('older'), items }])
  const chat = new ChatController({ provider: async () => { throw new Error('History must not start a turn') }, nativeExecution: () => true, nativeHistory, phase: () => {}, changed: () => {} })
  try {
    const session = chat.current()
    session.nativeCodex = { threadId: 'thread', cwd: '/fixture', account: 'fixture' }
    session.messages = [
      { id: randomUUID(), nativeTurnId: 'older', role: 'assistant', status: 'complete', createdAt: 1000, content: 'Checking the project.\n\nThe preview is ready.', execution: {
        startedAt: 1000, updatedAt: 4000, status: 'complete', activities: [{ id: 'image', tool: 'codex.imageView', label: 'preview.png', startedAt: 2000, status: 'complete', summary: 'Saved receipt' }],
      } },
      { id: randomUUID(), nativeTurnId: 'recent', role: 'assistant', status: 'complete', createdAt: 1000, content: 'Already saved.', execution: {
        startedAt: 1000, updatedAt: 1000, status: 'complete', activities: [], timeline: [{ id: 'saved-id', kind: 'text', createdAt: 1000, text: 'Already saved.' }],
      } },
    ]
    await chat.refreshNativeHistory()
    expect(session.messages[0].execution?.timeline).toMatchObject([
      { kind: 'text', text: 'Checking the project.\n\n' }, { kind: 'activity', activityId: 'image' }, { kind: 'text', text: 'The preview is ready.\n\n' },
    ])
    expect(session.messages[0].execution?.activities).toMatchObject([{ id: 'image', summary: 'Saved receipt' }])
    expect(session.messages[1].execution?.timeline).toMatchObject([{ id: 'saved-id', kind: 'text' }])
  } finally { chat.dispose() }
})

it('recovers a missing image on history refresh without generating or saving it twice', async () => {
  const item: ThreadItemEntry['item'] = {
    type:'imageGeneration', id:'image', status:'completed', failure:null, revisedPrompt:null, generationId:null,
    result:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMZkAAAAASUVORK5CYII=',
  }
  const turn: Turn = {id:'old',rootTurnId:null,items:[],itemsView:'notLoaded',status:'completed',error:null,startedAt:1,completedAt:4,durationMs:3000}
  const nativeHistory = vi.fn(async () => [{turn,items:[{turnId:turn.id,item,startedAtMs:2000,completedAtMs:3000}]}])
  const artifact = {id:'saved-image',name:'Generated image.png',mimeType:'image/png',size:68,createdAt:1,storageKey:'fixture.png'}
  const storeArtifact = vi.fn(async () => artifact)
  const provider = vi.fn(async () => { throw new Error('History must not start a turn') })
  const chat = new ChatController({provider,nativeExecution:()=>true,nativeHistory,storeArtifact,phase:()=>{},changed:()=>{}})
  const clock = vi.spyOn(Date, 'now')
  try {
    const session = chat.current()
    session.nativeCodex = {threadId:'thread',cwd:'/fixture',account:'fixture'}
    session.messages = [{id:randomUUID(),nativeTurnId:turn.id,role:'assistant',status:'complete',createdAt:1000,content:'',execution:{
      startedAt:1000,updatedAt:4000,status:'complete',
      activities:[{id:'image',tool:'codex.imageGeneration',label:'Image generation',startedAt:2000,status:'complete'}],
      timeline:[{id:'existing-activity',kind:'activity',activityId:'image',createdAt:2000}],
    }}]
    await chat.refreshNativeHistory()
    clock.mockReturnValue(Date.now()+11_000)
    await chat.refreshNativeHistory()
    const reply = session.messages[0]
    expect(reply.artifacts).toEqual([artifact])
    expect(reply.execution?.activities[0]).toMatchObject({id:'image',artifactId:artifact.id,status:'complete'})
    expect(reply.execution?.timeline?.[0]?.id).toBe('existing-activity')
    expect(nativeHistory).toHaveBeenCalledTimes(2)
    expect(storeArtifact).toHaveBeenCalledOnce()
    expect(provider).not.toHaveBeenCalled()
  } finally { clock.mockRestore(); chat.dispose() }
})

it('attaches a linked native video in a live reply and recovers an older video once', async () => {
  const cwd = await mkdtemp(join(await realpath(tmpdir()), 'athena-codex-video-history-'))
  const video = Buffer.from('000000186674797069736f6d0000020069736f6d6d703432','hex')
  const liveName = 'Green Waterfalls.mp4', oldName = 'Previous Waterfalls.mp4'
  const turn: Turn = {id:'older-video',rootTurnId:null,items:[],itemsView:'notLoaded',status:'completed',error:null,startedAt:1,completedAt:4,durationMs:3000}
  const oldText = `[Download video](<${join(cwd, oldName)}>)`
  const content = `[Download video](<${join(cwd, liveName)}>)`
  const nativeHistory = vi.fn(async () => [{turn,items:[{turnId:turn.id,startedAtMs:2000,completedAtMs:3000,item:{
    type:'agentMessage' as const,id:'older-text',text:oldText,phase:'final_answer' as const,moderation:null,memoryCitation:null,delivery:null,questions:null,
  }}]}])
  const storeArtifact = vi.fn<NonNullable<StreamOptions['storeArtifact']>>(async input => ({
    id:randomUUID(),name:input.name,mimeType:input.mimeType,storageKey:'fixture.mp4',createdAt:1,size:input.bytes.length,
  }))
  const provider: AIProvider = {nativeCodex:true,testConnection:async()=>true,async *streamMessage() {
    yield {type:'text',text:content}
    yield {type:'done'}
  }}
  const chat = new ChatController({
    provider:async()=>provider,nativeExecution:()=>true,nativeHistory,storeArtifact,codexVideoRoots:async()=>[cwd],phase:()=>{},changed:()=>{},
    prepareNative:async()=>({cwd,writableRoots:[cwd],context:{attachments:[],repositoryText:'',sources:[]}}),
  })
  const clock = vi.spyOn(Date,'now')
  try {
    await Promise.all([writeFile(join(cwd,liveName),video),writeFile(join(cwd,oldName),video)])
    expect(chat.send({text:'Generate a video'}).ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages.at(-1)?.artifacts).toMatchObject([{name:liveName,mimeType:'video/mp4'}]))
    const session = chat.current()
    session.nativeCodex = {threadId:'thread',cwd,account:'fixture'}
    session.messages.unshift({id:randomUUID(),nativeTurnId:turn.id,role:'assistant',status:'complete',createdAt:1000,content:oldText})
    await chat.refreshNativeHistory()
    expect(session.messages[0].artifacts).toMatchObject([{name:oldName,mimeType:'video/mp4'}])
    clock.mockReturnValue(Date.now()+11_000)
    await chat.refreshNativeHistory()
    expect(session.messages[0].artifacts).toHaveLength(1)
    expect(storeArtifact).toHaveBeenCalledTimes(2)
  } finally {
    clock.mockRestore()
    chat.dispose()
    await rm(cwd,{recursive:true,force:true})
  }
})

it('returns an unsubmitted oversized native message to the composer for editing and retry', async () => {
  const seen: string[][] = []
  const provider: AIProvider = { nativeCodex: true, testConnection: async () => true, async *streamMessage(messages) {
    const user = messages.findLast(message => message.role === 'user')!
    seen.push((user.attachments ?? []).map(attachment => attachment.id))
    if (seen.length === 1) throw new ChatError('This message is too large to send to Codex.', 'codex-input-size')
    yield { type: 'done' }
  } }
  const chat = new ChatController({ provider: async () => provider, nativeExecution: () => true,
    prepareNative: async () => ({ cwd: '/fixture', writableRoots: [], context: { attachments: [], sources: [], repositoryText: '' } }), phase: () => {}, changed: () => {} })
  try {
    const id = chat.current().id
    const image = { id: randomUUID(), name: 'chart.png', size: 100, characters: 0, kind: 'image' as const, mime: 'image/png' }
    const paste = { id: randomUUID(), name: 'Pasted.md', size: 100, characters: 100, kind: 'text' as const, mime: 'text/plain', origin: 'paste' as const }
    chat.addAttachments(id, [image, paste])
    expect(chat.send({ text: 'Inspect these attachments.' }).ok).toBe(true)
    await vi.waitFor(() => expect(chat.snapshot().draft).toBe('Inspect these attachments.'))
    expect(chat.snapshot()).toMatchObject({ attachments: [image, paste], messages: [], error: expect.stringContaining('too large') })
    chat.current().attachments = [paste]
    expect(chat.send({ text: 'Read the notes only.' }).ok).toBe(true)
    await vi.waitFor(() => expect(chat.current().messages.at(-1)?.status).toBe('complete'))
    expect(chat.current().messages.filter(message => message.role === 'user')).toHaveLength(1)
    expect(seen).toEqual([[image.id, paste.id], [paste.id]])
  } finally { chat.dispose() }
})

it('resumes an interrupted native task as new input on its existing thread with the newly selected model',async()=>{
  const calls:Array<{ids:string[];model:string;thread?:string;finish():void}>=[]
  const hooks={provider:async():Promise<AIProvider>=>{
    const model=chat.current().config.model!
    return {nativeAgent:true,nativeCodex:true,modelId:model,testConnection:async()=>true,async *streamMessage(messages,options){
      const host=options!.nativeCodex!,user=messages.findLast(m=>m.role==='user')!
      host.persist({threadId:'same-thread',cwd:'/fixture',account:'fixture',model,turnId:`turn-${calls.length+1}`,lastMessageId:user.id,submission:'accepted'})
      await new Promise<void>(finish=>{
        calls.push({ids:messages.filter(m=>m.role==='user').map(m=>m.id),model,thread:host.state?.threadId,finish})
        options!.signal!.addEventListener('abort',()=>finish(),{once:true})
      })
      options!.signal!.throwIfAborted()
      yield {type:'text',text:'Continued'};yield {type:'done'}
    }} satisfies AIProvider
  },nativeExecution:()=>true,prepareNative:async()=>({cwd:'/fixture',writableRoots:['/fixture'],context:{attachments:[],repositoryText:'',sources:[]}}),phase:()=>{},changed:()=>{}}
  const chat:ChatController=new ChatController(hooks)
  try{
    chat.current().config.model='gpt-6.2-astra'
    chat.send({text:'Complete the fixture task'})
    await vi.waitFor(()=>expect(calls).toHaveLength(1))
    chat.stop()
    await vi.waitFor(()=>expect(chat.current().messages.at(-1)?.status).toBe('stopped'))
    chat.current().config.model='gpt-6-astra'
    expect(chat.retry().ok).toBe(true)
    await vi.waitFor(()=>expect(calls).toHaveLength(2))
    expect(calls[1]).toMatchObject({model:'gpt-6-astra',thread:'same-thread'})
    expect(calls[1].ids).toHaveLength(2)
    expect(calls[1].ids[0]).toBe(calls[0].ids[0])
    expect(calls[1].ids[1]).not.toBe(calls[0].ids[0])
    expect(chat.current().messages.some(m=>m.status==='stopped')).toBe(true)
    calls[1].finish()
    await vi.waitFor(()=>expect(chat.current().messages.at(-1)?.status).toBe('complete'))
  }finally{calls.forEach(c=>c.finish());chat.dispose()}
})

it('bypasses Athena preparation and continuation, keeps concurrent native conversations independent, and persists native identity',async()=>{
  const prepared=vi.fn(),callbacks=new Map<string,{options:StreamOptions;finish():void}>()
  const provider:AIProvider={nativeAgent:true,nativeCodex:true,modelId:'gpt-6-astra',testConnection:async()=>true,async *streamMessage(_m,options):AsyncIterable<AIChunk>{
    const id=options!.conversationId!
    options!.nativeCodex!.persist({threadId:`native-${id}`,cwd:'/fixture',account:'fixture',submission:'accepted'})
    await new Promise<void>(finish=>callbacks.set(id,{options:options!,finish}))
    yield {type:'text',text:`Completed ${id}`};yield {type:'done'}
  }}
  const directory=await mkdtemp(join(tmpdir(),'athena-native-controller-')),storage=new ConversationRepository(directory)
  const chat=new ChatController({provider:async()=>provider,nativeExecution:()=>true,prepare:prepared,prepareNative:async()=>({cwd:'/fixture',writableRoots:['/fixture'],context:{attachments:[],repositoryText:'',sources:[]}}),phase:()=>{},changed:()=>{},maxConcurrent:()=>3},storage)
  const media={recover:vi.fn(),dispose:vi.fn(),intent:vi.fn(()=> 'text-to-image')}
  chat.attachMedia(media as never)
  try{
    const first=chat.current().id;expect(chat.send({text:'one'}).ok).toBe(true)
    await vi.waitFor(()=>expect(callbacks.has(first)).toBe(true))
    chat.command({action:'create'});const second=chat.current().id
    expect(chat.send({text:'two'}).ok).toBe(true);await vi.waitFor(()=>expect(callbacks.has(second)).toBe(true))
    // Invoke from outside the execution's async context, like shared RPC notifications.
    const approval=callbacks.get(first)!.options.requestApproval!('Codex approval','fixture command',new AbortController().signal)
    await vi.waitFor(()=>expect(chat.getSession(first)!.messages.at(-1)!.execution!.approval).toBeTruthy())
    const request=chat.getSession(first)!.messages.at(-1)!.execution!.approval!
    expect(chat.getSession(second)!.messages.at(-1)!.execution!.approval).toBeUndefined()
    expect(chat.command({action:'agent-approval',id:first,approvalId:request.id,allow:false}).ok).toBe(true)
    expect(await approval).toBe(false)
    callbacks.get(first)!.finish();await vi.waitFor(()=>expect(chat.getSession(first)!.messages.at(-1)!.status).toBe('complete'))
    expect(chat.getSession(second)!.messages.at(-1)!.status).toBe('streaming')
    callbacks.get(second)!.finish();await vi.waitFor(()=>expect(chat.getSession(second)!.messages.at(-1)!.status).toBe('complete'))
    expect(prepared).not.toHaveBeenCalled();expect(media.intent).not.toHaveBeenCalled()
    expect(chat.getSession(first)!.messages.at(-1)!.execution?.taskCheckpoint).toBeUndefined()
    expect(callbacks.get(first)!.options.continuation).toBeUndefined()
    expect(callbacks.get(first)!.options.context?.projectTools).toBeUndefined()
    expect(storage.load().sessions.find(s=>s.id===first)?.nativeCodex?.threadId).toBe(`native-${first}`)
  }finally{chat.dispose()}
})

it('freezes native access at submission, preserves active approvals, and isolates next-turn settings across restart',async()=>{
  const calls:Array<{id:string;options:StreamOptions;finish():void}>=[]
  let prepare!:()=>void
  const prepared=new Promise<void>(resolve=>{prepare=resolve})
  const provider:AIProvider={nativeAgent:true,nativeCodex:true,modelId:'gpt-6-astra',testConnection:async()=>true,async *streamMessage(_m,options){
    await new Promise<void>(finish=>calls.push({id:options!.conversationId!,options:options!,finish}))
    yield {type:'done'}
  }}
  const repository=new ConversationRepository(await mkdtemp(join(tmpdir(),'athena-codex-access-')))
  const hooks={provider:async()=>provider,nativeExecution:()=>true,prepareNative:async()=>{await prepared;return {cwd:'/fixture',writableRoots:['/fixture'],context:{attachments:[],repositoryText:'',sources:[]}}},phase:()=>{},changed:()=>{},maxConcurrent:()=>3}
  const chat=new ChatController(hooks,repository)
  try{
    const first=chat.current().id
    chat.command({action:'agent-mode',id:first,mode:'ask'})
    expect(chat.send({text:'first'}).ok).toBe(true)
    // Change while provider setup is pending, before the stream even begins.
    expect(chat.command({action:'agent-mode',id:first,mode:'full-access'}).ok).toBe(false)
    expect(chat.command({action:'agent-mode',id:first,mode:'full-access',confirmed:true}).ok).toBe(true)
    prepare();await vi.waitFor(()=>expect(calls).toHaveLength(1))
    expect(calls[0].options.permissionMode).toBe('ask')
    expect(calls[0].options.signal!.aborted).toBe(false)
    const approval=calls[0].options.requestApproval!('Native approval','fixture',calls[0].options.signal!)
    await vi.waitFor(()=>expect(chat.getSession(first)!.messages.at(-1)?.execution?.approval).toBeTruthy())
    const approvalId=chat.getSession(first)!.messages.at(-1)!.execution!.approval!.id
    chat.command({action:'agent-mode',id:first,mode:'read-only'})
    expect(chat.getSession(first)!.messages.at(-1)!.execution!.approval!.id).toBe(approvalId)
    expect(chat.command({action:'agent-approval',id:first,approvalId,allow:true}).ok).toBe(true)
    expect(await approval).toBe(true)
    chat.command({action:'agent-mode',id:first,mode:'full-access'})
    chat.command({action:'create'});const second=chat.current().id
    expect(chat.current().config.codexFullAccessConfirmed).toBeUndefined()
    expect(chat.current().config.agentMode).toBe('ask')
    chat.command({action:'agent-mode',id:second,mode:'read-only'});chat.send({text:'second'})
    await vi.waitFor(()=>expect(calls).toHaveLength(2))
    expect(calls[1].options.permissionMode).toBe('read-only')
    calls[0].finish();await vi.waitFor(()=>expect(chat.getSession(first)!.messages.at(-1)!.status).toBe('complete'))
    chat.command({action:'switch',id:first});chat.send({text:'next turn'})
    await vi.waitFor(()=>expect(calls).toHaveLength(3))
    expect(calls[2].options.permissionMode).toBe('full-access')
    expect(calls[2].options.nativeCodex!.fullAccessConfirmed).toBe(true)
    expect(calls[1].options.signal!.aborted).toBe(false)
    calls[1].finish();calls[2].finish()
    await vi.waitFor(()=>expect(chat.getSession(first)!.messages.at(-1)!.status).toBe('complete'))
    chat.dispose()
    const restored=new ChatController(hooks,repository)
    try{
      expect(restored.getSession(first)!.config).toMatchObject({agentMode:'full-access',codexFullAccessConfirmed:true})
      expect(restored.getSession(second)!.config.agentMode).toBe('read-only')
      expect(restored.getSession(second)!.config.codexFullAccessConfirmed).toBeUndefined()
    }finally{restored.dispose()}
  }finally{prepare();calls.forEach(c=>c.finish());chat.dispose()}
})

it('queues a follow-up on a provider without steering and delivers it once in its original chat', async () => {
  const prompts: string[] = []
  let finish!: () => void
  const wait = new Promise<void>(resolve => { finish = resolve })
  const provider: AIProvider = {testConnection:async () => true, async *streamMessage(messages) {
    prompts.push(messages.findLast(m => m.role === 'user')!.content)
    if (prompts.length === 1) await wait
    yield {type:'text',text:'Done'}
    yield {type:'done'}
  }}
  const chat = new ChatController({provider:async () => provider,phase:() => {},changed:() => {}})
  try {
    const id = chat.current().id
    chat.send({text:'First request'})
    await vi.waitFor(() => expect(prompts).toHaveLength(1))
    const reply = chat.current().messages.at(-1)!
    const command = {action:'turn-input' as const,id,executionId:reply.id,inputId:randomUUID(),text:'Follow-up for the original chat'}
    expect(await chat.turnInput(command)).toEqual({ok:true})
    expect((await chat.turnInput(command)).ok).toBe(true)
    expect(reply.execution?.timeline?.filter(event => event.delivery === 'queued')).toHaveLength(1)
    chat.command({action:'create'})
    finish()
    await vi.waitFor(() => expect(prompts).toEqual(['First request',command.text]))
    expect(chat.current().messages).toHaveLength(0)
    expect(reply.execution?.timeline?.filter(event => event.delivery === 'continued')).toHaveLength(1)
    expect((await chat.turnInput({...command,inputId:randomUUID()})).ok).toBe(false)
  } finally { finish(); chat.dispose() }
})

it('steers the existing native turn once when an earlier progress segment asks for a choice', async () => {
  const prompt = 'The fixture is ready. Which color should I use?\n- Amber\n- Indigo\n\n'
  let finish!: () => void
  const hold = new Promise<void>(resolve => { finish = resolve })
  const steer = vi.fn(async () => {})
  const provider: AIProvider = { nativeCodex:true, testConnection:async () => true, async *streamMessage(_messages, options) {
    options?.nativeCodex?.ready?.(steer)
    yield {type:'text',itemId:'prompt',text:prompt}
    yield {type:'activity',id:'check',tool:'codex.commandExecution',label:'Run fixture',status:'running'}
    yield {type:'text',itemId:'progress',text:'The verification is still running.'}
    await hold
    yield {type:'done'}
  } }
  const chat = new ChatController({provider:async () => provider,nativeExecution:() => true,
    prepareNative:async () => ({cwd:'/fixture',writableRoots:[],context:{attachments:[],repositoryText:'',sources:[]}}),
    changed:() => {},phase:() => {}})
  try {
    expect(chat.send({text:'Check the fixture'}).ok).toBe(true)
    const session = chat.current()
    const reply = session.messages.at(-1)!
    await vi.waitFor(() => expect(reply.content).toContain('still running'))
    const command = {action:'turn-input' as const,id:session.id,executionId:reply.id,inputId:randomUUID(),text:'Indigo',choicePrompt:prompt}
    expect((await chat.turnInput(command)).ok).toBe(true)
    expect((await chat.turnInput({...command,inputId:randomUUID()})).ok).toBe(false)
    expect(steer).toHaveBeenCalledExactlyOnceWith('Indigo',command.inputId)
    expect(reply.status).toBe('streaming')
    expect(reply.execution?.timeline?.find(event => event.id === command.inputId)).toMatchObject({ delivery:'accepted', text:'Indigo' })
  } finally { finish(); chat.dispose() }
})

it.each(['completed','stopped'] as const)('keeps staged files scoped to a native turn that %s', async outcome => {
  let finish!: () => void
  const hold = new Promise<void>(resolve => { finish = resolve })
  const steer = vi.fn(async () => {})
  const prompts: ChatMessage[] = []
  const provider: AIProvider = { nativeCodex:true, testConnection:async () => true, async *streamMessage(messages, options) {
    prompts.push(messages.findLast(m => m.role === 'user')!)
    options?.nativeCodex?.ready?.(steer)
    await hold
    yield {type:'text',text:'Ready.'}
    yield {type:'done'}
  }}
  const chat = new ChatController({provider:async () => provider,nativeExecution:() => true,
    prepareNative:async () => ({cwd:'/fixture',writableRoots:[],context:{attachments:[],repositoryText:'',sources:[]}}),
    changed:() => {},phase:() => {}})
  try {
    const session = chat.current()
    expect(chat.send({text:'First request'}).ok).toBe(true)
    await vi.waitFor(() => expect(prompts).toHaveLength(1))
    const reply = session.messages.at(-1)!
    const files = [{id:randomUUID(),name:'reference.png',size:42,kind:'image' as const,mime:'image/png',characters:0},
      {id:randomUUID(),name:'notes.txt',size:24,kind:'text' as const,mime:'text/plain',characters:24}]
    chat.addAttachments(session.id, files)
    const command = {action:'turn-input' as const,id:session.id,executionId:reply.id,inputId:randomUUID(),text:'Review both references',attachmentIds:files.map(file => file.id)}
    expect((await chat.turnInput({...command,attachmentIds:[randomUUID()]})).ok).toBe(false)
    expect(session.attachments).toEqual(files)
    expect((await chat.turnInput(command)).ok).toBe(true)
    expect((await chat.turnInput(command)).ok).toBe(true)
    expect(session.attachments).toEqual([])
    expect(reply.execution?.timeline?.filter(e => e.kind === 'user-input')).toHaveLength(1)
    expect(steer).not.toHaveBeenCalled()
    if (outcome === 'stopped') {
      chat.stop()
      expect(reply.execution?.timeline?.find(e => e.id === command.inputId)).toMatchObject({delivery:'unsent',attachments:files})
      expect(chat.command({action:'restore-turn-input',id:session.id,inputId:command.inputId}).ok).toBe(true)
      expect(chat.command({action:'restore-turn-input',id:session.id,inputId:command.inputId}).ok).toBe(false)
      expect(session.attachments).toEqual(files)
      expect(session.draft).toBe(command.text)
    } else {
      chat.command({action:'create'})
      finish()
      await vi.waitFor(() => expect(prompts.at(-1)).toMatchObject({content:command.text,attachments:files}))
      expect(chat.current().id).not.toBe(session.id)
      expect(chat.current().attachments).toEqual([])
    }
  } finally { finish(); chat.dispose() }
})

it('validates each native question and stores acknowledgment with secret answers masked', async () => {
  let host!: NonNullable<StreamOptions['nativeCodex']>
  const received = vi.fn()
  const provider: AIProvider = { nativeCodex:true,testConnection:async () => true,async *streamMessage(_messages,options) {
    host = options!.nativeCodex!
    const answers = await host.requestUserInput({
      requestId:'request',threadId:'thread',turnId:'turn',itemId:'item',isBlocking:true,questions:[
        {id:'format',question:'Which format?',isSecret:false,isOther:false,options:[{label:'Compact',description:''}]},
        {id:'secret',question:'What is the private value?',isSecret:true,options:null},
      ],
    },options!.signal!)
    received(answers)
    host.questionResolved!('thread','request')
    yield {type:'done'}
  }}
  const chat = new ChatController({provider:async () => provider,nativeExecution:() => true,
    prepareNative:async () => ({cwd:'/fixture',writableRoots:[],context:{attachments:[],repositoryText:'',sources:[]}}),changed:() => {},phase:() => {}})
  try {
    chat.send({text:'Ask for my preferences'})
    const session = chat.current(), reply = session.messages.at(-1)!
    await vi.waitFor(() => expect(reply.nativeCodexQuestion).toBeDefined())
    const event = reply.execution!.timeline!.find(e => e.question)!
    const answer = {action:'codex-answer',id:session.id,eventId:event.id,requestId:'request',answers:{format:{answers:['Compact']},secret:{answers:['private-example']}}}
    expect(chat.command({...answer,answers:{format:{answers:['Invalid']}}}).ok).toBe(false)
    expect(chat.command(answer).ok).toBe(true)
    expect(event.question?.status).toBe('submitted')
    expect(chat.command(answer).ok).toBe(false)
    await vi.waitFor(() => expect(reply.status).toBe('complete'))
    expect(received).toHaveBeenCalledExactlyOnceWith(answer.answers)
    expect(event.question).toMatchObject({status:'answered',answers:{format:{answers:['Compact']},secret:{answers:['••••']}}})
    expect(JSON.stringify(chat.snapshot())).not.toContain('private-example')
  } finally { chat.dispose() }
})

it('queues a desktop follow-up until a compatible native turn and keeps the original task running', async () => {
  let finish!: () => void
  const running = new Promise<void>(resolve => { finish = resolve })
  const prompts: string[] = [], steer = vi.fn()
  const provider: AIProvider = {nativeCodex:true,testConnection:async()=>true,async *streamMessage(messages,options) {
    prompts.push(messages.findLast(m=>m.role==='user')!.content)
    options?.nativeCodex?.ready?.(steer,false)
    if (prompts.length === 1) await running
    yield {type:'done'}
  }}
  const chat = new ChatController({
    provider:async()=>provider,nativeExecution:()=>true,requiresChatComputer:(_session,text)=>text.includes('Jira'),
    prepareNative:async()=>({cwd:'/fixture',writableRoots:[],context:{attachments:[],repositoryText:'',sources:[]}}),
    changed:()=>{},phase:()=>{},
  })
  try {
    chat.send({text:'Check the code.'})
    await vi.waitFor(()=>expect(prompts).toHaveLength(1))
    const session=chat.current(), reply=session.messages.at(-1)!
    const input={action:'turn-input' as const,id:session.id,executionId:reply.id,inputId:randomUUID(),text:'Then open Jira.'}
    expect((await chat.turnInput(input)).ok).toBe(true)
    expect((await chat.turnInput(input)).ok).toBe(true)
    expect(reply.status).toBe('streaming')
    expect(reply.execution?.timeline?.filter(e=>e.delivery==='queued')).toHaveLength(1)
    expect(steer).not.toHaveBeenCalled()
    finish()
    await vi.waitFor(()=>expect(prompts).toEqual(['Check the code.',input.text]))
    expect(session.messages.filter(message=>message.queuedFrom===reply.id)).toHaveLength(1)
  } finally { finish();chat.dispose() }
})

it.each(['completed','provider-failed'] as const)('continues only a successful native turn with an Athena browser checkpoint (%s)',async outcome=>{
  const nativeStarts:string[]=[]
  const provider:AIProvider={nativeCodex:true,modelId:'fixture',testConnection:async()=>true,async *streamMessage(messages,options){
    const user=messages.findLast(m=>m.role==='user')!
    nativeStarts.push(user.id)
    const number=nativeStarts.length
    options!.nativeCodex!.persist({threadId:'same-thread',turnId:'turn-'+number,cwd:'/fixture',account:'fixture',lastMessageId:user.id,submission:'completed'})
    if(number===1){
      chat.recordBrowserLimit({used:16,maximum:16,pending:'browser inspect',pendingKey:'fixture',objective:'Inspect the existing tab',
        engine:'test',target:'chrome',pin:'test',attempt:0,mutations:[],safe:true})
      if(outcome==='provider-failed')throw new ChatError('Provider quota exhausted')
    }
    yield {type:'done'}
  }}
  const chat=new ChatController({provider:async()=>provider,nativeExecution:()=>true,prepareNative:async()=>({cwd:'/fixture',writableRoots:[],context:{attachments:[],sources:[],repositoryText:''}}),phase:()=>{},changed:()=>{}})
  try{
    chat.send({text:'Inspect the current tab'})
    await vi.waitFor(()=>expect(chat.current().messages.at(-1)?.status).toBe(outcome==='completed'?'complete':'error'))
    const messages=chat.current().messages
    expect(nativeStarts).toHaveLength(outcome==='completed'?2:1)
    expect(messages[1].status).toBe(outcome==='completed'?'stopped':'error')
    if(outcome==='completed'){
      expect(messages[2]).toMatchObject({queuedFrom:messages[1].id,id:messages[1].execution?.browserCheckpoint?.nextMessageId})
      expect(messages.at(-1)?.nativeTurnId).toBe('turn-2')
    }
  }finally{chat.dispose()}
})
