import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startupIntro } from '../electron/main/startupIntro'

let profile: string
beforeEach(() => { profile = mkdtempSync(join(tmpdir(), 'athena-startup-intro-')) })
afterEach(() => { rmSync(profile, { recursive: true, force: true }) })

describe('startup intro history', () => {
  it('repeats only after a different installation or system boot', () => {
    const first = { installation: 'build-one', boot: 'boot-one' }
    expect(startupIntro(profile, first).show).toBe(true)
    const intro = startupIntro(profile, first)
    expect(intro.show).toBe(true)
    intro.markPresented()
    expect(startupIntro(profile, first).show).toBe(false)

    const afterRestart = { ...first, boot: 'boot-two' }
    expect(startupIntro(profile, afterRestart).show).toBe(true)
    startupIntro(profile, afterRestart).markPresented()
    expect(startupIntro(profile, afterRestart).show).toBe(false)

    const afterInstall = { ...afterRestart, installation: 'build-two' }
    expect(startupIntro(profile, afterInstall).show).toBe(true)
    startupIntro(profile, afterInstall).markPresented()
    expect(startupIntro(profile, afterInstall).show).toBe(false)
  })

  it('recognizes the same approximate boot time and tolerates an invalid marker', () => {
    const file = join(profile, 'startup-intro.json')
    writeFileSync(file, '{')
    const intro = startupIntro(profile, { installation: 'build', boot: 1000 })
    expect(intro.show).toBe(true)
    intro.markPresented()
    expect(startupIntro(profile, { installation: 'build', boot: 1300 }).show).toBe(false)
    expect(startupIntro(profile, { installation: 'build', boot: 13_000 }).show).toBe(true)
  })
})
