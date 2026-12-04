import type { Page } from '@playwright/test'

type Fixture = {
  speak(wav:string):Promise<void>
  drop():void
  started:number
  bargeIns:number
  seededName:boolean
  outputs:number
  images:number
  marks:string[]
  timeline: {kind:string;start?:number;end?:number;received:number}[]
}
declare global { interface Window { syntheticMemoryInput:Fixture } }

export async function installSyntheticInput(page:Page,fixtureGuidanceOnly=false){
  await page.evaluate(async fixtureGuidanceOnly=>{
    const audio=new AudioContext()
    const mic=audio.createMediaStreamDestination()
    // A physical microphone keeps producing frames after the speaker stops.
    // Chromium can stop pulling an unconnected Web Audio graph between WAVs,
    // leaving a remote VAD with speech_started and no trailing silence.
    const ambience=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const samples=ambience.getChannelData(0)
    let seed=13
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      samples[i]=(seed/0x80000000-1)*0.001
    }
    const floor=audio.createBufferSource()
    floor.buffer=ambience;floor.loop=true;floor.connect(mic);floor.start()
    await audio.resume()
    navigator.mediaDevices.getUserMedia=async()=>mic.stream.clone()
    let liveChannel:RTCDataChannel|undefined
    let origin=performance.now(), sampleAt=0
    const fixture:Fixture={
      started:0,outputs:0,images:0,marks:[],bargeIns:0,seededName:false,timeline:[],
      async speak(wav){
        if(audio.state!=='running')await audio.resume()
        const source=audio.createBufferSource()
        source.buffer=await audio.decodeAudioData(Uint8Array.from(atob(wav),c=>c.charCodeAt(0)).buffer)
        source.connect(mic)
        await new Promise<void>(done=>{source.onended=()=>{source.disconnect();done()};source.start()})
      },
      drop(){if(!liveChannel || liveChannel.readyState!=='open')throw new Error('No connected data channel');liveChannel.close()},
    }
    const mute=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'muted')!
    Object.defineProperty(HTMLMediaElement.prototype,'muted',{...mute,set(value:boolean){
      if(value && !this.muted && !this.paused && this.srcObject instanceof MediaStream)fixture.bargeIns++
      mute.set!.call(this,value)
    }})
    const read=AnalyserNode.prototype.getByteTimeDomainData
    AnalyserNode.prototype.getByteTimeDomainData=function(data){
      read.call(this,data)
      const now=performance.now()
      if(fixture.started && now-sampleAt>150 && data.some(x=>Math.abs(x-128)>3)){
        fixture.timeline.push({kind:'playout',received:Math.round(now-origin)});sampleAt=now
      }
    }
    const create=RTCPeerConnection.prototype.createDataChannel
    RTCPeerConnection.prototype.createDataChannel=function(...args){
      const channel=create.apply(this,args)
      if(channel.label==='oai-events'){
        liveChannel=channel
        const send=channel.send.bind(channel)
        channel.send=((value:string)=>{
          if(typeof value==='string'){
            const event=JSON.parse(value),item=event.item
            if(fixtureGuidanceOnly && item?.content?.some((v:{type:string})=>v.type==='input_image'))throw Error('Fixture forbids transmitting images')
            if(fixtureGuidanceOnly && item?.type==='function_call_output'){
              let data
              try{data=JSON.parse(item.output)}catch{/* Restrict outgoing data to the generated controls. */}
              const allowed=(label:string)=>label==='Harbor lantern'||label==='Harbor beacon'
              if(data?.feedback==='Painted target feedback' && allowed(data.label)){
                fixture.marks.push(data.label)
                item.output=JSON.stringify({ok:true,label:data.label,feedback:data.feedback})
              }else if(Array.isArray(data?.controls)){
                item.output=JSON.stringify({controls:data.controls.filter((c:{label:string})=>allowed(c.label)).map((c:{label:string})=>({label:c.label,role:'button'}))})
              }else{
                fixture.timeline.push({kind:'tool declined '+(typeof data?.message==='string'?data.message.replace(/[^a-zA-Z .]/g,'').slice(0,120):'outside fixture'),received:Math.round(performance.now()-origin)})
                item.output=JSON.stringify({ok:false,message:'Fixture target unavailable.'})
              }
              value=JSON.stringify(event)
            }
            if(item?.content?.some((v:{type:string})=>v.type==='input_image'))fixture.images++
            if(item?.type==='function_call_output'){
              let kind='tool receipt'
              try{
                const data=JSON.parse(item.output)
                if(Array.isArray(data.controls)){
                  const targets=data.controls.filter((c:{label:string})=>/harbor lantern/i.test(c.label))
                  kind='tool receipt: '+data.controls.length+' controls, fixture roles '+targets.map((c:{role:string})=>c.role).join(',')
                }
              }catch{/* Non-JSON function result. */}
              try{const data=JSON.parse(item.output);if(data.observation)kind='image receipt';else if(data.verified===true || data.verifiedPlayback===true)kind='verified tool receipt';else if(data.feedback)kind='overlay '+data.feedback;else if(data.shown)kind='overlay visible';else if(data.ok===false)kind='tool declined: '+(String(data.message).match(/Realtime automation[^.]+|Focus a permitted[^.]+|Enable authorized window[^.]+|Cannot identify the selected tab|The focused window changed|No focused visible window|Cannot bind this window[^.]+|Enable authorized[^.]+|Athena could not complete that request|spoken instruction was unavailable|Invalid Athena request|requires screen permission|permission expired|selected window first/i)?.[0]??String(data.message??'unknown error').split('Error: ').at(-1)?.replace(/(?:https?:\/\/|\/Users\/|sk-)[^\s]+/g,'[redacted]').slice(0,170))}catch{/* Plain receipt. */}
              fixture.timeline.push({kind,received:Math.round(performance.now()-origin)})
            }
          }
          send(value)
        }) as typeof channel.send
        channel.addEventListener('message',e=>{
          const {type,start_ms,end_ms,session,response,error}=JSON.parse(e.data)
          if(type==='error')fixture.timeline.push({kind:'protocol error '+(error?.code??'unknown'),received:Math.round(performance.now()-origin)})
          if(type==='session.started' || type==='session.created'){fixture.started++;fixture.seededName=/blue moon/i.test(JSON.stringify(session?.input || []));origin=performance.now()}
          if(['response.done','output_audio_buffer.stopped','input_audio_buffer.speech_started','input_audio_buffer.speech_stopped','conversation.item.input_audio_transcription.completed'].includes(type))fixture.timeline.push({kind:type,received:Math.round(performance.now()-origin)})
          if(type==='response.done')for(const item of response.output??[]){
            if(item.type==='function_call'){
              let kind='tool.'+item.name
              if(item.name==='browser_control'){const a=JSON.parse(item.arguments);kind+=' '+String(a.action??'unknown')}
              if(item.name==='guide_user'){const a=JSON.parse(item.arguments);kind+=' '+String(a.role??'any role')+' '+(/harbor lantern/i.test(a.label??'')?'fixture label':'other label')}
              fixture.timeline.push({kind,received:Math.round(performance.now()-origin)})
            }
          }
          if(type.includes('transcript.delta'))fixture.timeline.push({kind:type,start:start_ms,end:end_ms,received:Math.round(performance.now()-origin)})
          if(type==='session.output_transcript.delta' || type==='response.output_audio_transcript.delta')fixture.outputs++
        })
      }
      return channel
    }
    window.addEventListener('pagehide',()=>{floor.stop();void audio.close()},{once:true})
    window.syntheticMemoryInput=fixture
  },fixtureGuidanceOnly)
}
