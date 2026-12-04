import type { MeetingActivity, MeetingPreferences, MeetingSegment, MeetingSession, MeetingSource, MeetingTarget } from '../../../shared/meetings'
import { captureApplication, meetingTargets } from './meetingSources'
import { shareMeetingTab } from './meetingTab'
import { localWav, MeetingTranscription, MeetingTurns, rms16, type AudioTurn } from './meetingTranscription'

export const idleActivity=():MeetingActivity=>({status:'idle',silent:true,sentSeconds:0,microphone:{level:0,frames:0},system:{level:0,frames:0}})
type Hooks={
  offline:()=>boolean; microphoneAllowed?:()=>boolean; credential:()=>Promise<string|undefined>; activity:(state:MeetingActivity)=>void
  final:(s:MeetingSession,v:MeetingSegment)=>void; local:(s:MeetingSession,source:MeetingSource,turn:AudioTurn,bytes:Buffer,partial:boolean)=>void
  failed:(s:MeetingSession,reason:string)=>void
}
type Consent={applicationConsent?:boolean;transcriptionConsent?:boolean}
export class MeetingAwareness {
  state=idleActivity()
  private generation=0
  private permission?:{id:string;target:string;method:MeetingPreferences['captureMethod'];cloud:boolean;broad:boolean;mic:boolean;system:boolean}
  private session?:MeetingSession
  private finishSource?:()=>void
  private tab?:Awaited<ReturnType<typeof shareMeetingTab>>
  private timer?:ReturnType<typeof setInterval>
  private streams:Partial<Record<MeetingSource,MeetingTranscription>>={}
  private turns:Partial<Record<MeetingSource,MeetingTurns>>={}
  private micSeen=0
  private closing?:Promise<void>
  constructor(private hooks:Hooks){}
  async start(s:MeetingSession,choices:Consent,resume:boolean){
    await this.closing
    const p=s.preferences
    if(!p.awarenessEnabled)throw new Error('Enable Meeting Awareness in meeting settings.')
    if(!p.microphone&&!p.system)throw new Error('Select a microphone or meeting application first.')
    if(p.system && !p.systemSource)throw new Error('Choose the meeting application or browser tab first.')
    const previous=this.permission
    const authorized=resume && previous?.id===s.id && previous.target===p.systemSource && previous.method===p.captureMethod && previous.mic===p.microphone && previous.system===p.system
    let target:MeetingTarget|undefined
    if(p.system){
      target=(await meetingTargets()).find(t=>t.id===p.systemSource)
      if(!target)throw new Error('The selected application is no longer running. Choose it again.')
      if(p.captureMethod==='tab' && target.kind!=='browser')throw new Error('Choose a browser for single-tab audio.')
      if(target.kind!=='conference' && p.captureMethod!=='tab' && !(choices.applicationConsent||authorized&&previous.broad))throw new Error('Confirm capture of all audio from the selected application, or share a single browser tab.')
    }
    let key:string|undefined
    if(p.transcription==='openai'){
      if(this.hooks.offline() || !(choices.transcriptionConsent||authorized&&previous.cloud))throw new Error('OpenAI transcription requires explicit audio-sharing consent and Strict Offline turned off.')
      key=await this.hooks.credential()
      if(!key)throw new Error('Connect a verified OpenAI API key in Settings to use GPT Live Transcribe.')
    }
    const generation=++this.generation
    this.permission={id:s.id,target:p.systemSource,method:p.captureMethod,cloud:!!key,mic:p.microphone,system:p.system,broad:!!(choices.applicationConsent||authorized&&previous.broad)}
    this.session=s;s.targetName=target?.name
    this.state={...idleActivity(),sessionId:s.id,status:'recording',silent:p.silent,target:target?.name,sentSeconds:s.sentSeconds||0,
      method:target?(p.captureMethod==='tab'?'Waiting for a meeting tab':'Connecting to '+target.name):undefined}
    this.micSeen=Date.now()
    const valid=()=>this.generation===generation && this.session===s
    const fail=(reason:string)=>{if(valid())this.hooks.failed(s,reason)}
    const notice=(message:string)=>{if(valid()){this.state.detail=message;this.emit()}}
    const gap=p.quality==='responsive'?450:p.quality==='context'?1000:650
    try{
      for(const source of ['microphone','system'] as const){
        if(!p[source] || p.transcription==='off')continue
        if(key){
          const stream=new MeetingTranscription(key,p,source,()=>valid()&&!this.hooks.offline(),v=>{if(valid())this.hooks.final(s,v)},seconds=>{
            s.sentSeconds=(s.sentSeconds||0)+seconds;this.state.sentSeconds=s.sentSeconds
          },notice,fail)
          this.streams[source]=stream;this.turns[source]=new MeetingTurns(stream,p.quality==='context'?14500:10000,gap);stream.start()
        }else{
          let parts:Buffer[]=[];let total=0,preview=false
          this.turns[source]=new MeetingTurns({
            append:(turn,bytes)=>{parts.push(bytes);total+=bytes.length
              if(p.partialTranscripts&&!preview && total>=144000){preview=true;this.hooks.local(s,source,{...turn},localWav(Buffer.concat(parts)),true)}},
            commit:turn=>{if(total>=4800)this.hooks.local(s,source,turn,localWav(Buffer.concat(parts)),false);parts=[];total=0;preview=false}
          },p.quality==='responsive'?4200:p.quality==='context'?9500:6500,gap)
        }
      }
      if(target){
        const receive=(data:Buffer,end=Date.now())=>{if(valid())this.receive('system',data,end)}
        const ready=(method:string)=>{if(valid()){this.state.method=method;this.emit()}}
        if(p.captureMethod==='tab'){
          this.tab=await shareMeetingTab(target.id,receive,()=>ready('Selected browser tab'),fail)
          this.finishSource=this.tab.close
        }else this.finishSource=captureApplication(target.id,p.captureMethod,receive,ready,fail)
      }
      const began=Date.now()
      this.timer=setInterval(()=>{
        if(key && this.hooks.offline()){fail('Strict Offline enabled. Online meeting capture paused.');return}
        if(s.preferences.microphone&&this.hooks.microphoneAllowed?.()===false){fail('Microphone authorization ended.');return}
        if(s.preferences.microphone && Date.now()-this.micSeen>22000){fail('Microphone frames stopped. Check the input device and resume.');return}
        if(s.preferences.system && this.state.method?.startsWith('Connecting') && Date.now()-began>45000){fail('The application audio input did not open. Check macOS privacy permissions.');return}
        for(const source of ['microphone','system'] as const)if(Date.now()-(this.state[source].lastSignal||0)>1000)this.state[source].level=0
        this.emit()
      },350)
      this.emit()
    }catch(e){await this.stop(false,false);throw e}
  }
  receive(source:MeetingSource,data:Buffer,end:number){
    if(this.state.status!=='recording'||!this.session?.preferences[source])return
    if(this.session.preferences.transcription==='openai' && this.hooks.offline()){this.hooks.failed(this.session,'Strict Offline enabled. Online meeting capture paused.');return}
    if(source==='microphone')this.micSeen=Date.now()
    const level=rms16(data),meter=this.state[source]
    meter.level=Math.min(1,level*8);meter.frames+=data.length/2
    if(level>=0.0025)meter.lastSignal=end
    this.turns[source]?.push(data,end,level)
  }
  async captureTab(session:MeetingSession,signal:AbortSignal){
    if(this.session!==session||!this.tab||this.state.status!=='recording')throw Error('The meeting tab is no longer shared. Resume listening to that tab first.')
    return this.tab.snapshot(signal)
  }
  async mute(source:MeetingSource){
    if(source==='system'){this.finishSource?.();this.finishSource=undefined;this.tab=undefined;this.state.method=undefined}
    const turn=this.turns[source];delete this.turns[source];turn?.flush()
    const stream=this.streams[source];delete this.streams[source]
    this.state[source].level=0;this.emit();await stream?.close(true)
  }
  async stop(pause:boolean,finalize=true) {
    if(this.closing)return this.closing
    if(!this.session){if(!pause){this.permission=undefined;this.state.status='idle';this.emit()}return}
    this.state.status=pause?'paused':'idle'
    clearInterval(this.timer);this.finishSource?.();this.finishSource=undefined;this.tab=undefined
    if(finalize)for(const stream of Object.values(this.turns))stream.flush()
    this.turns={}
    this.state.microphone.level=0;this.state.system.level=0;this.emit()
    if(!finalize)++this.generation
    const streams=Object.values(this.streams);this.streams={}
    this.closing=Promise.all(streams.map(stream=>stream.close(finalize))).then(()=>{
      ++this.generation;this.session=undefined;if(!pause)this.permission=undefined
    }).finally(()=>{this.closing=undefined})
    return this.closing
  }
  private emit(){this.hooks.activity(this.state)}
}
