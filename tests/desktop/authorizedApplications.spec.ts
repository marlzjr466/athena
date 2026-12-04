import { _electron as electron, expect, test } from '@playwright/test'
import { access, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('persists verified Godot and TextEdit entries across Settings and process restarts', async () => {
  test.skip(process.platform !== 'darwin' || !await access('/Applications/Godot.app').then(() => true, () => false), 'Requires installed macOS Godot and TextEdit')
  test.setTimeout(170_000)
  const profile = await mkdtemp(join(tmpdir(), 'athena-authorized-apps-e2e-'))
  const executablePath = process.env.ATHENA_AUTHORIZED_APPS_BINARY
  await writeFile(join(profile, 'settings.json'), JSON.stringify({ floatingEnabled: false, voiceEnabled: false, strictOffline: true, webAccess: { automaticStartup: false } }))
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined
  const launch = async () => {
    app = await electron.launch({ executablePath, args: [...(executablePath ? [] : ['.']), '--mute-audio', '--user-data-dir=' + profile], env: { ...process.env, ATHENA_TEST_DATA: profile } })
    await expect.poll(() => app!.windows().some(window => window.url().includes('surface=control')), { timeout: 25000 }).toBe(true)
    const page = app.windows().find(window => window.url().includes('surface=control'))!
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByText('Authorized applications', { exact: true }).click()
    return page
  }
  try {
    let page = await launch()
    await page.evaluate(() => window.athena!.setPermissionEnabled({ permission: 'applicationDetection', enabled: true }))
    await page.getByRole('button', { name: 'Find installed applications' }).click()
    const add = async (name: string) => {
      const select = page.getByRole('combobox', { name: 'Additional application' })
      await expect(select).toBeEnabled()
      await select.press('ArrowDown')
      await page.getByRole('option', { name, exact: true }).click()
      await page.getByRole('button', { name: 'Add Application' }).click()
      await expect(page.getByRole('status').filter({ hasText: `${name} added.` })).toBeVisible()
      await expect(page.getByRole('switch', { name: 'Allow ' + name })).toBeChecked()
    }
    await add('Godot')
    await page.getByRole('button', { name: 'Conversation', exact: true }).click()
    await expect(page.getByText('Authorized applications', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByText('Authorized applications', { exact: true }).click()
    await expect(page.getByRole('switch', { name: 'Allow Godot' })).toBeChecked()
    await app!.close(); app = undefined

    page = await launch()
    await expect(page.getByRole('switch', { name: 'Allow Godot' })).toBeChecked()
    await page.getByRole('switch', { name: 'Allow Godot' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Godot disabled.' })).toBeVisible()
    await app!.close(); app = undefined

    page = await launch()
    const godot = page.getByRole('switch', { name: 'Allow Godot' })
    await expect(godot).not.toBeChecked()
    await godot.click()
    await expect(godot).toBeChecked()
    await add('TextEdit')
    const persisted = async () => JSON.parse(await readFile(join(profile, 'settings.json'), 'utf8')).computerUse.authorizedApplications
    expect(await persisted()).toMatchObject([{ name: 'Godot', enabled: true }, { name: 'TextEdit', enabled: true }])
    await page.getByRole('button', { name: 'Remove Godot' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Godot removed.' })).toBeVisible()
    await app!.close(); app = undefined

    page = await launch()
    await expect(page.getByRole('switch', { name: 'Allow Godot' })).toHaveCount(0)
    await expect(page.getByRole('switch', { name: 'Allow TextEdit' })).toBeChecked()
    expect(await persisted()).toMatchObject([{ name: 'TextEdit', enabled: true }])
  } finally { await app?.close() }
})
