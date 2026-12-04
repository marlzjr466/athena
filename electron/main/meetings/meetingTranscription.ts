import { randomUUID } from 'node:crypto'
import { WebSocket } from 'undici'
import type { MeetingPreferences, MeetingSegment, MeetingSource } from '../../../shared/meetings'

export function rms16(data: Buffer) {
  let energy=0
  for(let i=0;i+1<data.length;i+=2)energy+=(data.readInt16LE(i)/32768)**2
  return Math.sqrt(energy/Math.max(1,data.length/2))
}
export function localWav(data:Buffer) {
  const frames=Math.floor(data.length/3), wav=Buffer.alloc(44+frames*2)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(16000,24); wav.writeUInt32LE(32000,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34)
  wav.write('data',36); wav.writeUInt32LE(frames*2,40)
  for(let j=0;j<frames;j++) {
    const i=Math.floor(j*1.5)*2, a=data.readInt16LE(i), b=data.readInt16LE(Math.min(i+2,data.length-2))
    wav.writeInt16LE(Math.round((j%2 ? a+2*b : 2*a+b)/3),44+j*2)
  }
  return wav
}
export interface AudioTurn { id:string; start:number; end:number }
type ChunkSink={ append:(turn:AudioTurn,bytes:Buffer)=>void; commit:(turn:AudioTurn)=>void }
// Client-side boundaries are required by gpt-live-transcribe. A short pre-roll keeps quiet onsets.
export class MeetingTurns {
  private pre:Buffer[]=[]
  private active?:AudioTurn
  private quiet=0
  constructor(private sink:ChunkSink,private limit=11000,private silenceMs=650){}
  push(bytes:Buffer,end:number,level:number) {
    const duration=bytes.length/48
    if(!this.active && level<0.0025){this.pre.push(bytes);if(this.pre.length>3)this.pre.shift();return}
    if(!this.active){
      const lead=Buffer.concat(this.pre);this.pre=[]
      this.active={id:randomUUID(),start:end-duration-lead.length/48,end}
      if(lead.length)this.sink.append(this.active,lead)
    }
    this.active.end=end
    this.sink.append(this.active,bytes)
    this.quiet=level<0.0025?this.quiet+duration:0
    if(this.quiet>=this.silenceMs || end-this.active.start>=this.limit)this.flush()
  }
  flush(){if(this.active)this.sink.commit({...this.active});this.active=undefined;this.pre=[];this.quiet=0}
}

type LiveTurn=AudioTurn & {text:string;item?:string;committed:boolean}
export class MeetingTranscription {
  private socket?:WebSocket
  private ready=false
  private ended=false
  private retry?:ReturnType<typeof setTimeout>
  private attempts=0
  private turns=new Map<string,LiveTurn>()
  private ignored?:string
  private connectTimer?: ReturnType<typeof setTimeout>
  private finish?:()=>void
  private queue:Array<{type:'append'|'commit';turn:AudioTurn;bytes?:Buffer}>=[]
  private queuedBytes=0
  constructor(private key:string,private prefs:MeetingPreferences,private source:MeetingSource,
    private permitted:()=>boolean,private output:(value:MeetingSegment)=>void,
    private usage:(seconds:number)=>void,private notice:(message:string)=>void,private fatal:(reason:string)=>void) {}
  start(){this.connect()}
  private connect(){
    if(this.ended||!this.permitted())return
    const ws=new WebSocket('wss://api.openai.com/v1/realtime?intent=transcription',{headers:{Authorization:'Bearer '+this.key}})
    this.socket=ws
    this.connectTimer=setTimeout(()=>{if(this.socket===ws && !this.ready)ws.close()},12000)
    ws.addEventListener('open',()=>{
      if(this.ended||!this.permitted()){ws.close();return}
      const languages=this.prefs.mixedLanguage?['en','tl']:this.prefs.language==='auto'?undefined:[this.prefs.language]
      const keywords=this.prefs.vocabulary.split(',').map(v=>v.trim()).filter(Boolean).slice(0,30)
      ws.send(JSON.stringify({type:'session.update',session:{type:'transcription',audio:{input:{
        format:{type:'audio/pcm',rate:24000},transcription:{model:'gpt-live-transcribe',languages,keywords:keywords.length?keywords:undefined},turn_detection:null
      }}}}))
    })
    ws.addEventListener('message',event=>{
      if(this.socket!==ws||!this.permitted())return
      try{
        const e=JSON.parse(String(event.data))
        if(e.type==='session.updated'){
          this.ready=true;this.attempts=0;clearTimeout(this.connectTimer)
          const queued=this.queue;this.queue=[];this.queuedBytes=0
          for(const item of queued){if(item.type==='append')this.append(item.turn,item.bytes!);else this.commit(item.turn)}
          return
        }
        if(e.type==='error'){const code=String(e.error?.code||'provider error').slice(0,100);this.fatal('OpenAI meeting transcription failed ('+code+').');return}
        const item=String(e.item_id||'')
        if(!item)return
        const turns=[...this.turns.values()]
        const turn=turns.find(t=>t.item===item)||turns.find(t=>!t.item)
        if(!turn)return
        turn.item=item
        if(e.type==='conversation.item.input_audio_transcription.delta' && typeof e.delta==='string') {
          turn.text=(turn.text+e.delta).slice(-16000);this.emit(turn,true)
        }else if(e.type==='conversation.item.input_audio_transcription.completed'){
          turn.text=String(e.transcript||'').slice(0,16000);this.emit(turn,false);this.turns.delete(turn.id)
          if(this.ended&&!this.turns.size)this.finish?.()
        }else if(e.type==='conversation.item.input_audio_transcription.failed'){
          this.emit(turn,false,'OpenAI could not transcribe this turn.');this.turns.delete(turn.id)
        }
      }catch{this.notice('An unreadable transcription event was skipped.')}
    })
    ws.addEventListener('error',()=>{ /* Close drives the single retry path. */ })
    ws.addEventListener('close',event=>{
      if(this.socket!==ws)return
      clearTimeout(this.connectTimer);this.ready=false;this.socket=undefined
      for(const t of this.turns.values()){this.ignored=t.id;this.emit(t,false,'Connection interrupted before the final transcript.')}
      this.turns.clear()
      if(this.ended){this.finish?.();return}
      if(!this.permitted())return
      if([1008,4001,4003].includes(event.code)||++this.attempts>5){this.fatal('OpenAI transcription unavailable. Check your API access and network, then resume.');return}
      this.notice('Transcription reconnecting. Audio beyond the three-second buffer is dropped.')
      this.retry=setTimeout(()=>this.connect(),Math.min(10000,500*2**(this.attempts-1)))
    })
  }
  private emit(t:LiveTurn,partial:boolean,error?:string){
    this.output({id:t.id,source:this.source,start:t.start,end:t.end,speaker:this.source==='microphone'?'You':'Meeting participants',text:t.text,
      provisional:partial,status:error?'error':'complete',error})
  }
  private buffer(type:'append'|'commit',turn:AudioTurn,bytes?:Buffer){
    if(this.ignored===turn.id)return
    if(this.queuedBytes+(bytes?.length||0)>144000 || this.queue.length>=60){
      this.ignored=turn.id;this.queue=this.queue.filter(item=>item.turn.id!==turn.id)
      this.queuedBytes=this.queue.reduce((sum,item)=>sum+(item.bytes?.length||0),0)
      this.notice('Audio was dropped while transcription was unavailable.');return
    }
    this.queue.push({type,turn:{...turn},bytes});this.queuedBytes+=bytes?.length||0
  }
  append(turn:AudioTurn,bytes:Buffer){
    if(this.ended||!this.permitted()||turn.id===this.ignored)return
    if(!this.ready||!this.socket){this.buffer('append',turn,bytes);return}
    if(this.socket.bufferedAmount>144000||this.turns.size>=20){this.socket.close();return}
    let t=this.turns.get(turn.id)
    if(!t){t={...turn,text:'',committed:false};this.turns.set(t.id,t)}
    t.end=turn.end
    this.socket.send(JSON.stringify({type:'input_audio_buffer.append',audio:bytes.toString('base64')}))
    this.usage(bytes.length/48000)
  }
  commit(turn:AudioTurn){
    if(this.ended||!this.permitted()||turn.id===this.ignored)return
    if(!this.ready||!this.socket){this.buffer('commit',turn);return}
    const t=this.turns.get(turn.id)
    if(t){t.committed=true;this.socket.send(JSON.stringify({type:'input_audio_buffer.commit'}))}
  }
  async close(finalize:boolean){
    this.ended=true;clearTimeout(this.retry);clearTimeout(this.connectTimer);this.queue=[];this.queuedBytes=0
    if(finalize && this.ready && this.turns.size)await new Promise<void>(resolve=>{const timer=setTimeout(resolve,3000);this.finish=()=>{clearTimeout(timer);resolve()}})
    for(const t of this.turns.values())this.emit(t,false,'The stream ended before a final transcript arrived.')
    this.turns.clear();const ws=this.socket;this.socket=undefined;ws?.close();this.key=''
  }
}
