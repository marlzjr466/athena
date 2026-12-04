// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { AuthorizedApplications, isInstalledAuthorized } from '../electron/main/desktop/authorizedApplications'
import { DesktopTools } from '../electron/main/desktop/desktopTools'
import type { InstalledApplication } from '../electron/main/desktop/installedApplications'
import { SettingsRepository } from '../electron/main/settingsRepository'
import { defaultSettings } from '../shared/settings'

const godot: InstalledApplication = { key: 'a'.repeat(64), legacyKey: 'b'.repeat(64), name: 'Godot', path: '/Applications/Godot.app', executable: '/Applications/Godot.app/Contents/MacOS/Godot', bundleId: 'org.godotengine.godot' }
const editor: InstalledApplication = { ...godot, key: 'c'.repeat(64), legacyKey: 'd'.repeat(64), name: 'TextEdit' }

it('migrates legacy grants, preserves unavailable entries and persists independent enable and remove actions', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'athena-authorized-apps-'))
  try {
    const repository = new SettingsRepository(directory)
    let prefs = { ...defaultSettings.computerUse, trustedInstalled: [godot.legacyKey] }
    repository.save({ ...defaultSettings, computerUse: prefs })
    let discovered = [godot, editor], mayDiscover = true
    const catalog = { list: vi.fn(async () => discovered), verify: vi.fn(async (target: InstalledApplication) => target) }
    const manager = new AuthorizedApplications(catalog, () => prefs, next => {
      repository.save({ ...defaultSettings, computerUse: next }); prefs = next
    }, () => mayDiscover, async () => undefined)

    expect(isInstalledAuthorized(prefs, godot)).toBe(true)
    expect(await manager.run({ action: 'list' })).toMatchObject({ saved: [{ name: 'Godot', enabled: true, available: true }], installed: [{ name: 'TextEdit' }] })
    expect(prefs.trustedInstalled).toEqual([])
    expect(isInstalledAuthorized(prefs, { ...godot, legacyKey: 'e'.repeat(64) })).toBe(true)
    await expect(manager.run({ action: 'add', key: godot.key })).rejects.toThrow('already in the authorized list')
    await expect(manager.run({ action: 'add', key: 'f'.repeat(64) })).rejects.toThrow('unavailable')
    await manager.run({ action: 'add', key: editor.key })
    prefs = new SettingsRepository(directory).load().computerUse
    expect(prefs.authorizedApplications.map(app => app.name)).toEqual(['Godot', 'TextEdit'])

    discovered = [editor]
    expect((await manager.run({ action: 'list' })).saved).toMatchObject([{ name: 'Godot', available: false, enabled: true }, { name: 'TextEdit', available: true, enabled: true }])
    mayDiscover = false
    await manager.run({ action: 'enable', key: godot.key, enabled: false })
    prefs = new SettingsRepository(directory).load().computerUse
    expect(isInstalledAuthorized(prefs, godot)).toBe(false)
    expect(isInstalledAuthorized(prefs, editor)).toBe(true)
    await manager.run({ action: 'remove', key: godot.key })
    prefs = new SettingsRepository(directory).load().computerUse
    expect(isInstalledAuthorized(prefs, godot)).toBe(false)
    expect(prefs.authorizedApplications.map(app => app.name)).toEqual(['TextEdit'])
  } finally { await rm(directory, { recursive: true, force: true }) }
})

it('revokes active installed-app operations and clears prior observations before re-authorization', async () => {
  let authorized = true
  const native = vi.fn(async () => ({ ok: true, message: 'Inspected', windowToken: 'old-window', elements: [{ label: 'Save', role: 'button', enabled: true }] }))
  const clear = vi.fn()
  const tools = new DesktopTools({ installedAction: native, forgetInstalledObservation: clear } as never, () => true, () => false, undefined, undefined,
    async target => { if (!authorized) throw new Error('Application authorization changed.'); return target })
  const signal = new AbortController().signal
  await tools.installedAction(godot, 'inspect', '', signal)
  const active = tools.installedSignal(godot.key, signal)
  authorized = false
  tools.revokeInstalledApplication(godot.key)
  expect(active.aborted).toBe(true)
  expect(clear).toHaveBeenCalledWith(godot.key)
  await expect(tools.installedAction(godot, 'open', '', signal)).rejects.toThrow('authorization changed')
  authorized = true
  await expect(tools.installedAction(godot, 'click', 'Save', signal)).rejects.toThrow('Inspect the installed application')
  expect(native).toHaveBeenCalledTimes(1)
})
