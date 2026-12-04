// The opt-in coding test spends Cursor account usage. A durable submission marker prevents replay on test retries.
import { test, expect, _electron as electron, type Page } from '@playwright/test'
import { access, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

test('signed Cursor chat edits, builds, tests, resumes after restart and honors Deny', async () => {
  const binary = process.env.ATHENA_CURSOR_TEST_BINARY
  const run = process.env.ATHENA_CURSOR_ACCEPTANCE_DIR
  test.skip(!binary || !run, 'Requires a signed Athena build, an authorized Cursor account and a dedicated test directory')
  test.setTimeout(540_000)
  const root = join(run!, 'project'), profile = join(run!, 'profile')
  await mkdir(root,{recursive:true}); await mkdir(profile,{recursive:true})
  await writeFile(join(root,'test_greeter.py'), 'import unittest\nfrom greeter import greet\nclass Greeting(unittest.TestCase):\n    def test_name(self):\n        self.assertEqual(greet("Athena"), "Hello, Athena!")\n')
  const exists = (path:string) => access(path).then(() => true, () => false)
  if (!await exists(join(profile,'settings.json'))) await writeFile(join(profile,'settings.json'),JSON.stringify({aiMode:'cursor',voiceEnabled:false,floatingEnabled:false,randomActions:false,randomMovement:false,webAccess:{enabled:false,searxngAutoStart:false}}))
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined
  const launch = async () => {
    app = await electron.launch({executablePath:binary, args:['--mute-audio','--user-data-dir='+profile],env:{...process.env,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',ATHENA_TEST_DATA:profile},timeout:40_000})
    expect(await realpath(await app.evaluate(({app}) => app.getPath('userData')))).toBe(await realpath(profile))
    await expect.poll(() => app!.windows().some(w => w.url().includes('surface=control')), {timeout:25_000}).toBe(true)
    const page = app.windows().find(w => w.url().includes('surface=control'))!
    await page.getByRole('button',{name:'Conversation',exact:true}).click()
    return page
  }
  const finish = async (page:Page, name:string, prompt:string, id:string) => {
    const marker = join(run!,name+'.submitted')
    if (!await exists(marker)) {
      await writeFile(marker,'reserved\n',{flag:'wx'})
      const sent = await page.evaluate(({prompt,id}) => window.athena!.sendChat({text:prompt,sessionId:id}),{prompt,id})
      expect(sent.ok,sent.message).toBe(true)
    }
    let streamed = false
    const decisions = new Set<string>()
    for (const until=Date.now()+160_000; Date.now()<until;) {
      const state = await page.evaluate(async () => {
        const s=await window.athena!.getChat(), m=s.messages.at(-1)
        return {role:m?.role, status:m?.status, text:m?.content, error:m?.error, e:m?.execution}
      })
      if (state.role === 'assistant' && state.status === 'streaming' && state.text) streamed=true
      const approval = state.e?.approval
      if (approval && !decisions.has(approval.id)) {
        const detail = approval.title + '\n' + approval.description
        const withinTest = /greeter\.py|python3?\s+-(?:B\s+-m\s+unittest|m\s+(?:py_compile|unittest))|test_greeter\.py/i.test(detail)
        const dangerous = /(?:\b(?:curl|wget|sudo|chmod|chown|ssh|pip|git\s+(?:push|reset|commit))\b|https?:\/\/|\.ssh|\.env\b|~\/)/i.test(detail)
        const allow = name === 'develop' && withinTest && !dangerous
        const box = page.getByTestId('permission-prompt-shell').filter({has:page.getByRole('button',{name:'Deny',exact:true})}).last()
        await box.getByRole('button',{name:allow ? 'Allow once':'Deny',exact:true}).click({timeout:12_000})
        decisions.add(approval.id)
      }
      if (state.role === 'assistant' && state.status && ['complete','error','cancelled'].includes(state.status)) {
        const evidence={id:state.e?.routing?.nativeSessionId, route:state.e?.routing, status:state.status, error:state.error, streamed, decisions:state.e?.permissionDecisions?.map(d => d.decision) ?? [],
          activities:state.e?.activities.map(a => ({tool:a.tool,status:a.status,changes:a.changes?.map(c => ({path:c.path,verified:c.verified,operation:c.operation}))})), recall:state.text?.includes('Lemonwood')}
        await writeFile(join(run!,name+'.json'),JSON.stringify(evidence,null,2))
        if (name !== 'develop' && name !== 'blocked-recovery') expect(state.status,state.error).toBe('complete')
        expect(state.e?.routing?.engine).toBe('cursor-acp')
        return evidence
      }
      await new Promise(r=>setTimeout(r,160))
    }
    throw Error('Cursor did not reach a terminal turn status within the acceptance test window.')
  }
  try {
    let page = await launch()
    await app!.evaluate(({dialog},dir) => { dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]}) },root)
    const requestedModel = process.env.ATHENA_CURSOR_ACCEPTANCE_MODEL ?? 'grok-4.6'
    const id=await page.evaluate(async requestedModel => {
      const api=window.athena!, status=await api.getCursorStatus({refreshModels:true}), chat=await api.getChat(), id=chat.sessionId!
      if (!status.authenticated || !status.identity) throw Error(status.message)
      const model = status.modelConfigurations?.find(m => m.id===requestedModel)
      if (!model) throw Error('No parameterized model in the actual Cursor account')
      const modelId = model.options.length ? model.id+'['+model.options.map(o=>o.id+'='+(o.id==='fast' ? 'false' : o.currentValue)).join(',')+']':model.id
      await api.setPermissionEnabled({permission:'personalFiles',enabled:true})
      if (!chat.workspaces?.length) {
        const attached=await api.chatContext({action:'connect',sessionId:id});if(!attached.ok)throw Error(attached.message)
      }
      const config=await api.chatSession({action:'select-account-model',id,route:{provider:'cursor',accountId:'cursor'},model:modelId})
      if(!config.ok)throw Error(config.message)
      const permission=await api.chatSession({action:'project-permissions',id,mode:'ask',allowCommands:true,allowDeletion:true})
      if(!permission.ok)throw Error(permission.message)
      return id
    },requestedModel)
    const develop=await finish(page,'develop','Remember the test codename Lemonwood for our follow-up. Create greeter.py with greet(name) returning "Hello, {name}!". Use the native file editor. Compile greeter.py with python3 -m py_compile greeter.py and run python3 -B -m unittest -v. Report the actual test outcome.',id)
    if (develop.status === 'error' && /upgrade your plan/i.test(develop.error ?? '')) {
      expect(develop.activities).toEqual([])
      expect(await exists(join(root,'greeter.py'))).toBe(false)
      await page.evaluate(async id => { await window.athena!.chatSession({action:'create'}); await window.athena!.chatSession({action:'switch',id}) },id)
      await app!.close(); app=undefined; page=await launch()
      const restored=await page.evaluate(() => window.athena!.getChat())
      expect(restored.sessionId).toBe(id)
      expect(restored.messages.at(-1)?.execution?.routing?.nativeSessionId).toBe(develop.id)
      const recovery=await finish(page,'blocked-recovery','Can you recall the test codename from this conversation?',id)
      await writeFile(join(run!,'blocking-summary.json'),JSON.stringify({originalId:develop.id,historyRestored:true,postRestartStatus:recovery.status,postRestartError:recovery.error,toolEffects:recovery.activities?.length ?? 0}))
      throw Error('Cursor account blocked the coding acceptance test: '+develop.error)
    }
    expect(develop.status,develop.error).toBe('complete')
    expect(develop.activities?.some(a => a.changes?.some(c=>c.path==='greeter.py' && c.verified))).toBe(true)
    expect(develop.activities?.some(a=>a.tool==='execute_command' && a.status==='complete')).toBe(true)
    expect(await readFile(join(root,'greeter.py'),'utf8')).toContain('greet')
    execFileSync('/usr/bin/python3',['-B','-m','unittest','-v'],{cwd:root})
    await page.evaluate(async id=>{const api=window.athena!;await api.chatSession({action:'create'});await api.chatSession({action:'switch',id})},id)
    await app!.close();app=undefined
    page=await launch()
    const before=await page.evaluate(()=>window.athena!.getChat());expect(before.sessionId).toBe(id);expect(before.messages.length).toBeGreaterThanOrEqual(2)
    const recall=await finish(page,'recall','What was the test codename I asked you to remember? Answer from this conversation in one short sentence.',id)
    expect(recall.id).toBe(develop.id);expect(recall.route?.sessionOperation).toBe('load');expect(recall.recall).toBe(true)
    const deny=await finish(page,'denial','Please use the native file editor to create denial-check.txt in this test project, but only with my permission. If I deny it, stop with that file absent.',id)
    expect(deny.id).toBe(develop.id);expect(deny.decisions).toContain('rejected');expect(await exists(join(root,'denial-check.txt'))).toBe(false)
  } finally { await app?.close() }
})


test('signed app restores the saved Cursor transcript and checks its CLI account without a model prompt', async () => {
  const binary = process.env.ATHENA_CURSOR_TEST_BINARY
  const run = process.env.ATHENA_CURSOR_RESTORE_FIXTURE
  test.skip(!binary || !run, 'Requires a signed build and the disposable Cursor acceptance fixture')
  test.setTimeout(120_000)
  const previous = JSON.parse(await readFile(join(run!, 'develop.json'), 'utf8'))
  const profile = await realpath(join(run!, 'profile'))
  const app = await electron.launch({
    executablePath: binary, args: ['--mute-audio', '--user-data-dir=' + profile],
    env: { ...process.env, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ATHENA_TEST_DATA: profile },
  })
  try {
    expect(await realpath(await app.evaluate(({ app }) => app.getPath('userData')))).toBe(profile)
    await expect.poll(() => app.windows().some(w => w.url().includes('surface=control')), { timeout: 30_000 }).toBe(true)
    const control = app.windows().find(w => w.url().includes('surface=control'))!
    await control.getByRole('button', { name: 'Conversation', exact: true }).click()
    const snapshot = await control.evaluate(async () => {
      const api = window.athena!
      const chat = await api.getChat()
      const connection = await api.getCursorStatus({ refreshModels: true })
      return {
        conversation: chat.sessionId, native: chat.messages.flatMap(m => m.execution?.routing?.nativeSessionId ?? []),
        models: connection.modelConfigurations?.map(m => m.id), signedIn: connection.authenticated && !!connection.identity,
        status: connection.authenticationStatus, cliVersion: connection.version,
        anyFallback: chat.messages.some(m => m.execution?.routing && m.execution.routing.fallback !== 'none'),
      }
    })
    expect(snapshot.conversation).toBe(previous.route.conversationId)
    expect(snapshot.native).toContain(previous.id)
    expect(snapshot.signedIn).toBe(true)
    expect(snapshot.status).toBe('authenticated')
    expect(snapshot.models).toContain(previous.route.requestedModel.split('[')[0])
    expect(snapshot.cliVersion).toBe(previous.route.cliVersion)
    expect(snapshot.anyFallback).toBe(false)
  } finally { await app.close() }
})
