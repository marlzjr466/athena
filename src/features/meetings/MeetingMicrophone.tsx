import { useEffect, useState } from 'react'
import type { MeetingActivity, MeetingSession } from '../../../shared/meetings'
import { MicrophoneSource } from '../../services/speech/audioDevices'

export function useMeetingActivity(){
  const [value,setValue]=useState<MeetingActivity>()
  useEffect(()=>{
    const api=window.meetings
    if(!api?.onActivity)return
    let live=true,received=false
    const off=api.onActivity(next=>{received=true;setValue(next)})
    void api.command({action:'activity'}).then(r=>{if(live&&!received)setValue(r.activity)}).catch(()=>{})
    return()=>{live=false;off()}
  },[])
  return value
}

// Owned by the main renderer even when the user leaves the meeting page or hides the window.
export function MeetingMicrophone(){
  const [session,setSession]=useState<MeetingSession>()
  useEffect(()=>{
    const api=window.meetings;if(!api)return
    let live=true,received=false
    const off=api.subscribe(s=>{received=true;setSession(s.session)})
    void api.command({action:'get'}).then(r=>{if(live&&!received)setSession(r.snapshot?.session)})
    return()=>{live=false;off()}
  },[])
  const id=session?.id, p=session?.preferences
  const active=!!(session?.awareness&&session.status==='recording'&&p?.microphone)
  const device=p?.deviceId, echo=p?.echoCancellation, noise=p?.noiseSuppression
  useEffect(()=>{
    const api=window.meetings;if(!active||!api||!id)return
    const captureId=crypto.randomUUID(),sessionId=id
    let closed=false,granted=false,inFlight=0,retries=0,routing=Promise.resolve()
    let ctx:AudioContext|undefined,input:MediaStreamAudioSourceNode|undefined,node:AudioWorkletNode|undefined,retry:ReturnType<typeof setTimeout>|undefined
    const fail=(message:string)=>{if(!closed)void api.command({action:'source-error',sessionId,source:'microphone',message})}
    const source=new MicrophoneSource(()=>({channelCount:1,echoCancellation:echo,noiseSuppression:noise}),()=>bind(),device==='default'?undefined:device)
    function bind(){routing=routing.then(async()=>{
      if(closed||!ctx||!node)return
      const stream=await source.getStream()
      if(closed)return
      input?.disconnect();input=ctx.createMediaStreamSource(stream);input.connect(node);retries=0
    }).catch(e=>{if(closed)return;if(++retries>3)fail(e instanceof Error?e.message:'Microphone unavailable.');else {clearTimeout(retry);retry=setTimeout(bind,700*retries)}})}
    void (async()=>{
      const r=await api.command({action:'capture-state',source:'microphone',sessionId,captureId,active:true})
      if(!r.ok)throw new Error(r.message);granted=true
      if(closed){await api.command({action:'capture-state',source:'microphone',sessionId,captureId,active:false});return}
      ctx=new AudioContext({sampleRate:24000})
      await ctx.audioWorklet.addModule(new URL('meeting-audio-worklet.js',window.location.href).href)
      if(closed)return
      node=new AudioWorkletNode(ctx,'meeting-pcm',{processorOptions:{stream:true}})
      node.port.onmessage=event=>{
        if(closed||inFlight>=4)return
        const bytes=new Uint8Array(event.data)
        inFlight++
        void api.command({action:'microphone-frame',sessionId,captureId,bytes,end:Date.now()})
          .then(reply=>{if(!reply.ok&&!closed&&reply.message!=='Microphone lease ended.')fail(reply.message||'Microphone input stopped.')})
          .catch(()=>fail('The meeting input connection failed.')).finally(()=>inFlight--)
      }
      const mute=ctx.createGain();mute.gain.value=0;node.connect(mute);mute.connect(ctx.destination)
      bind();await ctx.resume()
    })().catch(e=>fail(e instanceof Error?e.message:'Microphone initialization failed.'))
    return()=>{closed=true;clearTimeout(retry);source.close();input?.disconnect();node?.disconnect();if(ctx)void ctx.close().catch(()=>{})
      if(granted)void api.command({action:'capture-state',source:'microphone',sessionId,captureId,active:false})}
  },[id,active,device,echo,noise])
  return null
}
