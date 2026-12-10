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

export function requestsChatComputer(text: string, project: boolean, followup = false, applications: readonly string[] = []) {
  const request = text.trim().replace(/^(?:please\s+|(?:can|could|would) you\s+)+/i, '')
  if (/^(?:explain|how (?:do|to|would|can|should)|write (?:a |the )?(?:script|test|function)|show me how|do not|don't)\b/i.test(request)) return false
  // A project goal often comes first, followed by a separate instruction
  // to operate the desktop. Ignore examples inside quotes and code.
  const prose = request.replace(/```[\s\S]*?```|`[^`\n]*`|"[^"\n]*"|“[^”]*”/g, ' ')
  const automationInstruction = /(?:^|[.!?;]\s+|\n+|,\s+(?:(?:and then|and|then)\s+)?|\s+(?:and then|and|then)\s+)(?:please\s+)?use\s+(?:the\s+)?(?:background\s+)?(?:desktop|browser|computer)\s+a{1,2}utomation\b/i
  if (/\b(?:no|without|do not|do[n’']t|never)\s+(?:(?:use|using|open|opening|inspect|inspecting|access|accessing|a|the|my|any)\s+)*(?:background\s+)?(?:browser|desktop|computer use)\b/i.test(prose)) return false
  if (automationInstruction.test(prose)) return true
  if (/\b(?:open|inspect|review|visit|check)\b[^.!?\n]{0,60}\b(?:jira|intranet)\b/i.test(prose) ||
      /\b(?:check|inspect|show|read)\b[^.!?\n]{0,60}\b(?:my screen|current screen)\b/i.test(prose) ||
      /\bvisually (?:verify|test|inspect|check)\b/i.test(prose) && !/\b(?:attached|uploaded|screenshot)\b/i.test(prose)) return true
  if (/\b(?:attached|provided|uploaded) (?:screen ?shots?|images?)\b/i.test(prose) &&
      !/\b(?:in (?:the |my )?(?:live|current) (?:browser|tab)|open (?:the |my )?(?:browser|website)|capture (?:a |another )?screenshot)\b/i.test(prose)) return false
  if (/\b(?:capture|take|show) (?:me )?(?:a |the |another )?screenshot (?:of|from)\b/i.test(prose)) return true
  if (applications.some(name=>name.trim() && prose.toLocaleLowerCase().includes(name.toLocaleLowerCase())) &&
      /\b(?:open|launch|control|inspect|click|scroll|press|type in|interact with)\b/i.test(prose)) return true
  // Attachment analysis, service verification and device testing use their own tools.
    // Project membership alone does not establish a desktop or browser target.
  return (!/\b(?:attached|attachment|screenshot|android|adb|emulator|api|backend|configuration)\b/i.test(prose) && chatComputerInstruction(prose)) ||
    /^(?:use (?:the |my )?(?:chrome|browser) (?:and |to )?)?search\b.{0,160}\b(?:in |on )?(?:youtube|chrome|firefox|safari|edge)\b/i.test(prose) ||
    /^use\s+(?:(?:my|the|that|this|already|open|existing|current|same)\s+)*(?:chrome|firefox|safari|edge|browser)\s+(?:tab|window)\b/i.test(prose) ||
    /^(?:in|on|using|with)\s+(?:(?:the|my|existing|same|current|authorized|open)\s+)*(?:chrome|firefox|safari|edge|calculator|vs code|godot|browser|app|window)\b.*\b(?:search|use|click|press|play|pause|type|enter|scroll|select|open|inspect|navigate|calculate)\b/is.test(prose) ||
    /\buse (?:only )?(?:the )?(?:youtube_window|calculate_in_window|target_window|cua_browser|cua_observe_app|athena_browser_action|athena_open_project_preview)\b/i.test(prose) ||
    project && /^(?:test|verify|retest)\b[^.!?\n]*\bin\s+(?:(?:my|the|existing|open)\s+)*(?:chrome|firefox|safari|edge)\b/i.test(prose) ||
    /\b(?:test|verify|retest|inspect|interact with|open|check)\b[^.!?\n]{0,80}\b(?:web\s*app(?:lication)?|website|webpage|browser|desktop (?:app(?:lication)?|window)|rendered (?:page|interface)|live preview)\b/i.test(prose) ||
    followup && /^(?:please )?(?:play|pause|resume|continue(?:[.! ]*$| (?:testing|the preview|in the same))|scroll|select|click|type|open another|next video|retest)\b/i.test(text.trim())
}
