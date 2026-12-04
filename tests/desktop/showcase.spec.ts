import { test, expect, _electron as electron, type Page } from '@playwright/test'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// Read the real R3F scene without adding a production debug bridge.
async function inspectScene(page: Page, selector = 'canvas') {
  return page.evaluate((selector) => {
    const canvas = document.querySelector(selector)! as unknown as Record<string, unknown>
    let fiber = canvas[Object.keys(canvas).find(key => key.startsWith('__reactFiber$'))!] as any
    for (let i = 0; fiber && i < 14; i++, fiber = fiber.return) {
      let state = fiber.memoizedState
      for (let j = 0; state && j < 80; j++, state = state.next) {
        const root = state.memoizedState?.current?.get?.()
        if (!root?.scene) continue
        const names: string[] = []
        root.scene.traverse((object: any) => { if (object.name) names.push(object.name) })
        return {
          names,
          clearAlpha: root.gl.getClearAlpha(),
          opacity: Number((canvas as unknown as HTMLCanvasElement).style.opacity || 1),
          yaw: root.scene.getObjectByName('avatar-switch-transition')?.rotation.y ?? 0,
          avatarScale: (root.scene.getObjectByName('showcase-vroid-athena') ?? root.scene.getObjectByName('showcase-enhanced'))?.scale.x ?? null,
          avatarY: (root.scene.getObjectByName('showcase-vroid-athena') ?? root.scene.getObjectByName('showcase-enhanced'))?.position.y ?? null,
          camera: { position: root.camera.position.toArray(), rotation: root.camera.rotation.toArray().slice(0, 3), zoom: root.camera.zoom },
          viewportHeight: root.size.height,
          particleCount: root.scene.getObjectByName('showcase-particles')?.geometry.attributes.position.count ?? 0,
        }
      }
    }
    throw new Error('Scene is not ready')
  }, selector)
}

test('Athena fills the preview by default and the optional VRoid picker preserves imported avatars', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'athena-showcase-'))
  await writeFile(join(profile, 'settings.json'), JSON.stringify({ avatarVariant: 'vroid-athena', size: 280, pinned: true, randomActions: false, reduceOnBattery: false }))
  const env: Record<string, string> = { ...Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string')), ATHENA_TEST_DATA: profile }
  delete env.ELECTRON_RUN_AS_NODE
  const errors: string[] = []
  const launch = async () => {
    const executablePath = process.env.ATHENA_TEST_EXECUTABLE
    const app = await electron.launch({ executablePath, args: executablePath ? [`--user-data-dir=${profile}`] : ['.'], env, timeout: 30_000 })
    expect(await realpath(await app.evaluate(({ app }) => app.getPath('userData')))).toBe(await realpath(profile))
    await expect.poll(() => app.windows().filter(w=>/surface=(control|floating)/.test(w.url())).length,{timeout:30000}).toBe(2)
    const control = app.windows().find(page => page.url().includes('surface=control'))!
    const floating = app.windows().find(page => page.url().includes('surface=floating'))!
    for (const page of [control, floating]) {
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', message => {
        if (message.type() === 'error' && /Shader Error|VALIDATE_STATUS/i.test(message.text())) errors.push(message.text())
      })
    }
    await control.evaluate(()=>window.athena!.command('open-control'))
    await control.getByRole('button',{name:'My companion',exact:true}).click()
    await control.evaluate(()=>window.athena!.command('show'))
    await expect.poll(()=>floating.evaluate(async()=>(await window.athena!.getSnapshot()).visible),{timeout:30000}).toBe(true)
    return { app, control, floating }
  }

  let session = await launch()
  try {
    let { app, control, floating } = session
    const preview = () => inspectScene(control, '.showcase-viewport canvas')
    const panel = () => control.getByRole('complementary', { name: 'Choose your Avatar' })
    const snapshot = () => control.evaluate(() => window.athena!.getSnapshot())
    const appearance = () => control.getByRole('button', { name: 'Appearance', exact: true }).click()
    const companion = () => control.getByRole('button', { name: 'My companion', exact: true }).click()
    const toggle = () => control.getByRole('switch', { name: 'Enable VRoid Avatars' })
    const desktopControls = () => control.getByRole('complementary', { name: 'Companion settings' })
    const resize = (width: number) => app.evaluate(({ BrowserWindow }, width) =>
      BrowserWindow.getAllWindows().find(window => window.webContents.getURL().includes('surface=control'))!.setSize(width, 950), width)
    const fullPreview = () => control.locator('.companion-avatar-section').evaluate(section => {
      const bounds = section.querySelector('.showcase-preview')!.getBoundingClientRect()
      return Math.abs(bounds.width - section.clientWidth) < 2
    })
    const alignedCards = () => control.locator('.companion-page').evaluate(page => {
      const stage = page.querySelector('.companion-avatar-section')!.getBoundingClientRect()
      const controls = page.querySelector('.companion-settings-panel')!.getBoundingClientRect()
      const [first, second, third] = [...page.querySelectorAll('.feature-card')].map(card => card.getBoundingClientRect())
      const stacked = second.top > first.top
      return Math.abs(first.left - stage.left) < 1 && Math.abs(second.right - stage.right) < 1
        && (stacked ? controls.top > stage.bottom : controls.left > stage.right
          && Math.abs(controls.top - stage.top) < 1 && Math.abs(controls.bottom - stage.bottom) < 1
          && Math.abs(controls.left - third.left) < 1 && Math.abs(controls.right - third.right) < 1)
    })
    const pickerTitleFits = () => panel().getByRole('heading', { name: 'Choose your Avatar', exact: true }).evaluate(title => {
      const highlights = title.querySelector('span')!.getBoundingClientRect()
      const prefix = document.createRange()
      prefix.selectNode(title.firstChild!)
      return Math.abs(prefix.getBoundingClientRect().top - highlights.top) < 1
        && highlights.right <= title.getBoundingClientRect().right
    })
    const panelHeights = () => control.locator('.companion-layout').evaluate(layout =>
      Array.from(layout.querySelectorAll('.companion-avatar-section, .showcase-model-panel, .companion-settings-panel'),
        element => element.getBoundingClientRect().height))
    await control.emulateMedia({ reducedMotion: 'no-preference' })
    await resize(1450)
    expect((await snapshot()).settings).toMatchObject({ avatarVariant: 'classic', vroidAvatarsEnabled: false, size: 280, pinned: true })
    await expect(panel()).toHaveCount(0)
    await expect(control.getByRole('heading', { name: 'A little more you', exact: true })).toBeVisible()
    await expect.poll(fullPreview).toBe(true)
    await expect.poll(alignedCards).toBe(true)
    await expect(control.getByText('Athena is active')).toBeVisible()
    await expect(control.locator('.showcase-floor')).toBeVisible()
    await expect.poll(async () => (await preview()).names).toContain('athena-robot')
    await expect.poll(async () => (await preview()).particleCount).toBeGreaterThan(0)
    const first = await preview()
    expect(first.camera.rotation.every((value: number) => Math.abs(value) < .0001)).toBe(true)
    // Compare the projection to the previous 585 px stage at the same camera distance.
    expect(first.camera.position[2]).toBeCloseTo(4.1)
    const relativeSize = first.camera.zoom * first.viewportHeight / 585
    expect(relativeSize).toBeGreaterThanOrEqual(.60)
    expect(relativeSize).toBeLessThanOrEqual(.65)
    const desktopScene = await inspectScene(floating)
    expect(desktopScene.names).toContain('robot-face-glass')
    expect(desktopScene.particleCount).toBe(0)
    expect(desktopScene.clearAlpha).toBe(0)
    expect(desktopScene.camera.zoom).toBe(1)
    await control.getByRole('button', { name: 'Wave to Athena', exact: true }).click()
    await control.locator('.companion-page').screenshot({ path: test.info().outputPath('athena-preview.png') })
    const floatingBounds = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(window => window.webContents.getURL().includes('surface=floating'))!.getBounds())
    const originalBounds = await floatingBounds()

    await expect(desktopControls().locator('.setting-row').nth(2)).toContainText('Stay here')
    await expect(desktopControls().locator('.setting-row').nth(3).getByRole('switch', { name: 'Enable VRoid Avatars' })).toBeVisible()
    await expect(toggle()).toHaveAttribute('aria-checked', 'false')
    await toggle().click()
    await expect(toggle()).toHaveAttribute('aria-checked', 'true')
    await appearance()
    await expect(toggle()).toHaveAttribute('aria-checked', 'true')
    await companion()
    await expect(panel()).toBeVisible()
    await expect.poll(fullPreview).toBe(false)
    await expect.poll(alignedCards).toBe(true)
    await expect(panel().getByText('YOUR COMPANION', { exact: true })).toBeVisible()
    await expect(panel().getByRole('heading', { name: 'Choose your Avatar', exact: true })).toBeVisible()
    await expect.poll(pickerTitleFits).toBe(true)
    await expect(panel().getByText('Select the 3D companion that fits your style.', { exact: true })).toBeVisible()
    const defaults = () => control.getByRole('group', { name: 'Default Avatars' })
    const vroids = () => control.getByRole('group', { name: 'VRoid Avatars' })
    const addModel = () => vroids().getByRole('button', { name: 'Add Model' })
    const importModel = async (name: string) => {
      await addModel().click()
      await control.getByRole('button', { name: 'Choose .vrm file' }).click()
      await control.getByLabel('Model Name').fill(name)
      await control.getByRole('button', { name: 'Import Model' }).click()
      await expect(vroids().getByRole('button', { name, exact: true })).toBeEnabled({ timeout: 25_000 })
    }
    await expect(defaults().getByRole('button', { name: 'Athena' })).toHaveAttribute('aria-pressed', 'true')
    await expect(defaults().getByText('Default')).toBeVisible()
    await expect(vroids().getByRole('button')).toHaveCount(1)
    await expect(control.locator('.showcase-vroid-thumbnail')).toHaveCount(0)
    await expect(control.getByRole('heading', { name: 'Available avatars' })).toHaveCount(0)
    await expect.poll(async () => (await preview()).camera.zoom).toBe(.8)
    await control.locator('.companion-page').screenshot({ path: test.info().outputPath('athena-picker.png') })

    await app.evaluate(({ dialog }, file) => {
      // Use the app’s real import flow with a known .vrm file from the test fixture.
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [file] })) as typeof dialog.showOpenDialog
    }, resolve('src/assets/avatars/vroid-athena/model.vrm'))
    await importModel('Imported Athena Test')
    const imported = () => control.getByRole('button', { name: 'Imported Athena Test', exact: true })
    await expect(imported()).toBeEnabled({ timeout: 25_000 })
    await expect(control.locator('.showcase-vroid-thumbnail')).toHaveCount(1)
    const defaultHeights = await panelHeights()
    const defaultViewportHeight = (await preview()).viewportHeight
    await imported().click()
    await expect.poll(async () => (await inspectScene(floating)).names).toContain('athena-vroid')
    await expect.poll(async () => (await preview()).names).toContain('athena-vroid')
    const vrmScene = await preview()
    expect(vrmScene.camera.zoom).toBe(1)
    await expect.poll(panelHeights).toEqual(defaultHeights)
    await expect.poll(async () => (await preview()).viewportHeight).toBeCloseTo(defaultViewportHeight - 58)
    const selected = (await snapshot()).settings.avatarVariant
    expect(selected).toMatch(/^imported-/)
    expect(await floatingBounds()).toEqual(originalBounds)
    await control.getByRole('button', { name: 'Wave to Imported Athena Test', exact: true }).click()
    await expect.poll(async () => (await snapshot()).vroidActions?.session?.action).toBe('greeting')
    const oneModelHeights = await panelHeights()
    await importModel('Second VRM')
    await expect(addModel()).toHaveCount(0)
    await expect.poll(panelHeights).toEqual(oneModelHeights)
    await control.locator('.companion-layout').screenshot({ path: test.info().outputPath('vroid-limit.png') })
    const savedModels = (await snapshot()).importedAvatars?.map(model => model.id)
    expect(savedModels).toHaveLength(2)

    await resize(900)
    await expect(panel()).toBeVisible()
    await expect.poll(alignedCards).toBe(true)
    await expect.poll(pickerTitleFits).toBe(true)
    expect(await control.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const narrowHeights = await panelHeights()
    await defaults().getByRole('button', { name: 'Athena' }).click()
    await expect.poll(async () => (await preview()).names).toContain('athena-robot')
    await expect.poll(panelHeights).toEqual(narrowHeights)
    await imported().click()
    await expect.poll(async () => (await preview()).names).toContain('athena-vroid')
    await expect.poll(panelHeights).toEqual(narrowHeights)
    await toggle().click()
    await expect(toggle()).toHaveAttribute('aria-checked', 'false')
    expect((await snapshot()).settings).toMatchObject({ avatarVariant: 'classic', vroidAvatarsEnabled: false })
    await expect.poll(async () => (await inspectScene(floating)).names).toContain('athena-robot')
    expect((await snapshot()).importedAvatars?.map(model => model.id)).toEqual(savedModels)
    await companion()
    await expect(panel()).toHaveCount(0)
    await expect.poll(fullPreview).toBe(true)

    await app.close()
    session = await launch()
    ;({ app, control, floating } = session)
    expect((await snapshot()).settings).toMatchObject({ avatarVariant: 'classic', vroidAvatarsEnabled: false, size: 280, pinned: true })
    await expect(panel()).toHaveCount(0)
    await appearance()
    await toggle().click()
    await companion()
    await expect(imported()).toBeEnabled()
    await expect(addModel()).toHaveCount(0)
    await imported().click()
    await expect.poll(async () => (await inspectScene(floating)).names).toContain('athena-vroid')
    expect((await snapshot()).settings.avatarVariant).toBe(selected)
    await defaults().getByRole('button', { name: 'Athena' }).click()
    await expect.poll(async () => (await inspectScene(floating)).names).toContain('athena-robot')
    await vroids().getByRole('button', { name: 'Actions for Imported Athena Test' }).click()
    await control.getByRole('menuitem', { name: 'Rename' }).click()
    await control.getByLabel('Model Name').fill('Renamed VRM')
    await control.getByRole('button', { name: 'Save Name' }).click()
    await expect(vroids().getByRole('button', { name: 'Renamed VRM', exact: true })).toBeEnabled()
    expect((await snapshot()).importedAvatars?.[0].id).toBe(selected)
    await vroids().getByRole('button', { name: 'Actions for Renamed VRM' }).click()
    await control.getByRole('menuitem', { name: 'Delete' }).click()
    await control.getByRole('button', { name: 'Delete Model' }).click()
    await expect(addModel()).toBeVisible()
    expect((await snapshot()).importedAvatars?.map(model => model.name)).toEqual(['Second VRM'])
    expect(errors).toEqual([])
  } finally {
    await session.app.close()
    await rm(profile, { recursive: true, force: true })
  }
})
