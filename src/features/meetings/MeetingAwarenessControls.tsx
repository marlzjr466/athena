import { useEffect, useState } from 'react'
import { AudioLines, Headphones, Mic } from 'lucide-react'
import { CustomSelect } from '../../components/ui/CustomSelect'
import type { MeetingActivity, MeetingCommand, MeetingPreferences, MeetingResult, MeetingSession, MeetingTarget } from '../../../shared/meetings'

export function useMeetingTargets(enabled:boolean){
  const [targets,setTargets]=useState<MeetingTarget[]>([]),[error,setError]=useState(''),[revision,refresh]=useState(0)
  useEffect(()=>{
    let closed=false
    const list=async()=>{try{const r=await window.meetings?.command({action:'targets'});if(!closed){setTargets(r?.targets||[]);setError(r?.ok?'':r?.message||'Application discovery unavailable.')}}catch{if(!closed)setError('Application discovery unavailable.')}}
    void list();const timer=enabled?setInterval(list,12000):undefined
    return()=>{closed=true;clearInterval(timer)}
  },[enabled,revision])
  return {targets,error,refresh:()=>refresh(n=>n+1)}
}
export function MeetingAwarenessControls({s,activity,command,targets,error,refresh,broad,cloud,setBroad,setCloud,advanced}:{
  s:MeetingSession;activity?:MeetingActivity;targets:MeetingTarget[];error:string;refresh:()=>void
  command:(c:MeetingCommand)=>Promise<MeetingResult>;broad:boolean;cloud:boolean;setBroad:(v:boolean)=>void;setCloud:(v:boolean)=>void;advanced:boolean
}){
  const p=s.preferences,active=s.status==='recording'
  const patch=(value:Partial<MeetingPreferences>)=>void command({action:'preferences',patch:value})
  const target=targets.find(t=>t.id===p.systemSource)
  function meter(source:'microphone'|'system',label:string){
    const m=activity?.[source],signal=!!m?.lastSignal
    const status=!p[source]?'Off':!active?'Idle':!m?.frames?'Waiting for samples':signal?'Signal received':'Receiving silence'
    return <div className="meeting-input">{source==='microphone'?<Mic size={15}/>:<Headphones size={15}/>}<span>{label}<small>{status}</small></span><meter aria-label={label+' activity'} min="0" max="1" value={active?m?.level||0:0}/></div>
  }
  return <div className="meeting-awareness-card">
    <div className="meeting-awareness-heading"><AudioLines size={19}/><strong>{active?'Listening':s.status==='paused'?'Listening paused':'Meeting Awareness'}</strong><small>{p.transcription==='openai'?'OpenAI · GPT Live Transcribe':p.transcription==='local'?'On-device Whisper':'Activity only'}</small></div>
    <div className="meeting-inputs">{meter('microphone','Your microphone')}{meter('system','Meeting participants')}</div>
    {active&&<small role="status">{activity?.method}{activity?.target?' · '+activity.target:''}</small>}
    {activity?.detail && ['recording','paused'].includes(s.status)&&<small role="status">{activity.detail}</small>}
    {!active&&<div className="meeting-setting-fields">
      <label><input type="checkbox" checked={p.system} onChange={e=>patch({system:e.target.checked})}/>Listen to meeting participants</label>
      {p.system&&<><div className="meeting-row"><CustomSelect menuPlacement="auto" ariaLabel="Meeting application" value={p.systemSource} options={[{value:'',label:'Choose meeting application'},...targets.map(t=>({value:t.id,label:t.name,description:t.playing?'Producing audio':undefined}))]} onChange={id=>{const item=targets.find(t=>t.id===id);patch({systemSource:id,captureMethod:item?.kind==='browser'?'tab':'auto'})}}/><button onClick={refresh}>Refresh apps</button></div>
        {error&&<small role="alert">{error}</small>}
        <CustomSelect menuPlacement="auto" ariaLabel="Meeting capture method" value={p.captureMethod} onChange={v=>patch({captureMethod:v as MeetingPreferences['captureMethod']})} options={[
          ...(target?.kind==='browser'?[{value:'tab',label:'Share one browser tab'}]:[]),
          {value:'auto',label:'Application audio · Automatic'},{value:'tap',label:'Core Audio process tap'},{value:'screen',label:'ScreenCaptureKit application audio'}]}/>
        {p.captureMethod==='tab'?<small>At start, choose the meeting tab in your browser and enable tab audio. Safari and some browsers may only offer application audio.</small>
          :target&&target.kind!=='conference'&&<label><input type="checkbox" checked={broad} onChange={e=>setBroad(e.target.checked)}/>Include all audio from {target.name}, including other tabs or windows.</label>}
      </>}
      <label><input type="checkbox" checked={p.aiConsent} onChange={e=>patch({aiConsent:e.target.checked})}/>Allow meeting summaries and answers</label>
      <label><input type="checkbox" checked={p.microphone} onChange={e=>patch({microphone:e.target.checked})}/>Include my microphone</label>
      <CustomSelect menuPlacement="auto" ariaLabel="Transcription provider and model" value={p.transcription} onChange={v=>patch({transcription:v as MeetingPreferences['transcription']})} options={[{value:'local',label:'Local Whisper · On this Mac'},{value:'openai',label:'OpenAI · GPT Live Transcribe'},{value:'off',label:'Activity meters only'}]}/>
      {p.transcription==='openai'&&<label><input type="checkbox" checked={cloud} onChange={e=>setCloud(e.target.checked)}/>Send audio from the selected sources to OpenAI for this meeting. API charges apply.</label>}
    </div>}
    {advanced&&<div className="meeting-setting-fields">
      <label><input type="checkbox" checked={p.awarenessEnabled} onChange={e=>patch({awarenessEnabled:e.target.checked})}/>Enable Meeting Awareness for this session</label>
      <label><input type="checkbox" checked={p.silent} onChange={e=>patch({silent:e.target.checked})}/>Silent meeting mode</label>
      <label><input type="checkbox" checked={p.noiseSuppression} onChange={e=>patch({noiseSuppression:e.target.checked})}/>Suppress microphone noise</label>
      <label><input type="checkbox" checked={p.echoCancellation} onChange={e=>patch({echoCancellation:e.target.checked})}/>Cancel microphone echo and hide duplicate participant speech</label>
      <label><input type="checkbox" checked={p.mixedLanguage} onChange={e=>patch({mixedLanguage:e.target.checked,language:'auto'})}/>Mixed English and Filipino</label>
      <CustomSelect menuPlacement="auto" ariaLabel="Transcription responsiveness" value={p.quality} onChange={v=>patch({quality:v as MeetingPreferences['quality']})} options={[{value:'responsive',label:'Shorter turns · lower latency'},{value:'balanced',label:'Balanced turns'},{value:'context',label:'Longer turns · more speech context'}]}/>
      <label>Meeting vocabulary<input key={s.id+'vocabulary'} defaultValue={p.vocabulary} maxLength={800} onBlur={e=>patch({vocabulary:e.target.value})} placeholder="Names, acronyms, technical terms"/></label>
      <small>Each source has its own speaker label. You can label individual transcript entries. Audio uses 24 kHz mono for live transcription and 16 kHz for local Whisper.</small>
    </div>}
    {(s.sentSeconds||activity?.sentSeconds||p.transcription==='openai')?<small>OpenAI audio sent · {((s.sentSeconds||activity?.sentSeconds||0)/60).toFixed(2)} min · estimated US${(((s.sentSeconds||activity?.sentSeconds||0)/60)*0.017).toFixed(4)}</small>:null}
  </div>
}
