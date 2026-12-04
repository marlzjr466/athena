import { z } from 'zod'

export const APPLICATIONS = {
  vscode: { name: 'Visual Studio Code', bundleId: 'com.microsoft.VSCode' },
  chrome: { name: 'Google Chrome', bundleId: 'com.google.Chrome' },
  safari: { name: 'Safari', bundleId: 'com.apple.Safari' },
  finder: { name: 'Finder', bundleId: 'com.apple.finder' },
  terminal: { name: 'Terminal', bundleId: 'com.apple.Terminal' },
  slack: { name: 'Slack', bundleId: 'com.tinyspeck.slackmacgap' },
  spotify: { name: 'Spotify', bundleId: 'com.spotify.client' },
  notes: { name: 'Notes', bundleId: 'com.apple.Notes' },
  cursor: {name:'Cursor',bundleId:'com.todesktop.230313mzl4w4u92'},
  edge: {name:'Microsoft Edge',bundleId:'com.microsoft.edgemac'},
  firefox: {name:'Firefox',bundleId:'org.mozilla.firefox'},
  teams: {name:'Microsoft Teams',bundleId:'com.microsoft.teams2'},
  word: {name:'Microsoft Word',bundleId:'com.microsoft.Word'},
  excel: {name:'Microsoft Excel',bundleId:'com.microsoft.Excel'},
  discord: {name:'Discord',bundleId:'com.hnc.Discord'},
  textedit: { name: 'TextEdit', bundleId: 'com.apple.TextEdit' },
  calculator: { name: 'Calculator', bundleId: 'com.apple.calculator' },
} as const
export const appIdentifierSchema = z.enum(Object.keys(APPLICATIONS) as [keyof typeof APPLICATIONS,...Array<keyof typeof APPLICATIONS>])
export type AppIdentifier = z.infer<typeof appIdentifierSchema>

export const webURLSchema = z.string().min(1).max(2048).transform((value, context) => {
  try {
    if (/\s|[\u0000-\u001f\u007f]|\\/.test(value) || !/^https?:\/\//i.test(value)) throw new Error()
    const url = new URL(value)
    if (!url.hostname || url.username || url.password) throw new Error()
    return url.href
  } catch {
    context.addIssue({ code: 'custom', message: 'Use an http:// or https:// URL without credentials, whitespace, or control characters.' })
    return z.NEVER
  }
})
export const applicationActionSchema = z.object({ app: appIdentifierSchema }).strict()
export const urlActionSchema = z.object({ url: webURLSchema }).strict()
export const notificationActionSchema = z.object({
  title: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(400),
}).strict()

export interface DesktopActionResult {
  ok: boolean
  status: 'completed' | 'submitted' | 'failed' | 'denied' | 'cancelled'
  message: string
}

export const accessibilityTargetSchema = z.object({ app: appIdentifierSchema }).strict()
export const accessibilityLabelSchema = accessibilityTargetSchema.extend({ label: z.string().trim().min(1).max(160) }).strict()
export const accessibleTextSchema = accessibilityLabelSchema.extend({ text: z.string().max(2000) }).strict()
export const accessibilityShortcutSchema = accessibilityTargetSchema.extend({ shortcut: z.enum(['copy', 'paste', 'select-all', 'save', 'undo', 'redo', 'enter', 'escape', 'tab']) }).strict()
export const windowOperationSchema = z.enum(['minimize','maximize','restore','move','close'])
export type WindowOperation = z.infer<typeof windowOperationSchema>
export const windowActionSchema = accessibilityTargetSchema.extend({operation:windowOperationSchema,x:z.number().int().min(-32768).max(32767).optional(),y:z.number().int().min(-32768).max(32767).optional()}).strict().refine(v=>v.operation!=='move'||(v.x!==undefined&&v.y!==undefined))
export const accessibilityScrollSchema = accessibilityTargetSchema.extend({ label: z.string().trim().min(1).max(160), direction: z.enum(['up', 'down']) }).strict()

export const visualPointSchema=z.object({x:z.number().int().nonnegative().max(8192),y:z.number().int().nonnegative().max(8192)}).strict()
export const visualGestureSchema=z.object({captureId:z.string().uuid(),app:appIdentifierSchema,label:z.string().trim().min(1).max(100),from:visualPointSchema,to:visualPointSchema.optional()}).strict()
export type VisualGesture=z.infer<typeof visualGestureSchema>
export const desktopRectSchema = z.object({ x: z.number().finite(), y: z.number().finite(), width: z.number().positive(), height: z.number().positive() })
export type DesktopRect = z.infer<typeof desktopRectSchema>
export interface AccessibleElement { focused?:boolean; searchField?:boolean; bounds?: DesktopRect; label: string; role: string; enabled: boolean; value?: string }
export interface AccessibilityInspection { app: string; window: string; elements: AccessibleElement[]; windowToken?: string }
export interface AccessibilityActionResult { ok: boolean; verified: boolean; message: string }

/** Only arithmetic keypad controls can inherit a routine input grant. */
export function routineCalculatorKey(speech:string,label:string,continuing=false):boolean {
  if (!/^(?:\d|[+−×÷=.]|add|plus|subtract|minus|multiply|divide|equals|all clear|clear(?: entry)?|point|decimal(?: point)?|change sign|percent)$/i.test(label.trim())) return false
  return calculatorInputRequested(speech,continuing)
}

export function calculatorInputRequested(speech:string,continuing=false):boolean {
  if (/\b(?:what if|how (?:do|would|can) I|if I|do not|don['’]t|huwag|wag|hypothetically|suppose|imagine|just tell me|without (?:using|opening))\b/i.test(speech)) return false
  if (/\b(?:click|press|tap|calculate|compute|work out|add|subtract|multiply|divide|kalkulahin|kuwentahin|kwentahin|pindutin|i-?calculate)\b/i.test(speech) ||
    /\b(?:do|use|using|gamit|gawin)\b/i.test(speech) && /\b(?:calculator|plus|minus|times|divided)\b|[+×÷]/i.test(speech))return true
  if(!continuing)return false
  // Only a mathematical expression on the keypad we were already using can
  // continue the grant. ASR may leave stray words before “how about …”.
  const expression=speech.toLowerCase().replace(/^(?:(?:how|what|\p{L}{1,12}) about|this time|ngayon naman|ngayon|paano naman)\s+/u,'')
    .replace(/^(?:(?:and|now|then|okay|ok|actually|next|naman)\s+)+/u,'').replace(/(?: (?:please|naman|for me))?[?!. ]*$/u,'').trim()
  const operands=expression.split(/\s+(?:plus|minus|times|multiplied by|divided by|over|dagdag|bawas|-)\s+|[+×÷*/−]|(?<=\d)-(?=\d)/u)
  const numberWord=/^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|point|isa|dalawa|tatlo|apat|lima|anim|pito|walo|siyam|sampu)$/u
  return operands.length===2 && operands.every(part=>/^\d+(?:[.,]\d+)*$/u.test(part.trim()) || part.trim().split(/[ -]+/u).every(word=>numberWord.test(word)))
}
