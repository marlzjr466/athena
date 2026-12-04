import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('restores the Codex subscription and continues a native conversation after a cold restart with macOS GUI PATH', async () => {
  test.skip(process.platform !== 'darwin' || process.env.ATHENA_CODEX_STARTUP_LIVE !== '1', 'Requires the installed authenticated Codex CLI on macOS')
  test.setTimeout(180_000)
  const profile = await realpath(await mkdtemp(join(tmpdir(), 'athena-codex-startup-')))
  const localModel = process.env.ATHENA_CODEX_STARTUP_LOCAL_MODEL
  await writeFile(join(profile, 'settings.json'), JSON.stringify({
    aiMode: 'subscription', voiceEnabled: false, floatingEnabled: false, webAccess: { automaticStartup: false },
    ...(localModel ? { localAI: { engine: 'ollama', model: localModel, contextLength: 4096, maxOutputTokens: 128 } } : {}),
  }))
  const executablePath = process.env.ATHENA_CODEX_STARTUP_BINARY
  const guiPath = '/usr/bin:/bin:/usr/sbin:/sbin'
  const env = { ...process.env, PATH: guiPath, ATHENA_TEST_DATA: profile }
  for (const key of ['OPENAI_API_KEY', 'OPENAI_BASE_URL', 'OPENAI_ORG_ID', 'OPENAI_PROJECT_ID'] as const) delete (env as NodeJS.ProcessEnv)[key]
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined
  const launch = async () => {
    app = await electron.launch({ executablePath, env, args: [...(executablePath ? [] : ['.']), '--mute-audio', '--user-data-dir=' + profile], timeout: 40000 })
    expect(await app.evaluate(({ app }) => ({ profile: app.getPath('userData'), path: process.env.PATH }))).toEqual({ profile, path: guiPath })
    await expect.poll(() => app!.windows().some(win => win.url().includes('surface=control')), { timeout: 25000 }).toBe(true)
    const page = app.windows().find(win => win.url().includes('surface=control'))!
    const status = await page.evaluate(() => window.athena!.getCodexCLIStatus())
    expect(status.phase, status.message).toBe('ready')
    expect(status).toMatchObject({ authenticated: true, modelCatalog: 'verified' })
    expect(status.models.length).toBeGreaterThan(0)
    return { page, status }
  }
  try {
    let { page, status } = await launch()
    const initial = status
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Manage Codex · ChatGPT' })).toHaveCount(1, { timeout: 35000 })
    const model = status.defaultModel ?? status.models[0].id
    const first = await page.evaluate(async model => {
      const api = window.athena!, snapshot = await api.getChat(), id = snapshot.sessionId!
      const selected = await api.chatSession({ action: 'select-account-model', id, route: { provider: 'subscription', accountId: 'codex-local' }, model })
      if (!selected.ok) throw Error(selected.message)
      await api.chatSession({ action: 'agent-mode', id, mode: 'read-only' })
      const sent = await api.sendChat({ sessionId: id, text: 'The fictional test keyword is sundial. Reply with the keyword alone. No tools are needed.' })
      if (!sent.ok) throw Error(sent.message)
      return id
    }, model)
    const response = () => page.evaluate(() => window.athena!.getChat().then(chat => ({ reply: chat.messages.at(-1), thread: chat.nativeCodex, count: chat.messages.filter(message => message.role === 'user').length })))
    await expect.poll(async () => (await response()).reply?.status, { timeout: 55000 }).toBe('complete')
    const before = await response()
    expect(before.reply?.content).toMatch(/sundial/i)
    expect(before.thread?.threadId).toBeTruthy()
    expect(before.reply?.execution?.routing).toMatchObject({ engine: 'codex-app-server', accountId: 'codex-local', provider: 'subscription', access: 'read-only' })

    if (localModel) {
      const result = await page.evaluate(async model => {
        const api = window.athena!, local = await api.getAthenaChat()
        await api.setPermissionEnabled({ permission: 'personalFiles', enabled: true })
        if (!await api.isCapabilityAllowed({ permission: 'personalFiles' })) throw Error('Disposable profile could not enable its local artifact permission.')
        const selected = await api.athenaChatSession({ action: 'configure-model', id: local.sessionId!, model })
        if (!selected.ok) throw Error(selected.message)
        return api.sendAthenaChat({ sessionId: local.sessionId, text: 'Reply with only the word compass. No tools are needed.' })
      }, localModel)
      expect(result, result.message).toMatchObject({ ok: true })
      const local = () => page.evaluate(() => window.athena!.getAthenaChat().then(chat => ({ reply: chat.messages.at(-1), thread: chat.nativeCodex })))
      await expect.poll(async () => ['complete', 'error', 'stopped'].includes((await local()).reply?.status ?? ''), { timeout: 70_000 }).toBe(true)
      const check = await local()
      expect(check.reply?.status, check.reply?.error).toBe('complete')
      expect(check.thread).toBeUndefined()
      expect(check.reply?.content).toMatch(/compass/i)
      expect(check.reply?.execution?.modelId).toBe(localModel)
      expect(check.reply?.execution?.routing).toMatchObject({ provider: 'local', engine: 'athena-sandbox' })
      expect((await response()).thread?.turnId).toBe(before.thread?.turnId)
    }
    await app!.close(); app = undefined

    ;({ page, status } = await launch())
    expect(status.identity).toBe(initial.identity)
    expect(status.models.some(entry => entry.id === model)).toBe(true)
    const restored = await response()
    expect(restored.thread?.threadId).toBe(before.thread?.threadId)
    expect(restored.reply?.content).toMatch(/sundial/i)
    expect(restored.count).toBe(1)
    expect((await page.evaluate(id => window.athena!.sendChat({ sessionId: id, text: 'Repeat the test keyword I gave you before restart. Reply with it alone, without tools.' }), first)).ok).toBe(true)
    await expect.poll(async () => (await response()).reply?.status, { timeout: 55000 }).toBe('complete')
    const after = await response()
    expect(after.reply?.content).toMatch(/sundial/i)
    expect(after.thread?.threadId).toBe(before.thread?.threadId)
    expect(after.thread?.turnId).not.toBe(before.thread?.turnId)
    expect(after.count).toBe(2)
  } finally { await app?.close() }
})
