// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { cursorInvocation, CursorACPProvider, CursorACPService } from '../electron/main/ai/cursorACP'
import { cursorPermission, cursorQuestion, cursorTodos } from '../electron/main/ai/cursorInteractions'
import { ACPFileChangeTracker } from '../electron/main/ai/acpFileChanges'
import type { StreamOptions } from '../electron/main/ai/AIProvider'
import type { ChatMessage } from '../shared/chat'

type Binding = NonNullable<StreamOptions['cursor']>
const makeBinding = (): Binding => ({
  mode:'agent', persist(state) { this.state=state }, configured:vi.fn(), status:vi.fn(),
  requestUserInput:vi.fn(async () => ({})), permission:vi.fn(async () => 'reject_once' as const),
})
const msg = (id:string,content=id):ChatMessage => ({id,content,role:'user',createdAt:1,status:'complete'})

describe('native Cursor chat adapter', () => {
  it('uses the installed Windows shim for its ACP arguments and rejects unsafe paths', () => {
    const shim = String.raw`C:\Users\Test Account\cursor-agent\agent.cmd`
    const system = String.raw`C:\Windows`
    const invocation = cursorInvocation(shim, ['--workspace', String.raw`C:\My Project`, 'acp'], 'win32', system)
    expect(invocation.file).toBe(String.raw`C:\Windows\System32\cmd.exe`)
    expect(invocation.args.slice(0,4)).toEqual(['/d','/v:off','/s','/c'])
    expect(invocation.args[4]).toContain('"C:\\My Project"')
    expect(() => cursorInvocation(shim, ['--workspace','%PATH%'], 'win32', system)).toThrow(/safely represent/)
    expect(cursorInvocation('/test/agent', ['acp'], 'darwin')).toMatchObject({file:'/test/agent',args:['acp']})
  })

  it('keeps the live native session, loads on reconnect, filters replay and refuses ambiguous resubmission', async () => {
    const temp = await realpath(await mkdtemp(join(tmpdir(),'athena-cursor-native-')))
    const state = makeBinding()
    state.recoverText = vi.fn()
    const service = new CursorACPService()
    vi.spyOn(service,'getCommand').mockResolvedValue('test-agent')
    vi.spyOn(service,'status').mockResolvedValue({installed:true,authenticated:true,identity:'test@example.test',version:'test-cli',message:'fixture',models:[{id:'testmodel',label:'Test'}],modelCatalogAvailable:true})
    const calls: {method:string;params:Record<string,unknown>}[]=[]
    let clients=0,canLoad=true
    const factory = () => {
      clients++
      const session={sessionId:'native-id',models:{currentModelId:'testmodel'},modes:{currentModeId:'agent',availableModes:[{id:'agent'},{id:'plan'},{id:'ask'}]},configOptions:[]}
      const client={
        onNotification:undefined as ((message:{method?:string;params?:Record<string,unknown>})=>void)|undefined,
        request:async (method:string,params:Record<string,unknown>):Promise<Record<string,unknown>> => {
          calls.push({method,params})
          if (method==='initialize') return {protocolVersion:1,authMethods:[{id:'cursor_login'}],agentCapabilities:{loadSession:true,promptCapabilities:{image:true}}}
          if (method==='session/new') return {...session}
          if (method==='session/load') {
            if(!canLoad) throw Error('Session not found')
            client.onNotification?.({method:'session/update',params:{sessionId:'native-id',update:{sessionUpdate:'user_message_chunk',content:{type:'text',text:'second'}}}})
            client.onNotification?.({method:'session/update',params:{sessionId:'native-id',update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'historical text'}}}})
            return {...session}
          }
          if (method==='session/set_mode') client.onNotification?.({method:'session/update',params:{sessionId:'native-id',update:{sessionUpdate:'current_mode_update',currentModeId:params.modeId}}})
          if (method==='session/prompt') {
            client.onNotification?.({method:'session/update',params:{sessionId:'native-id',update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'fresh reply'}}}})
            return {stopReason:'end_turn'}
          }
          return {}
        },
        close:vi.fn(),respond:vi.fn(),respondError:vi.fn(),notify:vi.fn(),
      }
      return client
    }
    const provider=new CursorACPProvider(service,temp,false,'test@example.test','testmodel',async()=>{},factory)
    async function run(message:ChatMessage) {
      const text=[]
      for await(const chunk of provider.streamMessage([msg('old','keep out of prompt'),message],{cursor:state,permissionMode:'ask'})) if(chunk.type==='text')text.push(chunk.text)
      return text.join('')
    }
    try {
      expect(await run(msg('first'))).toBe('fresh reply')
      expect(await run(msg('second'))).toBe('fresh reply')
      expect(clients).toBe(1)
      service.releaseSession(state.state!.id)
      expect(await run(msg('third'))).toBe('fresh reply')
      expect(clients).toBe(2)
      expect(state.recoverText).toHaveBeenCalledExactlyOnceWith('second','historical text')
      expect(calls.filter(c=>c.method==='session/new')).toHaveLength(1)
      expect(calls.filter(c=>c.method==='session/load')).toHaveLength(1)
      expect(calls.filter(c=>c.method==='session/prompt').map(c=>c.params.prompt)).toEqual(['first','second','third'].map(text=>[{type:'text',text}]))
      expect(calls.filter(c=>c.method==='session/new')[0].params.mcpServers).toEqual([])
      await expect(run(msg('third'))).rejects.toThrow(/already received/)
      service.releaseSession(state.state!.id);canLoad=false
      await expect(run(msg('fourth'))).rejects.toThrow(/could not load.*Session not found/i)
      expect(calls.filter(c=>c.method==='session/prompt')).toHaveLength(3)
      expect(calls.filter(c=>c.method==='session/new')).toHaveLength(1)
    } finally { await service.shutdown() }
  })

  it('returns only the option actually selected, protects out-of-project targets and respects native scoped options',async()=>{
    const cwd=await realpath(await mkdtemp(join(tmpdir(),'athena-cursor-permission-')));const file=join(cwd,'demo.txt');await writeFile(file,'original')
    const binding=makeBinding(), signal=new AbortController().signal
    const tracker=new ACPFileChangeTracker(cwd,'conversation','execution','cursor-subscription')
    const params={sessionId:'s',toolCall:{toolCallId:'t',kind:'read',title:'Read file',locations:[{path:file}]},options:[
      {kind:'allow_always',optionId:'keep-7',name:'Always allow reading '+file},{kind:'reject_once',optionId:'refuse-9'},{kind:'allow_once',optionId:'once-3'}]}
    const check=()=>cursorPermission(params,'s',cwd,binding,{},signal,async()=>{},tracker)
    expect(await check()).toMatchObject({optionId:'refuse-9'})
    binding.permission=vi.fn(async()=> 'allow_always' as const)
    expect(await check()).toMatchObject({optionId:'keep-7'})
    params.toolCall.locations=[{path:join(cwd,'..','outside')}]
    expect(await check()).toMatchObject({optionId:'refuse-9'})
    expect(binding.permission).toHaveBeenCalledTimes(1)
    expect(await readFile(file,'utf8')).toBe('original')
  })

  it('validates native multiple-choice IDs, supports skip, and merges task-list updates',async()=>{
    const b=makeBinding(),signal=new AbortController().signal
    const p={questions:[{id:'q',prompt:'Select',allowMultiple:true,options:[{id:'a',label:'Option'},{id:'b',label:'Option'}]}]}
    b.requestUserInput=async()=>({q:{answers:['b','a']}})
    expect((await cursorQuestion(p,'q1',b,signal)).outcome).toMatchObject({outcome:'answered',answers:[{questionId:'q',selectedOptionIds:['b','a']}]})
    b.requestUserInput=async()=>({q:{answers:['missing']}});expect((await cursorQuestion(p,1,b,signal)).outcome.outcome).toBe('cancelled')
    b.requestUserInput=async()=>({});expect((await cursorQuestion(p,1,b,signal)).outcome.outcome).toBe('skipped')
    const items=new Map()
    const initial=cursorTodos({merge:false,todos:[{id:'1',content:'Build',status:'pending'}]},items)
    const updated=cursorTodos({merge:true,todos:[{id:'1',content:'Build',status:'completed'}]},items)
    expect(initial?.id).toBe(updated?.id);expect(updated?.status).toBe('complete');expect(items.size).toBe(1)
  })
})
