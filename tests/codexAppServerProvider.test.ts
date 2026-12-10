// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { AIChunk, ChatMessage } from '../shared/chat'
import type { NativeCodexThread } from '../shared/codex'
import type { StreamOptions } from '../electron/main/ai/AIProvider'
import { CodexAppServerProvider, nativeCodexPolicy, nativeItemActivity, preflightCodexTurn } from '../electron/main/ai/CodexAppServerProvider'
import { codexRequest, type CodexCLIService, type RpcReply } from '../electron/main/ai/codexCLIService'
import type { ThreadItemEntry } from '../electron/main/ai/codexProtocol/v2/ThreadItemEntry'
import type { TurnStartParams } from '../electron/main/ai/codexProtocol/v2/TurnStartParams'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ArtifactService } from '../electron/main/ai/artifactService'
import { importCodexImage } from '../electron/main/ai/codexImages'
const messages:ChatMessage[]=[{id:'u1',role:'user',content:'Inspect the fixture.',status:'complete',createdAt:1}]
function fixture(state?:NativeCodexThread){
  const listeners=new Set<(e:RpcReply)=>void>(),requests=new Set<(e:RpcReply)=>void>()
  const emit=(e:RpcReply)=>listeners.forEach(l=>l(e))
  const rpc={isClosed:false,request:vi.fn(async(method:string,_params:unknown):Promise<unknown>=>{
    if(method==='mcpServerStatus/list')return {data:[]}
    if(method==='thread/read')return {thread:{status:{type:'idle'}}}
    if(method==='thread/start'||method==='thread/resume')return {thread:{id:'thread-1',status:{type:'idle'}},model:'gpt-6-astra',reasoningEffort:'high',modelProvider:'openai',cwd:'/fixture',sandbox:nativeCodexPolicy(options.permissionMode ?? 'ask',['/fixture']).sandboxPolicy,approvalPolicy:nativeCodexPolicy(options.permissionMode ?? 'ask',[]).approvalPolicy,instructionSources:['/fixture/AGENTS.md']}
    if(method==='turn/start'){setTimeout(()=>{emit({method:'item/agentMessage/delta',params:{threadId:'thread-1',turnId:'turn-1',itemId:'msg',delta:'Done'}});emit({method:'turn/completed',params:{threadId:'thread-1',turn:{id:'turn-1',status:'completed'}}})},150);return {turn:{id:'turn-1'}}}
    return {}
  }),respond:vi.fn(),rejectRequest:vi.fn(),onNotification:(l:(e:RpcReply)=>void)=>{listeners.add(l);return()=>listeners.delete(l)},onServerRequest:(l:(e:RpcReply)=>void)=>{requests.add(l);return()=>requests.delete(l)}}
  const connection={rpc,accountEmail:'fixture@example.com',accountId:'fixture',models:[{id:'gpt-6-astra',efforts:['high']}],close:vi.fn()}
  const service={assertChatScope:vi.fn(),connection:vi.fn(async()=>connection),account:vi.fn(async()=>({type:'chatgpt',email:'fixture@example.com'})),claimThread:vi.fn(()=>vi.fn()),items:vi.fn(async()=>[{turnId:'turn-1',item:{id:'msg',type:'agentMessage',text:'Done'}}]),itemPages:vi.fn(async function* (): AsyncIterable<ThreadItemEntry[]> {
    yield [{turnId:'turn-1',item:{id:'msg',type:'agentMessage',text:'Done',moderation:null,phase:null,memoryCitation:null,delivery:null,questions:null},startedAtMs:null,completedAtMs:null}]
  }),turns:vi.fn(async()=>({data:[{id:'turn-1',status:'completed',items:[]}]}))}
  const persist=vi.fn(),requestUserInput=vi.fn(async()=>({q:{answers:['yes']}}))
  const abort=new AbortController()
  const options:StreamOptions={signal:abort.signal,effort:'high',permissionMode:'workspace-auto',nativeCodex:{state,cwd:'/fixture',writableRoots:['/fixture'],persist,requestUserInput}}
  const provider=new CodexAppServerProvider(service as unknown as CodexCLIService,'gpt-6-astra','fixture@example.com')
  const collect=async()=>{const result:AIChunk[]=[];for await(const c of provider.streamMessage(messages,options))result.push(c);return result}
  return {provider,options,collect,emit,rpc,service,connection,persist,requests,abort,requestUserInput}
}
describe('native Codex execution ownership',()=>{
  it('isolates a coding-only turn without persisting a new computer-use denial', async () => {
    const f=fixture()
    await f.collect()
    expect(f.rpc.request).toHaveBeenCalledWith('mcpServerStatus/list',expect.objectContaining({serverName:'cua_repl'}))
    const start=f.rpc.request.mock.calls.find(([name])=>name==='turn/start')!
    expect(start[1]).not.toHaveProperty('disabledPluginIds')
  })
  it('publishes one image artifact for a completed native image and reports missing bytes honestly', async () => {
    const f = fixture()
    const image = { type: 'imageGeneration', id: 'image', status: 'completed', failure: null, revisedPrompt: null, generationId: null,
      result: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMZkAAAAASUVORK5CYII=' }
    const unavailable = { ...image, id: 'unavailable', result: '', fileId: 'unresolved-image-handle' }
    const artifact = { id: 'stored-image', name: 'Generated image.png', mimeType: 'image/png', size: 68, createdAt: 1, storageKey: 'fixture.png' }
    const store = vi.fn(async () => artifact)
    f.options.storeArtifact = store
    const original = f.rpc.request.getMockImplementation()!
    f.rpc.request.mockImplementation(async (method, params) => {
      if (method !== 'turn/start') return original(method, params)
      setTimeout(() => {
        for (const item of [image, image, unavailable]) {
          f.emit({method:'item/completed',params:{threadId:'thread-1',turnId:'turn-1',item}})
        }
        f.emit({method:'turn/completed',params:{threadId:'thread-1',turn:{id:'turn-1',status:'completed',items:[image]}}})
      }, 0)
      return {turn:{id:'turn-1'}}
    })
    const chunks = await f.collect()
    expect(store).toHaveBeenCalledExactlyOnceWith({
      name: 'Generated image.png', mimeType: 'image/png', bytes: Buffer.from(image.result, 'base64'), provider: 'codex-subscription',
    })
    expect(chunks).toContainEqual({type:'artifact',artifact})
    expect(chunks).toContainEqual(expect.objectContaining({type:'activity',id:'image',status:'complete',artifactId:artifact.id}))
    expect(chunks).toContainEqual(expect.objectContaining({type:'activity',id:'unavailable',status:'error'}))
    expect(chunks.at(-1)).toEqual({type:'done'})
  })
  it('copies a saved image only from the owning Codex image directory', async () => {
    const root = await mkdtemp(join(tmpdir(), 'athena-codex-images-'))
    vi.stubEnv('CODEX_HOME', root)
    try {
      const threadRoot = join(root, 'generated_images', 'thread-1')
      await mkdir(threadRoot, {recursive:true})
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMZkAAAAASUVORK5CYII=', 'base64')
      const savedPath = join(threadRoot, 'image.png')
      const outside = join(root, 'unrelated.png')
      const link = join(threadRoot, 'link.png')
      await writeFile(savedPath, png)
      await writeFile(outside, png)
      await symlink(outside, link, 'file')
      const item = { type:'imageGeneration' as const, id:'image', status:'completed', failure:null, revisedPrompt:null, generationId:null, result:'' }
      const artifacts = new ArtifactService(join(root, 'artifacts'))
      const store: NonNullable<StreamOptions['storeArtifact']> = ({name,mimeType,bytes,provider}) => artifacts.store(name,mimeType,bytes,{provider})
      const stored = await importCodexImage({...item,savedPath}, 'thread-1', store)
      expect(stored).toMatchObject({status:'ready',mimeType:'image/png',width:1,height:1})
      expect(await artifacts.read(stored!)).toEqual(png)
      expect(await importCodexImage({...item,savedPath}, 'different-thread', store)).toBeUndefined()
      expect(await importCodexImage({...item,savedPath:outside}, 'thread-1', store)).toBeUndefined()
      expect(await importCodexImage({...item,savedPath:link}, 'thread-1', store)).toBeUndefined()
    } finally {
      vi.unstubAllEnvs()
      await rm(root, {recursive:true,force:true})
    }
  })
  it('sends mixed attachments in order using saved image references and complete prompt text', async () => {
    const f = fixture()
    const notes = 'Keep every line intact.\n'.repeat(3000)
    f.options.context = { repositoryText: '', sources: [], attachments: [
      { id: 'a', kind: 'image', name: 'first.jpg', localImagePath: '/fixture/a.bin', data: '', byteSize: 5_000_000 },
      { id: 'b', kind: 'text', name: 'notes.md', data: notes },
      { id: 'c', kind: 'image', name: 'last.webp', localImagePath: '/fixture/c.bin', data: '', byteSize: 5_000_000 },
    ] }
    await f.collect()
    expect(f.rpc.request.mock.calls.find(([method]) => method === 'turn/start')?.[1]).toMatchObject({ input: [
      { type: 'text', text: messages[0].content }, { type: 'text', text: 'Attached image: first.jpg' }, { type: 'localImage', path: '/fixture/a.bin' },
      { type: 'text', text: `Attached file: notes.md\n${notes}` }, { type: 'text', text: 'Attached image: last.webp' }, { type: 'localImage', path: '/fixture/c.bin' },
    ] })
  })

  it('accounts for multibyte text, escaping, input separators and the JSON-RPC envelope', () => {
    const params: TurnStartParams = { threadId: 'fixture', input: [{ type: 'text', text: '🧪\n"\\é', text_elements: [] }, { type: 'localImage', path: '/fixture/画像.png' }] }
    const bytes = Buffer.byteLength(JSON.stringify(codexRequest(Number.MAX_SAFE_INTEGER, 'turn/start', params)))
    expect(() => preflightCodexTurn(params, {}, 'fixture', bytes)).not.toThrow()
    expect(() => preflightCodexTurn(params, {}, 'fixture', bytes - 1)).toThrow('This message is too large to send to Codex')
  })
  it('applies an authorized policy change to a loaded thread and verifies it after turn/start',async()=>{
    const previous=nativeCodexPolicy('ask',['/fixture'])
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',model:'gpt-6-astra',sandbox:JSON.stringify(previous.sandboxPolicy),approvalPolicy:JSON.stringify(previous.approvalPolicy)})
    f.options.permissionMode='full-access';f.options.nativeCodex!.fullAccessConfirmed=true
    const original=f.rpc.request.getMockImplementation()!;let reads=0
    f.rpc.request.mockImplementation(async(method,params)=>{
      const result=await original(method,params)
      return method==='thread/resume' && ++reads===1?{...result as object,sandbox:previous.sandboxPolicy,approvalPolicy:previous.approvalPolicy}:result
    })
    await f.collect()
    expect(f.rpc.request).toHaveBeenCalledWith('turn/start',expect.objectContaining({sandboxPolicy:{type:'dangerFullAccess'},approvalPolicy:'never'}),90000)
    expect(f.persist.mock.calls.at(-1)?.[0]).toMatchObject({sandbox:'{"type":"dangerFullAccess"}',approvalPolicy:'"never"',submission:'completed'})
  })
  it('rejects a same-model effort downgrade instead of claiming the requested effort was verified',async()=>{
    const f=fixture(),original=f.rpc.request.getMockImplementation()!
    f.rpc.request.mockImplementation(async(method,params)=>{
      const result=await original(method,params)
      return method==='thread/start'||method==='thread/resume'?{...result as object,reasoningEffort:'medium'}:result
    })
    await expect(f.collect()).rejects.toThrow('did not apply the selected model or effort')
    expect(f.rpc.request).toHaveBeenCalledWith('turn/interrupt',{threadId:'thread-1',turnId:'turn-1'})
    expect(f.persist.mock.calls.at(-1)?.[0].submission).not.toBe('completed')
  })
  it('applies a new model in turn/start when a loaded thread resumes with its previous model',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',model:'gpt-6.2-astra',lastMessageId:'previous',turnId:'previous-turn',submission:'interrupted'})
    const original=f.rpc.request.getMockImplementation()!
    let resumes=0
    f.rpc.request.mockImplementation(async(method,params)=>{
      const result=await original(method,params)
      if(method==='thread/resume')return {...result as object,model:++resumes===1?'gpt-6.2-astra':'gpt-6-astra',reasoningEffort:'high'}
      return result
    })
    await f.collect()
    expect(f.rpc.request.mock.calls.filter(c=>c[0]==='turn/start')).toHaveLength(1)
    expect(f.rpc.request).toHaveBeenCalledWith('turn/start',expect.objectContaining({model:'gpt-6-astra',effort:'high',clientUserMessageId:'u1'}),90000)
    expect(f.persist.mock.calls.at(-1)?.[0]).toMatchObject({threadId:'thread-1',model:'gpt-6-astra',effort:'high',submission:'completed'})
  })
  it('reconciles an old turn after composer model changes without replay or permission rejection',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',model:'gpt-6.2-astra',lastMessageId:'u1',turnId:'turn-1',submission:'accepted'})
    const original=f.rpc.request.getMockImplementation()!
    f.rpc.request.mockImplementation(async(method,params)=>({...await original(method,params) as object,model:'gpt-6.2-astra'}))
    const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    await f.collect()
    expect(f.rpc.request.mock.calls.map(c=>c[0])).toEqual(['thread/resume'])
    expect(status).not.toHaveBeenCalled()
    expect(f.persist.mock.calls.at(-1)?.[0]).toMatchObject({model:'gpt-6.2-astra',submission:'completed'})
  })
  it.each(['wrong-model','read-failed'])('interrupts a new turn if model verification fails (%s), without blaming access',async failure=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',model:'gpt-6.2-astra',lastMessageId:'previous',turnId:'previous-turn',submission:'interrupted'})
    const original=f.rpc.request.getMockImplementation()!
    let resumes=0
    f.rpc.request.mockImplementation(async(method,params)=>{
      const result=await original(method,params)
      if(method==='thread/resume'){
        if(++resumes===2 && failure==='read-failed')throw Error('Verification connection lost')
        return {...result as object,model:'gpt-6.2-astra',reasoningEffort:'high'}
      }
      return result
    })
    const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    await expect(f.collect()).rejects.toThrow(failure==='wrong-model'?'did not apply the selected model':'Verification connection lost')
    expect(f.rpc.request).toHaveBeenCalledWith('turn/interrupt',{threadId:'thread-1',turnId:'turn-1'})
    expect(status.mock.calls.some(c=>c[0].status==='rejected')).toBe(false)
    expect(f.persist.mock.calls.at(-1)?.[0].submission).not.toBe('completed')
  })
  it('starts a persistent thread with no Athena prompt, dynamic tools, or history replay',async()=>{
    const f=fixture();f.options.context={attachments:[],repositoryText:'MUST NOT INJECT',sources:[],projectTools:{definitions:[],assertAccess:vi.fn(),execute:vi.fn()}}
    const result=await f.collect()
    expect(result.at(-1)).toEqual({type:'done'})
    const start=f.rpc.request.mock.calls.find(c=>c[0]==='thread/start')![1] as Record<string,unknown>
    expect(start).toMatchObject({cwd:'/fixture',ephemeral:false,sandbox:'workspace-write',model:'gpt-6-astra'})
    expect(start).not.toHaveProperty('developerInstructions');expect(start).not.toHaveProperty('dynamicTools')
    expect(f.rpc.request.mock.calls.find(c=>c[0]==='turn/start')![1]).toMatchObject({clientUserMessageId:'u1',effort:'high',input:[{type:'text',text:'Inspect the fixture.'}]})
    expect(f.options.context.projectTools!.execute).not.toHaveBeenCalled();expect(f.connection.close).not.toHaveBeenCalled()
    expect(f.persist.mock.calls.at(-1)![0]).toMatchObject({threadId:'thread-1',turnId:'turn-1',submission:'completed'})
  })
  it('resumes native history and never resubmits an accepted message on retry',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',lastMessageId:'u1',turnId:'turn-1',submission:'accepted'})
    await f.collect();expect(f.rpc.request.mock.calls.map(c=>c[0])).toEqual(['thread/resume'])
    expect(f.service.itemPages).toHaveBeenCalled()
  })
  it('refuses an uncertain submission with no receipt instead of duplicating effects',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',lastMessageId:'u1',submission:'pending'})
    await expect(f.collect()).rejects.toThrow('not replayed');expect(f.rpc.request).not.toHaveBeenCalledWith('turn/start',expect.anything(),expect.anything())
  })
  it('reconciles a lost submission receipt from paginated native items without replay',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',lastMessageId:'u1',submission:'pending'})
    f.service.items.mockResolvedValue([{turnId:'turn-1',item:{id:'u',type:'userMessage',clientId:'u1',content:[]}}] as never)
    await f.collect()
    expect(f.rpc.request.mock.calls.map(c=>c[0])).toEqual(['thread/resume'])
    expect(f.persist.mock.calls.at(-1)?.[0]).toMatchObject({turnId:'turn-1',submission:'completed'})
  })
  it('counts native usage once per response and keeps child text out of the parent reply',async()=>{
    const f=fixture();f.options.onModelResponse=vi.fn();const run=f.collect()
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true))
    f.emit({method:'thread/started',params:{thread:{id:'child',parentThreadId:'thread-1'}}})
    f.emit({method:'item/agentMessage/delta',params:{threadId:'child',turnId:'child-turn',itemId:'child-msg',delta:'child only'}})
    const usage={method:'thread/tokenUsage/updated',params:{threadId:'thread-1',tokenUsage:{total:{inputTokens:10},last:{inputTokens:10,cachedInputTokens:2,outputTokens:3,reasoningOutputTokens:1}}}}
    f.emit(usage);f.emit(usage)
    f.emit({method:'error',params:{threadId:'child',turnId:'child-turn',error:{message:'Child could not finish'},willRetry:false}})
    expect((await run).filter(c=>c.type==='text').map(c=>c.text).join('')).not.toContain('child only')
    expect(f.options.onModelResponse).toHaveBeenCalledTimes(1)
  })
  it('forwards native approvals once and returns the actual user denial',async()=>{
    const f=fixture();f.options.requestApproval=vi.fn(async()=>false)
    const run=f.collect();await vi.waitFor(()=>expect(f.rpc.request).toHaveBeenCalledWith('turn/start',expect.anything(),90000))
    const req={id:17,method:'item/commandExecution/requestApproval',params:{threadId:'thread-1',turnId:'turn-1',command:'touch fixture.txt',cwd:'/fixture'}}
    f.requests.forEach(l=>{l(req);l(req)})
    await run
    expect(f.options.requestApproval).toHaveBeenCalledTimes(1);expect(f.rpc.respond).toHaveBeenCalledWith(17,{decision:'decline'})
  })
  it('answers user questions using the native callback without adding a new turn',async()=>{
    const f=fixture();const run=f.collect();await vi.waitFor(()=>expect(f.persist).toHaveBeenCalled())
    f.requests.forEach(l=>l({id:22,method:'item/tool/requestUserInput',params:{threadId:'thread-1',questions:[{id:'q',question:'Continue?',isSecret:false,options:null}]}}))
    await run;expect(f.rpc.respond).toHaveBeenCalledWith(22,{answers:{q:{answers:['yes']}}})
  })
  it('serializes simultaneous native questions instead of overwriting a pending answer',async()=>{
    const f=fixture();let first!:(value:Record<string,{answers:string[]}>)=>void
    f.options.nativeCodex!.requestUserInput=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{first=resolve})).mockResolvedValue({q2:{answers:['second']}})
    const run=f.collect();await vi.waitFor(()=>expect(f.persist).toHaveBeenCalled())
    for (const id of [40,41]) f.requests.forEach(l=>l({id,method:'item/tool/requestUserInput',params:{threadId:'thread-1',questions:[{id:'q',question:'Choose?',isSecret:false,options:null}]}}))
    await vi.waitFor(()=>expect(first).toBeTypeOf('function'))
    expect(f.options.nativeCodex!.requestUserInput).toHaveBeenCalledTimes(1)
    first({q:{answers:['first']}});await run
    expect(f.rpc.respond).toHaveBeenCalledWith(40,{answers:{q:{answers:['first']}}})
    expect(f.rpc.respond).toHaveBeenCalledWith(41,{answers:{q2:{answers:['second']}}})
  })
  it('does not report a failed turn as complete',async()=>{
    const f=fixture();const run=f.collect();const outcome=expect(run).rejects.toThrow('Fixture failed')
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true))
    f.emit({method:'turn/completed',params:{threadId:'thread-1',turn:{id:'turn-1',status:'failed',error:{message:'Fixture failed'}}}})
    await outcome
  })
  it('interrupts only the current native turn without shutting down the server',async()=>{
    const f=fixture();const run=f.collect();const outcome=expect(run).rejects.toThrow('interrupted')
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true));f.abort.abort();await outcome
    expect(f.rpc.request).toHaveBeenCalledWith('turn/interrupt',{threadId:'thread-1',turnId:'turn-1'});expect(f.connection.close).not.toHaveBeenCalled()
  })
  it('reconciles paged missing receipts after disconnect without replaying a turn or duplicate activity', async()=>{
    const f = fixture()
    const missing = {id:'late-command',type:'commandExecution',command:'npm test',aggregatedOutput:'Passed',exitCode:0,durationMs:310, status:'completed', commandActions:[], cwd:'/fixture', processId:null,pluginId:null,scriptPath:null,source:'agent'} as const
    const stored = { ...missing, id:'already-saved' }
    f.options.nativeCodex!.hasActivity = id => id === stored.id
    f.service.itemPages.mockImplementation(async function* () {
      yield [{turnId:'turn-1',item:{...stored, commandActions:[]},startedAtMs:null,completedAtMs:null}]
      yield [{turnId:'turn-1',item:{...missing, commandActions:[]},startedAtMs:120,completedAtMs:430}]
    })
    const run = f.collect()
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true))
    f.emit({method:'server/closed',params:{}})
    const received = await run
    expect(received.filter(chunk => chunk.type === 'activity')).toMatchObject([
      {id:'late-command',status:'complete',fullOutput:'Passed',nativeStartedAt:120,nativeFinishedAt:430},
    ])
    expect(f.service.connection).toHaveBeenCalledTimes(2)
    expect(f.rpc.request.mock.calls.filter(c=>c[0]==='turn/start')).toHaveLength(1)
    expect(f.rpc.request.mock.calls.filter(c=>c[0]==='thread/resume')).toHaveLength(1)
    expect(f.rpc.request.mock.calls.some(c=>c[0]==='turn/interrupt')).toBe(false)
  })
  it('steers the confirmed native turn and never starts a replacement turn',async()=>{
    const f=fixture();let steer!:(text:string,id:string)=>Promise<void>
    f.options.nativeCodex!.ready=callback=>{steer=callback}
    const run=f.collect();await vi.waitFor(()=>expect(steer).toBeTypeOf('function'))
    await steer('Preserve the sentinel.','followup-1');await run
    expect(f.rpc.request).toHaveBeenCalledWith('turn/steer',expect.objectContaining({threadId:'thread-1',expectedTurnId:'turn-1',clientUserMessageId:'followup-1'}))
    expect(f.rpc.request.mock.calls.filter(c=>c[0]==='turn/start')).toHaveLength(1)
  })
  it('fails closed when account or cwd changes',async()=>{
    const f=fixture({threadId:'thread-1',account:'other',cwd:'/fixture'})
    await expect(f.collect()).rejects.toThrow('different Codex account');expect(f.rpc.request).not.toHaveBeenCalled()
  })
  it.each(['ask','read-only','full-access'] as const)('passes and verifies %s on both resumed threads and every new turn',async mode=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture'})
    f.options.permissionMode=mode;f.options.nativeCodex!.fullAccessConfirmed=true
    const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    const approvals=vi.fn();f.options.requestApproval=approvals
    await f.collect()
    const expected=nativeCodexPolicy(mode,['/fixture'])
    expect(f.rpc.request).toHaveBeenCalledWith('thread/resume',expect.objectContaining({sandbox:expected.sandbox,approvalPolicy:expected.approvalPolicy}),90000)
    expect(f.rpc.request).toHaveBeenCalledWith('turn/start',expect.objectContaining({sandboxPolicy:expected.sandboxPolicy,approvalPolicy:expected.approvalPolicy}),90000)
    expect(status).toHaveBeenCalledWith(expect.objectContaining({mode,status:'verified'}))
    expect(approvals).not.toHaveBeenCalled()
  })
  it('requires a new unrestricted grant, not the historical project-only grant',async()=>{
    const f=fixture();f.options.permissionMode='full-access'
    await expect(f.collect()).rejects.toThrow('Earlier project-only grants')
    expect(f.rpc.request).not.toHaveBeenCalled()
  })
  it('reports a downgraded server policy and submits no turn',async()=>{
    const f=fixture();f.options.permissionMode='full-access';f.options.nativeCodex!.fullAccessConfirmed=true
    const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    f.rpc.request.mockResolvedValueOnce({thread:{id:'thread-1'},model:'gpt-6-astra',modelProvider:'openai',cwd:'/fixture',sandbox:{type:'readOnly',networkAccess:false},approvalPolicy:'on-request'})
    await expect(f.collect()).rejects.toThrow('returned {"type":"readOnly"')
    expect(f.rpc.request.mock.calls.map(c=>c[0])).toEqual(['thread/start','mcpServerStatus/list'])
    expect(status.mock.calls.at(-1)?.[0]).toMatchObject({status:'rejected',sandbox:'{"type":"readOnly","networkAccess":false}'})
  })
  it('surfaces native policy rejection without fallback or retries',async()=>{
    const f=fixture();const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    f.rpc.request.mockRejectedValueOnce(new Error('Policy denied by organization'))
    await expect(f.collect()).rejects.toThrow('Policy denied by organization')
    expect(status.mock.calls.at(-1)?.[0]).toMatchObject({status:'rejected',error:'Policy denied by organization'})
    expect(f.rpc.request).toHaveBeenCalledTimes(1)
  })
  it.each(['ask','read-only'] as const)('returns actual accepted native approval in %s mode',async mode=>{
    const f=fixture();f.options.permissionMode=mode;f.options.requestApproval=vi.fn(async()=>true)
    const run=f.collect();await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId)).toBe(true))
    f.requests.forEach(l=>l({id:44,method:'item/commandExecution/requestApproval',params:{threadId:'thread-1',command:'fixture'}}))
    await run;expect(f.rpc.respond).toHaveBeenCalledWith(44,{decision:'accept'})
  })
  it('does not change saved thread policies when reconciling previously accepted input',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture',lastMessageId:'u1',turnId:'turn-1',submission:'accepted'})
    f.options.permissionMode='read-only';await f.collect()
    expect(f.rpc.request).toHaveBeenCalledWith('thread/resume',{threadId:'thread-1',excludeTurns:true},90000)
  })
  it('does not override another active native turn during thread resume',async()=>{
    const f=fixture({threadId:'thread-1',account:'fixture:fixture@example.com',cwd:'/fixture'})
    f.rpc.request.mockResolvedValueOnce({thread:{status:{type:'active'}}})
    await expect(f.collect()).rejects.toThrow('permissions were not changed')
    expect(f.rpc.request.mock.calls.map(c=>c[0])).toEqual(['thread/read'])
  })
  it('stops on a changed server policy during an active turn',async()=>{
    const f=fixture();const status=vi.fn();f.options.nativeCodex!.policyStatus=status
    const run=f.collect();const failure=expect(run).rejects.toThrow('restricted or changed')
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId)).toBe(true))
    f.emit({method:'thread/settings/updated',params:{threadId:'thread-1',threadSettings:{sandboxPolicy:{type:'readOnly',networkAccess:false},approvalPolicy:'on-request'}}})
    await failure
    expect(status.mock.calls.at(-1)?.[0]).toMatchObject({status:'rejected'})
    expect(f.rpc.request).toHaveBeenCalledWith('turn/interrupt',{threadId:'thread-1',turnId:'turn-1'})
  })
  it('maps permission modes to native sandbox policies and preserves diffs',()=>{
    expect(nativeCodexPolicy('read-only',[])).toMatchObject({sandbox:'read-only',approvalPolicy:'on-request'})
    expect(nativeCodexPolicy('ask',[])).toMatchObject({sandbox:'workspace-write',approvalPolicy:'on-request'})
    expect(nativeCodexPolicy('full-access',[]).sandboxPolicy).toMatchObject({type:'dangerFullAccess'})
    expect(nativeItemActivity({type:'fileChange',id:'f',status:'completed',changes:[{path:'/fixture/a',diff:'+a',kind:{type:'add'}}]},true)?.changes?.[0]).toMatchObject({status:'applied',revertible:false})
  })
  it('keeps the action categories and original command for a compound shell operation', () => {
    const command = 'cat docs/a.md && rg search src && cat docs/b.md && npm test'
    const activity = nativeItemActivity({ type: 'commandExecution', id: 'cmd', command, cwd: '/fixture', source: 'agent', status: 'completed',
      pluginId: null, scriptPath: null, processId: null, aggregatedOutput: 'fixture', exitCode: 0, durationMs: 200,
      commandActions: [
        { type: 'read', command: 'cat docs/a.md', name: 'a.md', path: '/fixture/docs/a.md' },
        { type: 'search', command: 'rg search src', query: 'search', path: 'src' },
        { type: 'read', command: 'cat docs/b.md', name: 'b.md', path: '/fixture/docs/b.md' },
        { type: 'unknown', command: 'npm test' },
      ] }, true)
    expect(activity).toMatchObject({ label: command, commandActions: ['read', 'search', 'unknown'], fullOutput: 'fixture' })
  })
  it('correlates duplicate context compaction notifications in either event order', async () => {
    const f = fixture(), invalidate = vi.fn()
    f.options.nativeCodex!.computerTools={chatOperationBudget:true, definitions:[],assertAccess:vi.fn(),execute:vi.fn(),invalidate}
    const run = f.collect()
    await vi.waitFor(() => expect(f.persist.mock.calls.some(([state]) => state.turnId === 'turn-1')).toBe(true))
    const params = { threadId: 'thread-1', turnId: 'turn-1' }
    f.emit({ method: 'thread/compacted', params })
    f.emit({ method: 'item/completed', params: { ...params, item: { type: 'contextCompaction', id: 'first' } } })
    f.emit({ method: 'item/started', params: { ...params, item: { type: 'contextCompaction', id: 'second' } } })
    f.emit({ method: 'thread/compacted', params })
    f.emit({ method: 'item/completed', params: { ...params, item: { type: 'contextCompaction', id: 'second' } } })
    const records = (await run).flatMap(chunk => chunk.type === 'activity' && chunk.tool === 'codex.contextCompaction' ? [chunk.id] : [])
    expect(records).toHaveLength(4)
    expect(new Set(records).size).toBe(2)
    expect(invalidate).toHaveBeenCalledTimes(2)
  })
})

describe('native computer tool requests',()=>{
  const definitions=[{name:'inspect_window',description:'Inspect window',parameters:{type:'object',properties:{}}}]
  const call={threadId:'thread-1',turnId:'turn-1',callId:'call-1',namespace:null,tool:'inspect_window',arguments:{}}
  it('binds callbacks to the accepted turn, deduplicates repeated dispatch, and preserves structured image blocks',async()=>{
    const f=fixture(), execute=vi.fn(async()=>JSON.stringify({ok:true,window:'fixture'}))
    f.options.nativeCodex!.computerTools={definitions,assertAccess:vi.fn(),execute,formatOutput:()=>[{type:'input_text',text:'observed'},{type:'input_image',image_url:'data:image/png;base64,AA==',detail:'auto'}]}
    const run=f.collect()
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true))
    f.requests.forEach(l=>{
      l({id:1,method:'item/tool/call',params:call});l({id:2,method:'item/tool/call',params:call})
      l({id:3,method:'item/tool/call',params:{...call,turnId:'previous-turn'}})
      l({id:4,method:'item/tool/call',params:{...call,namespace:'other'}})
      l({id:5,method:'item/tool/call',params:{...call,arguments:{altered:true}}})
      l({id:6,method:'item/tool/call',params:{...call,threadId:'other-thread'}})
    })
    await run
    expect(f.rpc.request).toHaveBeenCalledWith('thread/start',expect.objectContaining({dynamicTools:[{type:'function',name:'inspect_window',description:'Inspect window',inputSchema:definitions[0].parameters}]}),90000)
    expect(execute).toHaveBeenCalledTimes(1)
    for(const id of [1,2])expect(f.rpc.respond).toHaveBeenCalledWith(id,{success:true,contentItems:[{type:'inputText',text:'observed'},{type:'inputImage',imageUrl:'data:image/png;base64,AA=='}]})
    for(const id of [3,4,5])expect(f.rpc.respond).toHaveBeenCalledWith(id,expect.objectContaining({success:false}))
    expect(f.rpc.respond).not.toHaveBeenCalledWith(6,expect.anything())
  })
  it('retains a scoped denial in operation diagnostics without retaining the target URL',()=>{
    const activity=nativeItemActivity({type:'dynamicToolCall',id:'calc',tool:'calculate_in_window',namespace:null,
      arguments:{},status:'failed',success:false,durationMs:42,
      contentItems:[{type:'inputText',text:'Permission denied for https://internal.example/ticket.'}]},true)
    expect(activity).toMatchObject({status:'error',summary:'Permission denied for [address]'})
  })
  it('binds a steered visual instruction only after acknowledgment and keeps desktop input in its parent',async()=>{
    const f=fixture(), adopt=vi.fn(), execute=vi.fn(async()=>'{"ok":true}')
    const ready=vi.fn()
    f.options.nativeCodex!.ready=ready
    f.options.nativeCodex!.computerTools={definitions,assertAccess:vi.fn(),execute,adoptComputerRequest:adopt}
    let deliver!:()=>void
    const ack=new Promise<void>(resolve=>{deliver=resolve})
    const rpc=f.rpc.request.getMockImplementation()!
    f.rpc.request.mockImplementation((method,params)=>method==='turn/steer'?ack:rpc(method,params))
    const run=f.collect()
    await vi.waitFor(()=>expect(ready).toHaveBeenCalled())
    const [steer,canAdopt]=ready.mock.calls[0]
    expect(canAdopt).toBe(true)
    const pending=steer('Inspect my current window','followup',true)
    f.emit({method:'thread/started',params:{thread:{id:'child',parentThreadId:'thread-1'}}})
    f.requests.forEach(listener=>{
      listener({id:77,method:'item/tool/call',params:{...call,threadId:'child'}})
      listener({id:78,method:'item/tool/call',params:call})
    })
    expect(adopt).not.toHaveBeenCalled()
    expect(execute).not.toHaveBeenCalled()
    deliver();await pending;await run
    expect(adopt).toHaveBeenCalledExactlyOnceWith('Inspect my current window')
    expect(execute).toHaveBeenCalledTimes(1)
    expect(f.rpc.respond).toHaveBeenCalledWith(77,expect.objectContaining({success:false,contentItems:[{type:'inputText',text:expect.stringContaining('parent thread')}]}))
  })
  it('cancels an in-flight tool when the transport closes and refuses to replay it',async()=>{
    const f=fixture(), abort=vi.fn()
    f.options.nativeCodex!.computerTools={definitions,assertAccess:vi.fn(),execute:async(_name,_input,signal)=>{
      await new Promise<void>(resolve=>signal.addEventListener('abort',()=>{abort();resolve()},{once:true}))
      return '{"ok":false}'
    }}
    const run=f.collect()
    await vi.waitFor(()=>expect(f.persist.mock.calls.some(c=>c[0].turnId==='turn-1')).toBe(true))
    f.requests.forEach(l=>l({id:1,method:'item/tool/call',params:call}))
    await new Promise(resolve=>setImmediate(resolve));f.emit({method:'server/closed',params:{}})
    await run;expect(abort).toHaveBeenCalledOnce()
  })
  it('rejects a voice planner with an exposed MCP server before submission',async()=>{
    const f=fixture(), original=f.rpc.request.getMockImplementation()!
    f.options.permissionMode='read-only';f.options.nativeCodex!.voiceOnly=true;f.options.nativeCodex!.writableRoots=[]
    f.options.nativeCodex!.computerTools={definitions,execute:vi.fn(),assertAccess:vi.fn()}
    f.rpc.request.mockImplementation(async(method,params)=>{
      if(method==='config/read')return {config:{mcp_servers:{example:{}}}}
      if(method==='mcpServerStatus/list')return {data:[{runtimeStatus:'ready',tools:{}}],nextCursor:null}
      const response=await original(method,params)
      return method==='thread/start'?{...response as object,thread:{id:'thread-1',environments:[],status:{type:'idle'}}}:response
    })
    await expect(f.collect()).rejects.toThrow('additional Codex MCP connection')
    expect(f.rpc.request).not.toHaveBeenCalledWith('turn/start',expect.anything(),90000)
    expect(f.rpc.request).toHaveBeenCalledWith('thread/start',expect.objectContaining({environments:[],config:expect.objectContaining({mcp_servers:{example:{enabled:false}}})}),90000)
  })
})
