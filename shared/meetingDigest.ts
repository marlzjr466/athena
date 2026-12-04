import type { MeetingSegment, MeetingSession } from './meetings'

import { presentationEvidence } from './meetingPresentation'

type Category='Decisions'|'Action items'|'Open questions'|'Requirements and issues'|'Discussion'
type Passage={category:Category;quote:string;source:MeetingSegment}
const word=(text:string)=>text.toLocaleLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function category(text:string):Category{
  if(/[?？]$/.test(text))return 'Open questions'
  if(/\b(?:agreed|decided|approved|napagkasunduan|sumang-ayon|pinagkasunduan)\b/i.test(text))return 'Decisions'
  if(/\b(?:will|I'll|we'll|assigned to|action item|responsible for|follow up|ako na|bahala|gagawin|asikasuhin)\b/i.test(text))return 'Action items'
  if(/\b(?:require[ds]?|requirement|must|block(?:ed|er)|unresolved|dependency|kailangan|problema)\b/i.test(text))return 'Requirements and issues'
  return 'Discussion'
}
function passages(segments:MeetingSegment[]){
  const rows:Passage[]=[],seen=new Set<string>()
  for(const source of [...segments].sort((a,b)=>a.start-b.start)){
    if(source.status!=='complete'||source.provisional||source.echoOf)continue
    const utterances=source.text.trim().match(/[^.!?？\n]+(?:[.!?？]+(?=\s|$)|$)|[^\n]+/gu)||[]
    for(const value of utterances){
      const quote=value.trim(),key=word(quote)
      if(!key||seen.has(key))continue
      seen.add(key);rows.push({source,quote,category:category(quote)})
    }
  }
  return rows
}
function cite(p:Passage,s:MeetingSession){
  const speaker=p.source.speakerOverride||s.speakers[p.source.source]||p.source.speaker
  const quote=p.quote.replace(/([\\`*_{}\[\]<>|])/g,'\\$1')
  return '- “'+quote+'” ('+new Date(p.source.start).toLocaleTimeString()+', '+speaker+')'
}
// Decisions and assignments require speech evidence. Presentation observations keep their own timestamps and attribution.
export function meetingDigest(s:MeetingSession,minutes:boolean){
  const all=passages(s.segments)
  const visual=presentationEvidence(s,minutes)
  if(!all.length&&!visual)return 'No finalized meeting speech is available yet.'
  const parts=[minutes?'## Meeting minutes':'## Meeting summary',s.title+' · '+new Date(s.startedAt||s.createdAt).toLocaleDateString()]
  let shown=0,size=0
  for(const type of ['Decisions','Action items','Requirements and issues','Open questions','Discussion'] as const){
    const group=all.filter(p=>p.category===type)
    if(!group.length)continue
    const selected=minutes?group:group.slice(0,type==='Discussion'?3:5),lines:string[]=[]
    for(const item of selected){const line=cite(item,s);if(size+line.length>60000)break;size+=line.length;lines.push(line);shown++}
    if(lines.length)parts.push('### '+type+'\n\n'+lines.join('\n'))
  }
  if(shown<all.length)parts.push('Showing '+shown+' of '+all.length+' distinct transcript passages.')
  if(visual)parts.push(visual)
  return parts.join('\n\n')
}
export function citedMeetingAnswer(s:MeetingSession,question:string,modelText:string,segments:MeetingSegment[]){
  const rows=passages(segments)
  if(!rows.length)return 'No finalized meeting speech is available yet.'
  const normalized=word(modelText)
  const cited=rows.filter(p=>word(p.quote).length>=12&&normalized.includes(word(p.quote))).slice(0,4)
  const stop=new Set(['what','that','they','there','were','with','about','meeting','please','would','should','said','talking','their','could','this','athena','mga','ano','natin'])
  const terms=word(question).split(' ').filter(t=>t.length>=3&&!stop.has(t))
  const ranked=rows.map(p=>({p,score:terms.reduce((n,t)=>n+Number((' '+word(p.quote)+' ').includes(' '+t+' ')),0)})).filter(e=>e.score).sort((a,b)=>b.score-a.score).slice(0,4).map(e=>e.p)
  const evidence=cited.length?cited:ranked
  if(!evidence.length)return /talking|discussion|what did i miss|pinag.usapan|napag.usapan/i.test(question)?meetingDigest(s,false):'I could not find a passage in the available transcript that answers that question.'
  const quotes=evidence.map(p=>cite(p,s)).join('\n')
  const suggestion=/what (?:should|could|can) I (?:say|answer|reply)|suggest|paano.*sagot|ano.*isasagot/i.test(question)
  return suggestion&&cited.length?'### Suggested response for your review\n\n'+modelText+'\n\n### Recorded evidence\n\n'+quotes:quotes
}
