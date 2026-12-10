import { dialog, shell, safeStorage, type BrowserWindow } from 'electron'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, freemem, totalmem } from 'node:os'
import { join } from 'node:path'
import { IPC } from '../../../shared/ipcChannels'
import { localCommandSchema, recommendedModels, type LocalCommandResult } from '../../../shared/managedLocal'
import type { LocalAISettings, LocalStatus } from '../../../shared/localAI'
import { ManagedModels } from './managedModels'
import { freeDisk, lookupModels } from './huggingFaceModels'
import { installedMacVoices } from './ollamaService'
import { latestPromptUsage } from './contextEngineRuntime'

export class ModelHubCredential {
  private path: string
  constructor(root: string) {
    this.path = join(root, 'hub-credential.bin')
  }
  get configured() {
    return existsSync(this.path)
  }
  read() {
    if (!this.configured) return undefined
    if (!safeStorage.isEncryptionAvailable()) throw new Error('System credential storage is unavailable.')
    return safeStorage.decryptString(readFileSync(this.path))
  }
  set(token: string) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('System credential storage is unavailable.')
    writeFileSync(this.path + '.tmp', safeStorage.encryptString(token), { mode: 0o600 })
    renameSync(this.path + '.tmp', this.path)
  }
  remove() {
    rmSync(this.path, { force: true })
  }
}

export function localStatusReader(
  manager: ManagedModels,
  credentials: ModelHubCredential,
  settings: () => LocalAISettings,
  mlx: () => LocalStatus['models']
) {
  let voices: ReturnType<typeof installedMacVoices> | undefined
  return async (): Promise<LocalStatus> => {
    const rt = manager.runtime
    const [gpu, free, macVoices] = await Promise.all([
      rt.hardware(),
      freeDisk(manager.root),
      (voices ??= installedMacVoices()),
    ])
    return {
      connected: rt.available,
      message:
        manager.storageNotice ?? (rt.available ? 'Bundled llama.cpp is ready.' : 'No compatible runtime is installed.'),
      models: [...manager.list(), ...mlx()],
      arch: process.arch,
      totalMemoryBytes: totalmem(),
      freeMemoryBytes: freemem(),
      lastPromptUsage: latestPromptUsage(),
      macVoices,
      whisperInstalled: [
        '/opt/homebrew/bin/whisper-cli',
        '/usr/local/bin/whisper-cli',
        '/opt/homebrew/bin/whisper-cpp',
        '/usr/local/bin/whisper-cpp',
      ].some(existsSync),
      whisperModelAvailable: !!settings().speechModelPath && existsSync(settings().speechModelPath),
      macSpeechAvailable: process.platform === 'darwin' && existsSync('/usr/bin/say'),
      managed: {
        version: rt.version,
        available: rt.available,
        platform: process.platform,
        cpus: availableParallelism(),
        freeDisk: free,
        gpu: gpu.names,
        gpuMemory: gpu.memory,
        unifiedMemory: process.platform === 'darwin' && process.arch === 'arm64',
        runtime: rt.status,
        transfer: manager.progress,
        credential: credentials.configured,
        legacy: manager.legacyNames(),
      },
    }
  }
}
export function registerLocalManagement(
  handle: (channel: string, callback: (input: unknown) => unknown) => void,
  win: BrowserWindow,
  manager: ManagedModels,
  credential: ModelHubCredential,
  status: () => Promise<LocalStatus>
) {
  handle(IPC.localStatus, status)
  handle(IPC.localManage, async (raw): Promise<LocalCommandResult> => {
    const parsed = localCommandSchema.safeParse(raw)
    if (!parsed.success) return { ok: false, message: 'Invalid local model operation.' }
    const cmd = parsed.data
    try {
      switch (cmd.action) {
        case 'model-card':
          await shell.openExternal('https://huggingface.co/' + cmd.repo + '/tree/' + cmd.revision)
          return { ok: true, message: 'Opened the model repository.' }
        case 'lookup':
          return {
            ok: true,
            message: 'Repository files loaded.',
            files: await lookupModels(cmd.repo, credential.read()),
          }
        case 'credential':
          credential.set(cmd.token)
          return { ok: true, message: 'Read token saved in system-protected storage.' }
        case 'credential-remove':
          credential.remove()
          return { ok: true, message: 'Read token removed.' }
        case 'download': {
          const pinned = recommendedModels.find(
            (m) => m.repo === cmd.repo && m.file === cmd.file && m.revision === cmd.revision
          )
          const model =
            pinned ??
            (await lookupModels(cmd.repo, credential.read(), cmd.revision)).find(
              (m) => m.file === cmd.file && m.revision === cmd.revision
            )
          if (!model) throw new Error('The verified model file is unavailable.')
          const choice = await dialog.showMessageBox(win, {
            type: 'question',
            title: 'Download model',
            message: 'Download ' + model.label + '?',
            detail:
              (model.bytes / 1024 ** 3).toFixed(2) +
              ' GiB · ' +
              model.repo +
              '\nReview the model card and license (' +
              model.license +
              ') at https://huggingface.co/' +
              model.repo +
              ' before accepting. This download contacts Hugging Face.',
            buttons: ['Cancel', 'Accept license and download'],
            cancelId: 0,
            defaultId: 0,
          })
          if (choice.response !== 1) return { ok: false, message: 'Download cancelled.' }
          manager.download(model)
          return { ok: true, message: 'Download started.' }
        }
        case 'pause':
          await manager.pause()
          return { ok: true, message: 'Download paused.' }
        case 'resume':
          manager.resume()
          return { ok: true, message: 'Download resumed.' }
        case 'cancel':
          await manager.cancel()
          return { ok: true, message: 'Transfer cancelled and partial file removed.' }
        case 'import':
        case 'projector': {
          const result = await dialog.showOpenDialog(win, {
            title: cmd.action === 'import' ? 'Import GGUF model' : 'Attach GGUF vision projector',
            properties: ['openFile'],
            filters: [{ name: 'GGUF', extensions: ['gguf'] }],
          })
          if (result.canceled || !result.filePaths[0]) return { ok: false, message: 'Selection cancelled.' }
          if (cmd.action === 'import') await manager.register(result.filePaths[0])
          else if ('model' in cmd) await manager.test(cmd.model, result.filePaths[0])
          return { ok: true, message: 'Validated with the managed runtime.' }
        }
        case 'migrate':
          await manager.migrate(cmd.model)
          return { ok: true, message: 'Original GGUF validated and linked in place.' }
        case 'load':
          await manager.load(cmd.model)
          return { ok: true, message: 'Model loaded.' }
        case 'unload':
          await manager.runtime.unload(cmd.model)
          return { ok: true, message: 'Model unloaded.' }
        case 'configure':
          manager.configure(cmd.model, cmd.config)
          return { ok: true, message: 'Runtime configuration saved.' }
        case 'test':
          return { ok: true, message: 'Runtime probe passed · ' + (await manager.test(cmd.model)).join(', ') }
        case 'reveal':
          shell.showItemInFolder(manager.record(cmd.model).path)
          return { ok: true, message: 'Model location revealed.' }
        case 'remove': {
          const model = manager.list().find((m) => m.name === cmd.model)
          if (!model) throw new Error('Model is unavailable.')
          const choice = await dialog.showMessageBox(win, {
            type: 'warning',
            title: 'Remove model',
            message: 'Remove ' + model.label + '?',
            detail:
              model.source === 'downloaded'
                ? 'Permanently deletes the downloaded GGUF file.'
                : 'Unlinks the model from Athena. The original files stay in place.',
            buttons: ['Cancel', 'Remove'],
            cancelId: 0,
            defaultId: 0,
          })
          if (choice.response !== 1) return { ok: false, message: 'Removal cancelled.' }
          await manager.remove(cmd.model)
          return { ok: true, message: 'Model removed.' }
        }
      }
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error && !/https?:\/\/|hf_[a-zA-Z0-9]+|\/(Users|home)\//.test(error.message)
            ? error.message
            : 'Local operation failed. Check the file, repository access and available storage.',
      }
    }
  })
}
