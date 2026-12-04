import type { MeetingSession } from './meetings'

export interface PresentationObservation { at:number; text:string; method?:'vision'|'local-text' }
const words=(text:string)=>text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

export function addPresentationObservation(s:MeetingSession,text:string,at:number,method:PresentationObservation['method']='local-text') {
  // Preserve numbers, code and punctuation in the evidence, including small slide revisions.
  const lines=text.trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  const value=lines.join('\n').slice(0,6000)
  if(!value)return false
  const list=s.presentationObservations??=[]
  const key=value.toLocaleLowerCase().replace(/\s+/g,' ').trim()
  const before=list.at(-1)?.text
  if(before){
    if(before.toLocaleLowerCase().replace(/\s+/g,' ').trim()===key)return false
    const previous=new Set(before.split('\n').map(words)), current=new Set(lines.map(words))
    const different=[...current].filter(w=>!previous.has(w)).length + [...previous].filter(w=>!current.has(w)).length
    if(different < Math.max(1,Math.floor(Math.max(current.size,previous.size)*0.12)))return false
  }
  // Maintain a bounded timeline but keep seeing new slides in long meetings.
  if(list.length>=240)list.splice(1,1)
  list.push({at,text:value,method})
  return true
}

export function presentationEvidence(s:MeetingSession,minutes:boolean,question?:string) {
  let rows=s.presentationObservations || []
  if(question){
    const past=/\b(?:earlier|previous|last|before|prior|previously|kanina|nakaraan)\b/i.test(question)
    const visual=/\b(?:slide|screen|presentation|slides|shared|shown|displayed|visual)\b/i.test(question)
    if(past && visual && rows.length>1)rows=rows.slice(0,-1)
    const stop=new Set('the what did was were that this from does can could you have about please screen shared presentation slide slides earlier previously previous said they their meeting which would should'.split(' '))
    const terms=new Set(words(question).split(' ').filter(w=>w.length>2 && !stop.has(w)))
    const ranked=rows.map(r=>({r,score:[...new Set(words(r.text).split(' '))].filter(w=>terms.has(w)).length}))
    const matches=ranked.filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.r.at-a.r.at).slice(0,2).map(x=>x.r)
    rows=matches.length ? matches : visual ? rows.slice(-1) : []
  }else if(!minutes)rows=rows.slice(-3)
  if(!rows.length)return ''
  // Markdown blockquotes distinguish screen evidence from the user's own notes.
  return '### Shared presentation\n\n'+rows.map(r=>{
    const lines=r.text.split('\n').slice(0,minutes?22:8)
    return new Date(r.at).toLocaleTimeString()+(r.method==='vision'?' · Visual description':' · On screen')+'\n\n'+lines.map(line=>'> '+line.replace(/([\\`*_{}\[\]<>|#!~])/g,'\\$1')).join('  \n')
  }).join('\n\n')
}
