import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { uptime } from 'node:os'
import { join } from 'node:path'
import { log } from './logger'

interface StartupIntroIdentity {
  installation: string
  boot: string | number
}

function bootSession(): StartupIntroIdentity['boot'] {
  try {
    if (process.platform === 'darwin') {
      const uuid = execFileSync('/usr/sbin/sysctl', ['-n', 'kern.bootsessionuuid'], { encoding: 'utf8', timeout: 500 }).trim()
      if (uuid) return uuid
    }
    if (process.platform === 'linux') {
      const id = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()
      if (id) return id
    }
  } catch { /* Fall back to the system boot time if a boot ID is unavailable. */ }
  return Date.now() - uptime() * 1000
}

export function startupIntroIdentity(version: string, appPath: string, packaged: boolean): StartupIntroIdentity {
  let installation = JSON.stringify([version, appPath])
  if (packaged) {
    try {
      const executable = statSync(process.execPath)
      installation = JSON.stringify([version, appPath, executable.ino, executable.birthtimeMs, executable.mtimeMs])
    } catch { /* Version and path still distinguish a different installation. */ }
  }
  return { installation, boot: bootSession() }
}

export function startupIntro(directory: string, identity: StartupIntroIdentity) {
  const path = join(directory, 'startup-intro.json')
  let previous: Partial<StartupIntroIdentity> | null = null
  try { previous = JSON.parse(readFileSync(path, 'utf8')) }
  catch { /* A missing or invalid marker leaves the introduction available. */ }
  const sameBoot = typeof identity.boot === 'number' && typeof previous?.boot === 'number'
    ? Math.abs(identity.boot - previous.boot) < 2000
    : previous?.boot === identity.boot
  return {
    show: !(sameBoot && previous?.installation === identity.installation),
    markPresented() {
      const temporary = `${path}.tmp`
      try {
        mkdirSync(directory, { recursive: true, mode: 0o700 })
        writeFileSync(temporary, JSON.stringify(identity), { mode: 0o600 })
        renameSync(temporary, path)
      } catch {
        log('startup.intro_marker_failed')
        try { rmSync(temporary, { force: true }) } catch { /* Startup can continue. */ }
      }
    },
  }
}
