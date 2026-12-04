import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('the signed composer offers native Claude models and restores the selected model after restart', async () => {
  const executablePath = process.env.ATHENA_ANTIGRAVITY_TEST_BINARY
  test.skip(process.platform !== 'darwin' || !executablePath, 'Requires a signed Athena executable and a personal Antigravity account with Claude access')
  test.setTimeout(160_000)
  const profile = await realpath(await mkdtemp(join(tmpdir(), 'athena-physical-acp-')))
  await writeFile(join(profile, 'settings.json'), JSON.stringify({ aiMode: 'antigravity', voiceEnabled: false, floatingEnabled: false, webAccess: { automaticStartup: false } }))
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined
  const launch = async () => {
    app = await electron.launch({ executablePath, env: { ...process.env, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ATHENA_TEST_DATA: profile }, args: ['--mute-audio', '--user-data-dir=' + profile], timeout: 40000 })
    expect(await app.evaluate(({ app }) => app.getPath('userData'))).toBe(profile)
    await expect.poll(() => app!.windows().some(w => w.url().includes('surface=control')), { timeout: 25000 }).toBe(true)
    return app.windows().find(w => w.url().includes('surface=control'))!
  }
  try {
    let page = await launch()
    const status = await page.evaluate(() => window.athena!.antigravity({ action: 'refresh' }))
    expect(status, status.message).toMatchObject({ authState: 'authenticated', authMethod: 'oauth-personal', accessModes: expect.arrayContaining(['ask']) })
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('button', { name: 'Add Account', exact: true }).click()
    await page.getByRole('button', { name: /^Google Antigravity/ }).click()
    const usage = page.getByRole('heading', { name: 'Google Antigravity Subscription Usage' }).locator('..').locator('..')
    await expect(usage.getByRole('progressbar').first()).toBeVisible({ timeout: 40_000 })
    const opus = status.models.find(model => /^claude-opus-/.test(model.id))
    const sonnet = status.models.find(model => /^claude-sonnet-/.test(model.id))
    expect(opus, 'Google Antigravity should offer Claude Opus').toBeDefined()
    expect(sonnet, 'Google Antigravity should offer Claude Sonnet').toBeDefined()
    await page.getByRole('button', { name: 'Conversation', exact: true }).click()
    const picker = page.getByRole('button', { name: 'Conversation model', exact: true })
    const googleModels = page.locator('.unified-model-group').filter({ hasText: 'Google Antigravity' })
    await picker.click()
    await googleModels.getByRole('option', { name: sonnet!.name, exact: true }).click()
    await expect.poll(() => page.evaluate(async () => (await window.athena!.getChat()).config?.model)).toBe(sonnet!.id)
    await picker.click()
    await googleModels.getByRole('option', { name: opus!.name, exact: true }).click()
    await expect.poll(() => page.evaluate(async () => (await window.athena!.getChat()).config?.model)).toBe(opus!.id)
    const id = await page.evaluate(async () => {
      const api = window.athena!, snapshot = await api.getChat(), id = snapshot.sessionId!
      const effort = await api.chatSession({ action: 'configure-effort', id, effort: 'high' })
      if (!effort.ok) throw Error(effort.message)
      const mode = await api.chatSession({ action: 'agent-mode', id, mode: 'ask' })
      if (!mode.ok) throw Error(mode.message)
      return id
    })
    await app!.close()
    app = undefined
    page = await launch()
    const recovery = await page.evaluate(async () => {
      const api = window.athena!
      const status = await api.antigravity({ action: 'status' }), snapshot = await api.getChat()
      return { status, id: snapshot.sessionId, config: snapshot.config, messages: snapshot.messages.length }
    })
    expect(recovery.id).toBe(id)
    expect(recovery.config).toMatchObject({ model: opus!.id, effort: 'high', agentMode: 'ask', accountRoute: { provider: 'antigravity', accountId: 'antigravity' } })
    expect(recovery.status.authState).toBe('authenticated')
    expect(recovery.status.models).toEqual(status.models)
    expect(recovery.messages).toBe(0)
  } finally { await app?.close() }
})
