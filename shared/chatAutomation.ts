import type { PreviewFrame } from './automationPreview'
import { chatComputerInstruction } from './applicationAutomation'

export interface ChatPreviewUpdate {
  conversationId: string
  taskId: string
  state: 'active' | 'finished' | 'closed'
  frame: PreviewFrame | null
}

export type ChatPreviewCommand = 'attach' | 'detach' | 'hide' | 'show'

export function isProjectPreviewAddress(url: URL) {
  return (url.protocol === 'http:' || url.protocol === 'https:') &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    Number(url.port) >= 1024 && !url.username && !url.password
}

export function requestsChatComputer(text: string, project: boolean, followup = false) {
  const request = text.trim().replace(/^(?:please\s+|(?:can|could|would) you\s+)+/i, '')
  if (/^(?:explain|how (?:do|to|would|can|should)|write (?:a |the )?(?:script|test|function)|show me how|do not|don't)\b/i.test(request)) return false
  // A project goal often comes first, followed by a separate instruction
  // to operate the desktop. Ignore examples inside quotes and code.
  const prose = request.replace(/```[\s\S]*?```|`[^`\n]*`|"[^"\n]*"|“[^”]*”/g, ' ')
  const automationInstruction = /(?:^|[.!?;]\s+|\n+|,\s+(?:and\s+)?|\s+and\s+)(?:please\s+)?use\s+(?:the\s+)?(?:desktop|browser|computer)\s+a{1,2}utomation\b/i
  if (automationInstruction.test(prose)) return true
  return chatComputerInstruction(request) ||
    /^(?:use (?:the |my )?(?:chrome|browser) (?:and |to )?)?search\b.{0,160}\b(?:in |on )?(?:youtube|chrome|firefox|safari|edge)\b/i.test(request) ||
    /^use\s+(?:(?:my|the|that|this|already|open|existing|current|same)\s+)*(?:chrome|firefox|safari|edge|browser)\s+(?:tab|window)\b/i.test(request) ||
    /^(?:in|on|using|with)\s+(?:(?:the|my|existing|same|current|authorized|open)\s+)*(?:chrome|firefox|safari|edge|calculator|vs code|godot|browser|app|window)\b.*\b(?:search|use|click|press|play|pause|type|enter|scroll|select|open|inspect|navigate|calculate)\b/is.test(request) ||
    /\buse (?:only )?(?:the )?(?:youtube_window|calculate_in_window|target_window|cua_browser|cua_observe_app|athena_browser_action|athena_open_project_preview)\b/i.test(request) ||
    project && /^(?:test|verify|retest)\b[^.!?\n]*\bin\s+(?:(?:my|the|existing|open)\s+)*(?:chrome|firefox|safari|edge)\b/i.test(request) ||
    project && /\b(?:launch|run|test|verify|retest|interact with)\b.{0,80}\b(?:app(?:lication)?|interface|UI|browser|form|preview)\b/i.test(text) ||
    followup && /^(?:please )?(?:play|pause|resume|scroll|select|click|type|open another|next video|retest)\b/i.test(text.trim())
}
