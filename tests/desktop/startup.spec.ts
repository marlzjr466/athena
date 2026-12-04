import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

async function launchApp(profile: string, duration?: string) {
  const executablePath = process.env.ATHENA_TEST_EXECUTABLE
  const env: Record<string, string> = { ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string')), ATHENA_TEST_DATA: profile, ...(duration ? { ATHENA_SPLASH_DURATION_SECONDS: duration } : {}) }
  delete env.ELECTRON_RUN_AS_NODE
  return electron.launch({ executablePath, args: executablePath ? [`--user-data-dir=${profile}`] : ['.'], env, timeout: 30000 })
}

async function launch(startHidden = false, duration?: string, profile?: string) {
  profile ??= await mkdtemp(join(tmpdir(), 'athena-startup-'))
  if (startHidden) await writeFile(join(profile, 'settings.json'), JSON.stringify({ startHidden: true }))
  const app = await launchApp(profile, duration)
  await expect.poll(() => app.windows().some(page => page.url().includes('splash.html'))).toBe(true)
  const splash = app.windows().find(page => page.url().includes('splash.html'))!
  await expect(splash.locator('.splash')).toHaveClass(/playing/)
  return { app, splash }
}
async function nativeWindows(app: ElectronApplication) {
  return app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(window => ({
    url: window.webContents.getURL(), visible: window.isVisible(), opacity: window.getOpacity(),
  })))
}

test('cinematic startup shows the robot, gates activation, and crossfades to the workspace', async () => {
  const { app, splash } = await launch()
  const errors: string[] = []
  splash.on('pageerror', error => errors.push(error.message))
  try {
    expect(await splash.evaluate(() => window.athena)).toBeUndefined()
    await expect.poll(async () => (await nativeWindows(app)).length).toBe(4)
    expect((await nativeWindows(app)).filter(window => window.visible).map(window => window.url)).toEqual(['athena://renderer/splash.html'])
    await app.evaluate(({ app }) => app.emit('second-instance', {}, [], ''))
    expect((await nativeWindows(app)).filter(window => window.visible)).toHaveLength(1)
    await expect(splash.locator('.splash-character')).toHaveAttribute('data-model', 'robot', { timeout: 4000 })
    await expect(splash.locator('.splash-character canvas')).toHaveCount(1)
    expect(await splash.evaluate(() => performance.getEntriesByType('resource').some(entry => /\.(vrm|vrma)(?:[?#]|$)/.test(entry.name)))).toBe(false)
    await expect.poll(() => splash.evaluate(async () => Date.now() - (await window.athenaSplash!.getState()).startedAt), { intervals: [50] }).toBeGreaterThanOrEqual(4200)
    await expect(splash.locator('.splash-character')).toHaveClass(/revealed/)
    expect(await splash.locator('.splash-character').evaluate(element => Number(getComputedStyle(element).opacity))).toBeGreaterThan(.9)
    await splash.screenshot({ path: test.info().outputPath('startup-robot.png') })
    await expect.poll(async () => {
      const windows = await nativeWindows(app)
      return windows.some(window => window.url.includes('splash.html') && window.opacity < .95 && window.opacity > 0)
        && windows.some(window => window.url.includes('surface=control') && window.visible)
    }, { intervals: [50], timeout: 4000 }).toBe(true)
    await expect.poll(() => app.windows().length, { timeout: 4000 }).toBe(3)
    const control = app.windows().find(page => page.url().includes('surface=control'))!
    await expect(control.getByText('Athena is active')).toBeVisible()
    expect((await nativeWindows(app)).find(window => window.url.includes('surface=floating'))?.visible).toBe(true)
    await control.screenshot({ path: test.info().outputPath('startup-workspace.png') })
    expect(errors).toEqual([])
  } finally { await app.close() }
})

test('start-hidden remains hidden after a five-second introduction', async () => {
  const { app } = await launch(true, '5')
  try {
    await expect.poll(() => app.windows().length, { timeout: 10000 }).toBe(3)
    expect((await nativeWindows(app)).every(window => !window.visible)).toBe(true)
  } finally { await app.close() }
})

test('losing WebGL leaves the typography intro and still opens Athena', async () => {
  const { app, splash } = await launch(false, '5')
  try {
    await splash.locator('.splash-character canvas').evaluate(canvas =>
      canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
    await expect(splash.locator('.splash-character')).toHaveAttribute('data-fallback', 'true', { timeout: 4000 })
    await expect(splash.getByRole('heading', { name: 'Athena', exact: true })).toBeVisible()
    await expect.poll(() => app.windows().length, { timeout: 10000 }).toBe(3)
    expect((await nativeWindows(app)).find(window => window.url.includes('surface=control'))?.visible).toBe(true)
  } finally { await app.close() }
})

test('a later launch on the same boot opens the workspace without creating a splash', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'athena-startup-repeat-'))
  const first = await launch(false, '5', profile)
  await first.app.close()

  const app = await launchApp(profile, '8')
  const opened: string[] = []
  app.on('window', page => { opened.push(page.url()); page.on('load', () => opened.push(page.url())) })
  try {
    await expect.poll(async () => (await nativeWindows(app)).some(w => w.visible && w.url.includes('surface=control'))).toBe(true)
    expect((await nativeWindows(app)).some(w => w.url.includes('splash.html'))).toBe(false)
    expect(opened.some(url => url.includes('splash.html'))).toBe(false)
    // Showing the already-running workspace also bypasses the intro.
    await app.evaluate(({ app, BrowserWindow }) => {
      BrowserWindow.getAllWindows().find(window => window.webContents.getURL().includes('surface=control'))?.hide()
      app.emit('second-instance', {}, [], '')
    })
    await expect.poll(async () => (await nativeWindows(app)).some(w => w.visible && w.url.includes('surface=control'))).toBe(true)
  } finally { await app.close() }
})

test('closing Athena during its introduction releases the splash and exits', async () => {
  const { app } = await launch()
  const process = app.process()
  const closed = app.waitForEvent('close')
  await app.evaluate(({ app }) => app.quit())
  await closed
  expect(process.exitCode).toBe(0)
})

test('closing companion windows keeps My Notes and session deletion available until Quit', async () => {
  const { app } = await launch(false, '5')
  const child = app.process()
  try {
    await expect.poll(async () => (await nativeWindows(app)).filter(w => w.visible && w.url.includes('surface=control')).length, { timeout: 15000 }).toBe(1)
    const control = app.windows().find(page => page.url().includes('surface=control'))!
    await app.evaluate(({ BrowserWindow }) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (/surface=(floating|panel)$/.test(window.webContents.getURL())) window.close()
      }
    })
    await control.getByRole('button', { name: 'My Notes', exact: true }).click()
    await expect(control.getByText('No notes yet')).toBeVisible()
    await expect(control.locator('.note-error')).toHaveCount(0)
    await control.getByRole('button', { name: 'Conversation', exact: true }).click()
    const { sessionId } = await control.evaluate(() => window.athena!.getChat())
    const row = control.locator(`[data-conversation-id="${sessionId}"]`)
    await row.getByRole('button', { name: /^Options for / }).click()
    await control.getByRole('dialog', { name: 'Conversation options' }).getByRole('button', { name: 'Delete' }).click()
    await control.getByRole('dialog', { name: 'Delete', exact: true }).getByRole('button', { name: 'Delete' }).click()
    await expect(row).toHaveCount(0)
    const closed = app.waitForEvent('close')
    await app.evaluate(({ app }) => app.quit())
    await closed
    expect(child.exitCode).toBe(0)
  } finally {
    if (child.exitCode === null && child.signalCode === null) await app.close()
  }
})

test('both production preloads are self-contained for the Electron sandbox', async () => {
  for (const file of ['preload', 'splash']) {
    const source = await readFile(`out/preload/${file}.cjs`, 'utf8')
    expect(/require\(["']\.\//.test(source)).toBe(false)
  }
})
