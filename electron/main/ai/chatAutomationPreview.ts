import { AsyncLocalStorage } from 'node:async_hooks'
import type { ChatPreviewCommand, ChatPreviewUpdate } from '../../../shared/chatAutomation'
import type { PreviewFrame } from '../../../shared/automationPreview'
import type { Settings } from '../../../shared/settings'
import { APPLICATIONS, type AppIdentifier } from '../../../shared/desktopActions'
import { AutomationPreview, type PreviewTarget } from '../desktop/automationPreview'
import { browserApps, type BrowserApp } from '../desktop/desktopContext'
import { voiceComputerTargetKey, type VoiceComputerTarget } from '../desktop/voiceComputerAuthorization'
import type { MacOSScreenCapture } from '../screenCapture/macOSScreenCapture'

interface PreviewServices {
  capture: MacOSScreenCapture
  settings(): Settings['computerUse']
  allowed(target?: PreviewTarget): boolean
  selected(): string | undefined
  publish(update: ChatPreviewUpdate): void
  browserSelection(pin: VoiceComputerTarget, captureId: string, signal: AbortSignal): Promise<{tab: string; url?: string} | undefined>
}

interface Binding {
  pin: VoiceComputerTarget
  authorized(): boolean
  youtube: boolean
}

// Each visual task uses the production window stream and marks, with its own
// subscriber and lifetime. Navigating the chat UI only detaches the subscriber.
export class ChatPreviewTask {
  readonly preview: AutomationPreview
  private binding?: Binding
  private capture?: PreviewTarget
  private tab?: string
  private last?: PreviewFrame
  private check?: AbortController
  private verifiedCapture?: string
  private lastCheck = 0
  private monitor?: ReturnType<typeof setInterval>
  private revision = 0
  private pending = false
  private ended = false
  private closed = false
  private hidden = false
  private attached = false
  private expiry?: ReturnType<typeof setTimeout>

  constructor(readonly conversationId: string, readonly taskId: string, private s: PreviewServices, private remove: () => void) {
    this.preview = new AutomationPreview(s.capture, () => {
      const settings = s.settings()
      return {...settings, previewAutoShow: settings.previewAutoShow && this.visible() && !this.hidden}
    }, target => {
      if (!target || !this.visible() || this.hidden || !this.permitted(target)) return false
      this.capture = target
      this.monitor ??= setInterval(() => this.recheck(), 650)
      if (!this.browser() || this.verifiedCapture === target.captureId) return true
      void this.inspectTab(target)
      return false
    }, frame => { void this.receive(frame) })
  }

  bind(pin: VoiceComputerTarget, authorized: () => boolean, youtube = false) {
    if (voiceComputerTargetKey(pin) !== (this.binding && voiceComputerTargetKey(this.binding.pin)) || pin.capture !== this.binding?.pin.capture || youtube !== this.binding?.youtube) {
      this.invalidate()
      this.preview.dispose()
      this.capture = undefined
      this.tab = undefined
    }
    this.binding = {pin, authorized, youtube}
  }

  private visible() { return !this.ended && this.attached && this.s.selected() === this.conversationId }
  private permitted(target: PreviewTarget) {
    const bound = this.binding
    return !!bound && bound.authorized() && this.s.allowed(target) && this.s.settings().livePreview &&
      target.pid === bound.pin.pid && (!bound.pin.capture || target.captureId === bound.pin.capture) &&
      target.application === (bound.pin.applicationName ?? APPLICATIONS[bound.pin.app as AppIdentifier]?.name)
  }
  private invalidate() {
    this.revision++
    this.check?.abort()
    clearInterval(this.monitor)
    this.monitor = undefined
    this.verifiedCapture = undefined
    this.pending = false
    this.last = undefined
  }
  private browser() { return this.binding && browserApps.includes(this.binding.pin.app as BrowserApp) }

  private recheck() {
    const target = this.capture
    if (!target || !this.visible() || this.hidden || !this.permitted(target)) {
      this.invalidate()
      this.preview.hide()
    } else if (this.browser() && Date.now() - this.lastCheck > 500) {
      void this.inspectTab(target)
    }
  }

  private async inspectTab(target: PreviewTarget, frame?: PreviewFrame) {
    if (this.pending || !this.binding) return
    const bound = this.binding, revision = this.revision, check = this.check = new AbortController()
    this.pending = true
    const selection = await this.s.browserSelection(bound.pin, target.captureId, check.signal).catch(() => undefined)
    if (this.revision !== revision || this.ended) return
    this.pending = false
    this.lastCheck = Date.now()
    if (this.capture?.captureId !== target.captureId || !this.visible() || this.hidden || !this.permitted(target)) return
    const origin = selection?.url && URL.canParse(selection.url) ? new URL(selection.url).origin : undefined
    const tab = bound.pin.tab ?? this.tab
    if (!selection || tab && selection.tab !== tab ||
        bound.youtube && !['https://youtube.com','https://www.youtube.com'].includes(origin ?? '') ||
        bound.pin.url && (!origin || !URL.canParse(bound.pin.url) || new URL(bound.pin.url).origin !== origin)) {
      this.verifiedCapture = undefined
      this.last = undefined
      this.preview.hide()
      return
    }
    this.tab = selection.tab
    const restart = this.verifiedCapture !== target.captureId
    this.verifiedCapture = target.captureId
    if (restart) this.preview.show()
    else if (frame) { this.last = frame; this.send(frame,'active') }
  }
  private send(frame: PreviewFrame | null, state: ChatPreviewUpdate['state']) {
    if (this.attached && this.s.selected() === this.conversationId)
      this.s.publish({conversationId:this.conversationId, taskId:this.taskId, state, frame})
  }
  private async receive(frame: PreviewFrame | null) {
    if (this.ended) return
    const binding = this.binding, target = this.capture
    if (!frame || !this.visible() || !target || !binding || !this.permitted(target)) {
      this.last = undefined
      this.send(null, binding && this.s.settings().livePreview ? 'active' : 'closed')
      return
    }
    // ScreenCaptureKit identifies the window. Confirm the tab owning these
    // pixels before delivering them. Keep at most one AX check in flight.
    if (this.browser()) return this.inspectTab(target,frame)
    this.last = frame
    this.send(frame, 'active')
  }

  command(action: ChatPreviewCommand) {
    if (action === 'attach' || action === 'detach') this.attached = action === 'attach'
    if (this.ended) {
      if (action === 'attach' && this.last && this.capture && this.permitted(this.capture)) this.send(this.last, 'finished')
      return
    }
    if (action === 'hide' || action === 'show') this.hidden = action === 'hide'
    if (!this.attached || this.hidden) {
      this.invalidate()
      this.preview.hide()
    } else if (action === 'show' || this.s.settings().previewAutoShow) {
      if (this.binding) this.preview.show()
    } else if (this.binding) this.send(null, 'active')
  }

  finish(verified: boolean) {
    if (this.ended) return
    this.ended = true
    const still = verified && this.last && this.capture && this.permitted(this.capture) ? this.last : undefined
    this.invalidate()
    this.preview.dispose()
    this.last = still
    if (still) {
      this.send(still, 'finished')
      this.expiry = setTimeout(() => this.close(), 1800)
    } else this.close()
  }
  close() {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.expiry)
    this.ended = true
    this.invalidate()
    this.preview.dispose()
    this.send(null, 'closed')
    this.remove()
  }
}

export class ChatAutomationPreviews {
  readonly scope = new AsyncLocalStorage<ChatPreviewTask>()
  private tasks = new Map<string, ChatPreviewTask>()
  private attached?: string
  constructor(private services: PreviewServices) {}
  create(id: string, taskId: string) {
    this.tasks.get(id)?.close()
    const task = new ChatPreviewTask(id, taskId, this.services, () => {
      if (this.tasks.get(id) === task) this.tasks.delete(id)
    })
    this.tasks.set(id, task)
    if (this.attached === id) task.command('attach')
    return task
  }
  command(id: string, action: ChatPreviewCommand, taskId?: string) {
    if (action === 'detach') {
      if (id === this.attached) this.attached = undefined
    } else if (this.services.selected() !== id) return
    if (action === 'attach') {
      if (this.attached && this.attached !== id) this.tasks.get(this.attached)?.command('detach')
      this.attached = id
    }
    const task = this.tasks.get(id)
    if (task && (action === 'attach' || action === 'detach' || task.taskId === taskId)) task.command(action)
  }
  clear() { for (const task of this.tasks.values()) task.close() }
}
