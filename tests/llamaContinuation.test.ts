// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LlamaCppProvider } from '../electron/main/ai/LlamaCppProvider'
import { continuationFor } from '../electron/main/ai/continuationController'
import { runtimeTuningSchema } from '../shared/managedLocal'
import { contextDefaults } from '../shared/context'
import type { LlamaServer } from '../electron/main/ai/llamaServer'
import type { StreamOptions } from '../electron/main/ai/AIProvider'

vi.mock('../electron/main/ai/contextEngineRuntime', () => ({ rememberPromptUsage: vi.fn() }))
vi.mock('../electron/main/logger', () => ({ log: vi.fn() }))
const response = (finish: string | null, text = 'Observed text') => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: finish }], usage: { prompt_tokens: 100, completion_tokens: 10 } })}\n\ndata: [DONE]\n\n`)
async function collect(options: StreamOptions = {}) {
  const chunks = []
  const provider = new LlamaCppProvider({acquire:async()=>({url:'http://127.0.0.1:9999',key:'fixture',context:32768,release:()=>{}})} as unknown as LlamaServer, {name:'local-fixture',path:'/fixture',size:1000,capabilities:options.context?.projectTools ? ['completion','tools'] : ['completion']}, {...runtimeTuningSchema.parse({}),contextLength:32768,maxOutputTokens:4096,temperature:0,keepAliveMinutes:1})
  for await (const chunk of provider.streamMessage([{ id: 'request', role: 'user', content: 'Explain the unfinished step.', createdAt: 1, status: 'complete' }], options)) chunks.push(chunk)
  return chunks
}
afterEach(() => vi.unstubAllGlobals())
describe('text-only llama.cpp uses shared continuation', () => {
  it('answers a completed webpage read without submitting another tool call', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response('stop','The page is titled Example Domain.'))
    vi.stubGlobal('fetch',request)
    const execute=vi.fn()
    const chunks=await collect({context:{
      attachments:[],sources:[],repositoryText:'Requested webpage evidence: Example Domain',requestedPageRead:true,
      projectTools:{assertAccess(){},execute,definitions:[{name:'extract_web_page_content',description:'Read a page.',parameters:{type:'object'}}]},
    }})
    const payload=JSON.parse(request.mock.calls[0][1]?.body as string)
    expect(payload.tools).toBeUndefined()
    expect(JSON.stringify(payload.messages)).toContain('Requested webpage evidence: Example Domain')
    expect(execute).not.toHaveBeenCalled()
    expect(chunks.at(-1)).toEqual({type:'done'})
  })
  it('continues explicit truncation and preserves previous text with the validated model window', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(response('length', 'First part.')).mockResolvedValueOnce(response('stop', 'Final part.'))
    vi.stubGlobal('fetch', request)
    const options: StreamOptions = {}, control = continuationFor(options)
    expect((await collect(options)).at(-1)).toEqual({ type: 'done' })
    expect(request).toHaveBeenCalledTimes(2)
    const body = JSON.parse(request.mock.calls[1][1]!.body as string)
    expect(body.messages.some((message: { content: string }) => message.content === 'First part.')).toBe(true)
    expect(control.state).toMatchObject({ continuations: 1, contextWindow: 32768, toolCalls: 0 })
  })
  it('does not restart a complete local response', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response('stop'))
    vi.stubGlobal('fetch', request)
    await collect()
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('preserves the configured continuation opt-out', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response('length'))
    vi.stubGlobal('fetch', request)
    await expect(collect({ contextSettings: { ...contextDefaults(), automaticContinuation: false } })).rejects.toThrow('allowance')
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('does not report an interrupted stream as complete or retry it', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response(null))
    vi.stubGlobal('fetch', request)
    await expect(collect()).rejects.toThrow('final completion event')
    expect(request).toHaveBeenCalledTimes(1)
  })
})

it('executes a repeated local creation once and reports the verified sandbox receipt', async () => {
  const version = 'a'.repeat(64)
  const execute = vi.fn(async () => JSON.stringify({ untrusted_data:true,result:{ok:true,verified:true,verification:[{path:'result.txt',exists:true,version}]} }))
  const call = {index:0,id:'actual-model-call',type:'function',function:{name:'create_file',arguments:JSON.stringify({path:'result.txt',content:'hello'})}}
  const repeated = {...call,index:1,id:'repeated-call',function:{...call.function,arguments:JSON.stringify({content:'hello',path:'result.txt'})}}
  const event = {choices:[{delta:{tool_calls:[call,repeated]},finish_reason:'tool_calls'}]}
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('data: '+JSON.stringify(event)+'\n\ndata: [DONE]\n\n'))
  vi.stubGlobal('fetch',request)
  const chunks = await collect({activeRequest:'Use create_file to create result.txt.',context:{
    attachments:[],sources:[],repositoryText:'',authorizedProject:true,
    projectTools:{assertAccess(){},execute,definitions:[{name:'create_file',description:'Create the requested file.',parameters:{type:'object'}}]},
  }})
  expect(request).toHaveBeenCalledTimes(1)
  expect(execute).toHaveBeenCalledOnce()
  expect(chunks[0]).toMatchObject({type:'text',text:expect.stringContaining(version)})
})
