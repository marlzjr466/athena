import { useEffect, useState } from 'react'
import type { MeetingResult } from '../../../shared/meetings'
import { MessageMarkdown } from '../chat/MessageMarkdown'

export function FloatingMeetingReply(){
  const [reply,setReply]=useState<MeetingResult['reply']>()
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{
    const api=window.meetings
    if(!api)return
    let revision=0
    const refresh=async()=>{
      const current=++revision
      const result=await api.command({action:'private-reply'}).catch(()=>undefined)
      if(current===revision)setReply(result?.reply)
    }
    const off=api.onNotesChanged?.(refresh)
    void refresh()
    return ()=>{revision++;off?.()}
  },[])
  async function decide(id:string,allow:boolean){
    setBusy(true);setError('')
    try{
      const result=await window.meetings?.command({action:'meeting-start-decision',id,allow})
      if(!result?.ok)throw Error(result?.message || 'Athena could not start meeting notes.')
    }catch(e){setError(e instanceof Error?e.message:'Meeting request failed.')}finally{setBusy(false)}
  }
  return reply?<article className="meeting-floating-answer" aria-live="polite"><h2>{reply.title}</h2><MessageMarkdown content={reply.text} stripSources={false}/>
    {reply.confirmationId && <div className="permission-actions"><button className="button primary" disabled={busy} onClick={()=>void decide(reply.confirmationId!,true)}>Start taking notes</button><button className="button secondary" disabled={busy} onClick={()=>void decide(reply.confirmationId!,false)}>Not now</button></div>}
    {error && <p role="alert">{error}</p>}
  </article>:error?<p role="alert">{error}</p>:null
}
