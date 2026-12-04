// @vitest-environment node
import {mkdtemp,mkdir,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { CodexAppServerError, CodexAppServerProcess, CodexCLIService, codexAppServerCapabilities, codexLoginUsesChatGPT, codexProbeError, codexVersion, environmentForCodex, normalizeCodexModel, type RpcReply } from '../electron/main/ai/codexCLIService'

describe('Codex stdio frame limits', () => {
  function transport(limit = 256) {
    const child = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), kill: vi.fn() })
    const rpc = new CodexAppServerProcess(child as never, 'fixture', limit)
    const write = (value: unknown) => Buffer.from(JSON.stringify(value) + '\n')
    return { child, rpc, write }
  }

  it('drains an oversized notification and keeps reading other UTF-8 frames in the same chunk', () => {
    const { child, rpc, write } = transport()
    const observed = vi.fn()
    rpc.onNotification(observed)
    const threadId = '01a21bcd-24ed-7e40-80db-3f33f225d59b'
    const large = write({ method: 'item/completed', params: { item: '🧪'.repeat(200), threadId } })
    child.stdout.write(large.subarray(0, 550))
    const next = write({ method: 'item/agentMessage/delta', params: { delta: 'é🧪' } })
    child.stdout.write(Buffer.concat([large.subarray(550), next.subarray(0, next.length - 3)]))
    child.stdout.write(Buffer.concat([next.subarray(next.length - 3), ...Array.from({ length: 10 }, () => next)]))
    expect(observed).toHaveBeenNthCalledWith(1, expect.objectContaining({ method: 'server/oversized', params: expect.objectContaining({ method: 'item/completed', threadId, message: expect.stringContaining(`${large.length - 1}`) }) }))
    expect(observed).toHaveBeenLastCalledWith(expect.objectContaining({ params: { delta: 'é🧪' } }))
    expect(observed).toHaveBeenCalledTimes(12)
    expect(child.kill).not.toHaveBeenCalled()
  })

  it('rejects an oversized outgoing request and isolates oversized replies to their request', async () => {
    const { child, rpc, write } = transport()
    const sent = vi.fn()
    child.stdin.on('data', sent)
    await expect(rpc.request('turn/start', { text: 'é'.repeat(200) })).rejects.toMatchObject({ code: 'request-too-large' })
    expect(sent).not.toHaveBeenCalled()
    const oversized = rpc.request('thread/items/list', {})
    const next = rpc.request('thread/read', {})
    child.stdout.write(Buffer.concat([write({ id: 2, result: 'secret-placeholder'.repeat(40) }), write({ id: 3, result: { ok: true } })]))
    await expect(oversized).rejects.toMatchObject({ code: 'response-too-large' })
    await expect(next).resolves.toEqual({ ok: true })
    expect(child.kill).not.toHaveBeenCalled()
  })
})

describe('official Codex CLI status normalization', () => {
  it('resolves npm launcher dependencies from the same environment used when probing and launching', () => {
    const env = environmentForCodex('/opt/homebrew/bin/codex', { PATH: ':/usr/bin:/bin:./local', OPENAI_API_KEY: 'fixture-key', CODEX_HOME: '/tmp/fixture-codex' })
    expect(env.PATH?.split(':').slice(0, 3)).toEqual(['/opt/homebrew/bin', '/usr/bin', '/bin'])
    expect(env.PATH).not.toContain('./local')
    expect(env.OPENAI_API_KEY).toBeUndefined()
    expect(env.CODEX_HOME).toBe('/tmp/fixture-codex')
  })

  it('distinguishes absent executables, missing interpreters, timeouts, and unsupported versions', async () => {
    const absent = new CodexCLIService('fixture', undefined, undefined, undefined, () => [])
    expect(await absent.status()).toMatchObject({ installed: false, failureCode: 'executable-missing' })
    expect(codexProbeError({ code: 127, stderr: 'env: node: No such file or directory\n' }).code).toBe('missing-interpreter')
    expect(codexProbeError({ code: 'ENOENT' }).code).toBe('executable-start-failed')
    expect(codexProbeError({ killed: true, signal: 'SIGTERM' }).code).toBe('probe-timeout')
    expect(() => codexVersion('codex-cli 0.170.0', '')).toThrow('unsupported')
    expect(() => codexVersion('unrelated launcher 0.171.0', '')).toThrow('valid Codex CLI version')
    expect(codexVersion('', 'Warning: fixture\ncodex-cli 0.171.0\n')).toBe('0.171.0')
  })
  it('recognizes the documented local login status even when the CLI writes it to stderr', () => {
    expect(codexLoginUsesChatGPT('', 'Logged in using ChatGPT\n')).toBe(true)
    expect(codexLoginUsesChatGPT('Logged in using ChatGPT\n', '')).toBe(true)
    expect(codexLoginUsesChatGPT('', 'Not logged in')).toBe(false)
  })

  it('negotiates native app-server capability gates without attestation requests', () => {
    expect(codexAppServerCapabilities).toEqual({ experimentalApi: true, requestAttestation: false })
  })

  it('uses provider model metadata for defaults and supported efforts without inventing catalog entries', () => {
    expect(normalizeCodexModel({ id: 'gpt-6-luna', displayName: 'GPT-6 Luna', isDefault: true,
      supportedReasoningEfforts: [{ reasoningEffort: 'low' }, { reasoningEffort: 'medium' }, { reasoningEffort: 'high' }, { reasoningEffort: 'xhigh' }], defaultReasoningEffort: 'medium' })).toEqual({
      id: 'gpt-6-luna', displayName: 'GPT-6 Luna', isDefault: true, efforts: ['low', 'medium', 'high', 'xhigh'], defaultEffort: 'medium',
    })
    expect(normalizeCodexModel({ id: 'unsupported model', displayName: 'Unsupported' })).toBeNull()
    expect(normalizeCodexModel({ id: 'gpt-hidden', hidden: true })).toBeNull()
  })
})

describe('Codex restart and account lifecycle', () => {
  function fixture() {
    const service = new CodexCLIService('fixture')
    const notifications = new Set<(event: RpcReply) => void>()
    const emit = (event: RpcReply) => notifications.forEach(notify => notify(event))
    let email = 'first@example.test', accountId = 'first', catalogFails = false, signedOut = false
    const request = vi.fn(async (method: string) => method === 'account/read' ? { account: signedOut ? null : { type: 'chatgpt', email, planType: 'plus' }, userId: accountId } : catalogFails ? Promise.reject(new Error('catalog offline')) : { data: [{ id: 'model-' + accountId, isDefault: true }] })
    const session = { rpc: { request, isClosed: false, onNotification: (notify: (event: RpcReply) => void) => { notifications.add(notify); return () => notifications.delete(notify) } }, models: [], version: '0.171.0', close: vi.fn(async () => {}) }
    const launch = vi.spyOn(service, 'openSession').mockResolvedValue(session as never)
    return { service, emit, request, launch, offline: () => { catalogFails = true }, signOut: () => { signedOut = true }, switchAccount: () => { email = 'other@example.test'; accountId = 'other' } }
  }

  it('coalesces startup and manual refresh, then retries a failed runtime launch without losing the account', async () => {
    const f = fixture()
    f.launch.mockRejectedValueOnce(new CodexAppServerError('late startup', 'runtime-start-failed'))
    const states: Array<string | undefined> = []
    f.service.onStatus(status => states.push(status.phase))
    const pending = f.service.status()
    expect(f.service.status(true)).toBe(pending)
    expect(await pending).toMatchObject({ phase: 'ready', authenticated: true, defaultModel: 'model-first' })
    expect(states).toEqual(['checking', 'ready'])
    expect(f.launch).toHaveBeenCalledTimes(2)
    expect(f.request.mock.calls).toEqual([['account/read', { refreshToken: true }, 6500], ['model/list', { includeHidden: false, limit: 200 }, 6500]])
  })

  it('discards a previous account’s failed check and publishes the new account after sign-in events', async () => {
    const f = fixture()
    let fail!: (error: Error) => void
    f.request.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject }))
    const identities: Array<string | null> = []
    f.service.onStatus(status => { if (status.phase !== 'checking') identities.push(status.identity) })
    const pending = f.service.status()
    await vi.waitFor(() => expect(fail).toBeDefined())
    f.switchAccount()
    f.emit({ method: 'account/updated' })
    fail(new Error('obsolete account probe'))
    expect(await pending).toMatchObject({ phase: 'ready', identity: 'other@example.test', defaultModel: 'model-other' })
    expect(identities).toEqual(['other@example.test'])
    expect(f.launch).toHaveBeenCalledTimes(1)
  })

  it('retains stale models only for their verified identity and distinguishes sign-out', async () => {
    const f = fixture()
    await f.service.status()
    f.offline()
    expect(await f.service.status(true)).toMatchObject({ phase: 'models-unavailable', authenticated: true, modelCatalog: 'stale', models: [{ id: 'model-first' }] })
    f.switchAccount()
    expect(await f.service.status(true)).toMatchObject({ identity: 'other@example.test', modelCatalog: 'unavailable', models: [] })
    f.signOut()
    expect(await f.service.status(true)).toMatchObject({ phase: 'sign-in-required', identity: null, authenticated: false, models: [] })
    expect(f.launch).toHaveBeenCalledTimes(1)
  })
})

describe('native chat history isolation',()=>{
  it('excludes the reserved voice workspace and aliases when native threadSource is null, and checks each read again',async()=>{
    const root=await mkdtemp(join(tmpdir(),'athena-codex-scope-'))
    try {
      const voice=join(root,'codex-voice-workspaces')
      const chat=voice+'-project',alias=join(root,'voice-link')
      await Promise.all([mkdir(voice),mkdir(chat)])
      await symlink(voice,alias,'dir')
      const rows=[
        {id:'chat',cwd:chat,threadSource:null},
        {id:'voice',cwd:voice,threadSource:null},
        {id:'alias',cwd:join(alias,'gone-child'),threadSource:null},
        {id:'tag',cwd:chat,threadSource:'athena_voice_automation'},
      ]
      let stored=rows[0]
      const request=vi.fn(async(method:string)=>{
        if(method==='thread/list')return {data:structuredClone(rows),readStates:{voice:{},chat:{}},nextCursor:'next'}
        if(method==='thread/read')return {thread:stored}
        throw Error('Unexpected method')
      })
      const service=new CodexCLIService('test',voice)
      vi.spyOn(service,'connection').mockResolvedValue({rpc:{request},accountId:'account',accountEmail:'fixture@example.test'} as never)
      vi.spyOn(service,'account').mockResolvedValue({type:'chatgpt',email:'fixture@example.test'} as never)
      const result=await service.listThreads()
      expect(result.data.map(t=>t.id)).toEqual(['chat'])
      expect(result.readStates).toEqual({chat:{}})
      expect(result.nextCursor).toBe('next')
      await expect(service.readThread('voice')).rejects.toThrow('Refresh')
      expect((await service.readThread('chat')).thread.cwd).toBe(chat)
      stored={id:'chat',cwd:alias,threadSource:null}
      await expect(service.readThread('chat')).rejects.toThrow('voice automation history')
      await expect(service.assertChatThread('chat')).rejects.toThrow('voice automation history')
    } finally {await rm(root,{recursive:true,force:true})}
  })
})
