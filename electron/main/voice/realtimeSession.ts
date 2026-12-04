import type { RealtimeSessionCreateRequest } from 'openai/resources/realtime/realtime'
import type { LiveVoiceSettings } from '../../../shared/liveVoice'
import { REALTIME_MODEL, type RealtimeCall, type RealtimeUsage, type ToolReceipt } from '../../../shared/realtimeVoice'
import { ChatError } from '../ai/AIProvider'

export interface RealtimeActions {
  definitions():Array<{name:string;description:string;parameters:Record<string,unknown>}>
  execute(request:string,account:string,call:RealtimeCall,signal:AbortSignal,valid:()=>boolean):Promise<ToolReceipt>
  visualOperation?(id:string,status:'running'|'verified'|'failed'|'unverified'|'cancelled'):void
  recordUsage?(account:string,request:string,id:string,usage:RealtimeUsage):void
  recordFunction?(request:string,call:RealtimeCall,durationMs:number,details:{status:'completed'|'failed'|'cancelled';receipt?:ToolReceipt;error?:Error}):void
  cancel?():void
  pause?(paused:boolean):boolean
  end(request:string):void
}
export async function negotiateRealtime(fetcher:typeof fetch,key:string,sdp:string,config:LiveVoiceSettings,
  instructions:string,definitions:ReturnType<RealtimeActions['definitions']>){
  const session:RealtimeSessionCreateRequest={
    type:'realtime',model:REALTIME_MODEL,output_modalities:['audio'],reasoning:{effort:config.realtime.effort},
    audio:{input:{turn_detection:{type:'semantic_vad',interrupt_response:config.fullDuplex,create_response:true},
      transcription:{model:'gpt-4o-mini-transcribe'}},output:{voice:config.realtime.voice}},
    parallel_tool_calls:false,max_output_tokens:1024,
    tools:definitions.map(tool=>({...tool,type:'function'})),instructions,
  }
  const form=new FormData()
  form.set('sdp',sdp)
  form.set('session',JSON.stringify(session))
  const reply=await fetcher('https://api.openai.com/v1/realtime/calls',{method:'POST',body:form,
    headers:{Authorization:'Bearer '+key,Accept:'application/sdp'},redirect:'error',signal:AbortSignal.timeout(25000)})
  if(!reply.ok){
    const body=await reply.json().catch(()=>({}))
    const code=typeof body.error?.code==='string' && /^[\w-]{1,80}$/.test(body.error.code)?body.error.code:'request_rejected'
    throw Object.assign(new ChatError('OpenAI Realtime returned HTTP '+reply.status+' ('+code+').'),{httpStatus:reply.status,providerCode:code})
  }
  const location=reply.headers.get('location')??''
  const id=/\/calls\/([\w-]{1,200})\/?$/.exec(location)?.[1]
  if(!id)throw new ChatError('Realtime returned no controllable call identifier.')
  return {session:{id},transport:{type:'webrtc',sdp:await reply.text()}}
}
