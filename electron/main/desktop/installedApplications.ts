import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, readdir, realpath, stat } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, win32 } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'
import { ChatError } from '../ai/AIProvider'
import { knownApplication } from './desktopContext'

const execute = promisify(execFile)
export type InstalledOperation='open'|'inspect'|'click'|'set-text'|'scroll'|'shortcut'|'window'
export interface InstalledApplication { key:string; legacyKey:string; name:string; path:string; executable:string; bundleId?:string }
export interface RunningApplication { app:string; name:string; active?:boolean; path?:string }
const appName = z.string().trim().min(1).max(120)
const hash = (parts: Array<string | number>) => createHash('sha256').update(parts.join('\0')).digest('hex')
const bundleInfo = z.object({ CFBundleIdentifier: z.string().regex(/^[a-z\d][\w.-]{1,254}$/i), CFBundleExecutable: z.string().min(1).refine(value => !/[\\/\u0000]/.test(value) && value !== '.' && value !== '..') })
export class InstalledApplications {
  private cache?: { at:number; apps:InstalledApplication[] }
  async list(signal:AbortSignal, refresh = false):Promise<InstalledApplication[]> {
    signal.throwIfAborted()
    if (!refresh && this.cache && Date.now()-this.cache.at<30_000) return this.cache.apps
    const entries:Array<{name:string;path:string}> = []
    if (process.platform==='darwin') {
      const directories=['/Applications','/Applications/Utilities','/System/Applications','/System/Applications/Utilities',join(homedir(),'Applications')]
      for (const dir of directories) {
        signal.throwIfAborted()
        const files = await readdir(dir,{withFileTypes:true}).catch(()=>[])
        for (const entry of files) if (entry.isDirectory() && entry.name.endsWith('.app'))
          entries.push({name:basename(entry.name,'.app'),path:join(dir,entry.name)})
      }
    } else if (process.platform==='win32') {
      // Resolve registered shell applications. Entries without a plain executable target need a dedicated adapter.
      const script = "$ErrorActionPreference='Stop';$apps=(New-Object -ComObject Shell.Application).NameSpace('shell:AppsFolder');@($apps.Items() | ForEach-Object {$p=$_.ExtendedProperty('System.Link.TargetParsingPath');if($p -and [IO.Path]::GetExtension($p) -eq '.exe'){@{name=$_.Name;path=$p}}}) | ConvertTo-Json -Compress"
      const binary=win32.join(process.env.SystemRoot ?? 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
      const {stdout}=await execute(binary,['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{signal,timeout:6000,windowsHide:true,maxBuffer:512*1024})
      const rows=JSON.parse(stdout.trim()||'[]')
      entries.push(...z.array(z.object({name:z.string(),path:z.string()})).parse(Array.isArray(rows)?rows:[rows]).filter(e=>/^[A-Za-z]:\\/.test(e.path)))
    }
    const found=new Map<string,InstalledApplication>()
    const candidates = entries.slice(0, 1000)
    for (let i = 0; i < candidates.length; i += 8) {
      const apps = await Promise.all(candidates.slice(i, i + 8).map(entry => this.identify(entry, signal).catch(() => undefined)))
      signal.throwIfAborted()
      for (const app of apps) if (app && !found.has(app.key)) found.set(app.key, app)
    }
    const apps=Array.from(found.values()).sort((a,b)=>a.name.localeCompare(b.name))
    this.cache={at:Date.now(),apps}
    return apps
  }
  private async identify(entry: { name: string; path: string }, signal: AbortSignal): Promise<InstalledApplication | undefined> {
    signal.throwIfAborted()
    const name = appName.parse(entry.name), path = await realpath(entry.path)
    const mac = process.platform === 'darwin'
    if (mac && path !== entry.path) return
    const infoPath = mac ? join(path, 'Contents', 'Info.plist') : path
    const identity = await stat(infoPath)
    if (!identity.isFile()) return
    let executable = path, bundleId: string | undefined
    if (mac) {
      if (await realpath(infoPath) !== infoPath || identity.size > 1024 * 1024) return
      const { stdout } = await execute('/usr/bin/plutil', ['-convert', 'json', '-o', '-', infoPath], { signal, timeout: 3000, maxBuffer: 1024 * 1024 })
      const info = bundleInfo.parse(JSON.parse(stdout))
      bundleId = info.CFBundleIdentifier
      executable = join(path, 'Contents', 'MacOS', info.CFBundleExecutable)
      if (await realpath(executable) !== executable || !(await stat(executable)).isFile()) return
      await access(executable, constants.X_OK)
    } else if (win32.extname(executable).toLowerCase() !== '.exe') return
    const nativeId = bundleId ?? win32.basename(executable, win32.extname(executable))
    if (knownApplication({ app: nativeId, name })) return
    signal.throwIfAborted()
    // Pin the identity to the canonical installation. File timestamps and
    // inodes may change during updates without changing the application.
    const key = hash([process.platform, mac ? executable : executable.toLowerCase(), nativeId.toLowerCase()])
    const legacyKey = createHash('sha256').update([path,identity.dev,identity.ino,identity.size,identity.mtimeMs].join('|')).digest('hex')
    return { key, legacyKey, name, path, executable, bundleId }
  }
  async verify(target: InstalledApplication, signal: AbortSignal): Promise<InstalledApplication> {
    const app = await this.identify(target, signal).catch(() => undefined)
    signal.throwIfAborted()
    if (!app || app.key !== target.key) throw new ChatError('The installed application changed or is unavailable. Refresh Authorized applications.')
    return app
  }
  async resolve(name:string,allowed:(app:InstalledApplication)=>boolean,signal:AbortSignal) {
    const term=appName.parse(name).toLowerCase()
    const matches=(await this.list(signal)).filter(app=>app.name.toLowerCase()===term && allowed(app))
    if(matches.length!==1)throw new ChatError('Choose a unique installed application under AI → Computer use → Authorized applications.')
    const app=await this.verify(matches[0], signal)
    if (!allowed(app)) throw new ChatError('Application authorization changed.')
    return app
  }
  async foreground(active:RunningApplication,allowed:(app:InstalledApplication)=>boolean,signal:AbortSignal) {
    if (!active.path) return
    const normalize = (path: string) => process.platform === 'win32' ? path.toLowerCase() : path
    const path = await realpath(active.path).catch(() => undefined)
    if (!path) return
    const target = (await this.list(signal)).find(app => normalize(app.path) === normalize(path) && (!app.bundleId || app.bundleId === active.app) && allowed(app))
    if (!target) return
    const verified = await this.verify(target, signal)
    if (allowed(verified)) return verified
  }
}
