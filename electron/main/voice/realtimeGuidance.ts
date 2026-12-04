import type { AccessibleElement, DesktopRect } from '../../../shared/desktopActions'
import type { realtimeTools } from '../../../shared/realtimeVoice'
import type { z } from 'zod'
import { ChatError } from '../ai/AIProvider'

type Guide = z.infer<typeof realtimeTools.guide_user.schema>
export type GuidedTarget = { bounds:DesktopRect; role?:string; label?:string }
export type GuidanceHistory = { document:string; shown:GuidedTarget[] }
export const requestsAnotherTarget = (utterance:string) =>
  /\b(?:another|a different|different one|next one|next button|next link|iba naman|ibang (?:button|pindutan)|isa pa)\b/i.test(utterance)

export function sameGuidedRegion(a:DesktopRect,b:DesktopRect){
  const width=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))
  const height=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y))
  const overlap=width*height
  if(!overlap)return false
  const smaller=Math.min(a.width*a.height,b.width*b.height)
  if(smaller<=36)return overlap>=smaller*0.8
  return overlap/(a.width*a.height+b.width*b.height-overlap)>=0.65
}

const words=(value:string):string[]=>value.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]
const roleOf=(value:string)=>value.toLowerCase().replace(/^(ax|controltype\.)/,'').replace(/\s/g,'')
export function chooseGuidanceTarget(page:AccessibleElement[],window:AccessibleElement[],guide:Guide,another:boolean,
  shown:GuidedTarget[],toScreen:(rect:DesktopRect)=>DesktopRect){
  const previous=shown.at(-1)
  const label=guide.label?.trim().toLowerCase()
  // A small model can copy the last label even when the user asks for a different example.
  const repeated=previous?.label?.toLowerCase()===label
  const generic=label && /^(?:(?:another|different|next|other|a|an|visible|any)\s+)*(?:one|button|link|text field|control)$/.test(label)
  const requestedLabel=another && (repeated || generic)?undefined:label
  const role=guide.role??(another && !requestedLabel?previous?.role:undefined)
  if(!role && !requestedLabel)throw new ChatError('Which kind of control should I point to?')
  const candidates=[...page.map(element=>({element,inPage:true})),...window.map(element=>({element,inPage:false}))]
    .filter(({element:e})=>e.enabled && e.bounds && e.bounds.width>0 && e.bounds.height>0 && (!role || roleOf(e.role).includes(roleOf(role))))
    .filter(({element:e})=>!another || !shown.some(mark=>sameGuidedRegion(toScreen(e.bounds!),mark.bounds)))
  let matches=candidates
  if(requestedLabel){
    const exact=candidates.filter(({element:e})=>e.label.toLowerCase()===requestedLabel)
    const tokens=words(requestedLabel)
    matches=exact.length?exact:candidates.filter(({element:e})=>{
      const searchable=words(e.label+' '+roleOf(e.role))
      return tokens.length>0 && tokens.every(word=>searchable.includes(word))
    })
  }
  if(matches.some(m=>m.inPage))matches=matches.filter(m=>m.inPage)
  const first=matches[0]
  if(!first)throw new ChatError(another?'No other matching visible control is available in this window.':'No visible control matched. Inspect this window or request a window image.')
  if(requestedLabel && matches.some(m=>!sameGuidedRegion(first.element.bounds!,m.element.bounds!)))
    throw new ChatError('Several visible controls match that name. Ask which one to point to.')
  return first
}
