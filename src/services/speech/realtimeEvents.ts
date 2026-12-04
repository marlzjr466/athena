import type { RealtimeServerEvent } from 'openai/resources/realtime/realtime'
import { realtimeTools, type RealtimeCall, type RealtimeUsage, type ToolReceipt } from '../../../shared/realtimeVoice'
import { realtimeBrowserIntent } from '../../../shared/realtimeBrowserIntent'
type State = {
  send(event:object):void
  transcript(role:'user'|'assistant',text:string):void
  onReady():void
  onInput(speaking:boolean):void
  onNewOutput?():void
  onStop?(cancelTask:boolean):void
  conversationReply?():void
  onError(message:string):void
  usage(id:string,usage:RealtimeUsage):Promise<void>
  run(call:RealtimeCall):Promise<ToolReceipt>
}
type Turn={id:string;text:Promise<string>;resolve(text:string):void}
function turn(id:string):Turn {
  let resolve!:(text:string)=>void
  const text=new Promise<string>(done=>{resolve=done})
  return {id,text,resolve}
}
/** Media uses negotiated WebRTC tracks. Only protocol events cross this adapter. */
export class RealtimeEvents {
  private playing?:string
  private mutedResponses=new Set<string>()
  private quietTurn?:Turn
  private current:Turn
  private responses=new Map<string,{source:Turn;generation:number}>()
  private consumed=new Set<string>()
  private disposed=false
  private started=false
  private operationGeneration=0
  private audioItems=new Set<string>()
  private earlyTranscripts=new Map<string,string>()
  private lastSiteInstruction?:{id:string;speech:string;at:number}
  private searchQuestion?:{id:string;topic:string;from:Turn;reply?:Turn;heard:boolean}
  constructor(private state:State,private initial?:string,private seed:Array<{role:'user'|'assistant';text:string}>=[],private preview?:string){
    this.current=turn('wake')
    this.current.resolve(initial??'')
  }
  private message(role:'assistant'|'user',text:string){
    this.state.send({type:'conversation.item.create',item:{type:'message',role,content:[{type:role==='assistant'?'output_text':'input_text',text}]}})
  }
  private bindTranscript(transcript:string){
    const raw=transcript.trim(),previous=this.lastSiteInstruction
    const stop=raw.toLowerCase().replace(/[.,!?]+/g,' ').trim().replace(/\s+/g,' ')
    if(/^(?:athena )?(?:please )?(?:(?:stop ){0,5}stop|stop (?:talking|speaking)|be quiet|tumigil ka(?: muna)?|tigil muna)(?: please| athena)?$/.test(stop)){
      this.quietTurn=this.current
      this.interruptOutput()
      this.state.onStop?.(/\bstop$/.test(stop.replace(/ (?:please|athena)$/,'')))
    }
    const qualifier=/^(?:(?:as|in) (?:the )?(?:first|next) step|first|please)[.!? ]*$/i.test(raw)
    const speech=previous && performance.now()-previous.at<6500 && qualifier?previous.speech:raw
    const intent=realtimeBrowserIntent(speech)
    this.lastSiteInstruction=intent.site?.destination || intent.search?.destination?{id:this.current.id,speech,at:performance.now()}:undefined
    this.current.resolve(speech)
  }
  async receive(event:RealtimeServerEvent){
    if(this.disposed)return
    switch(event.type){
      case 'session.created':
        if(this.started)return
        this.started=true;this.state.onReady()
        for(const entry of this.seed)this.message(entry.role,entry.text)
        if(this.initial)this.message('user',this.initial)
        if(this.preview || this.initial || !this.seed.length)
          this.state.send({type:'response.create',...(this.preview?{response:{instructions:'Say exactly this sample: '+this.preview}}:!this.initial?{response:{instructions:'Greet the user briefly.'}}:{})})
        return
      case 'input_audio_buffer.speech_started':
      case 'input_audio_buffer.committed':
        // A committed microphone item can arrive without a speech-start event.
        // A delayed commit for older speech must never replace the newer turn.
        if(!this.audioItems.has(event.item_id)){
          this.audioItems.add(event.item_id)
          if(this.audioItems.size>256)this.audioItems.delete(this.audioItems.values().next().value!)
          this.current.resolve('')
          this.current=turn(event.item_id)
          const early=this.earlyTranscripts.get(event.item_id)
          if(early!==undefined){this.bindTranscript(early);this.earlyTranscripts.delete(event.item_id)}
          if(this.searchQuestion){
            if(this.searchQuestion.heard && !this.searchQuestion.reply)this.searchQuestion.reply=this.current
            else this.searchQuestion=undefined
          }
        }
        if(event.type==='input_audio_buffer.speech_started')this.state.onInput(true)
        return
      case 'input_audio_buffer.speech_stopped':this.state.onInput(false);return
      case 'conversation.item.input_audio_transcription.completed':
        if(this.current.id!==event.item_id && !this.audioItems.has(event.item_id)){
          if(this.earlyTranscripts.size>=16)this.earlyTranscripts.delete(this.earlyTranscripts.keys().next().value!)
          this.earlyTranscripts.set(event.item_id,event.transcript.trim())
        }
        if(this.current.id===event.item_id){
          this.bindTranscript(event.transcript)
        }
        this.state.transcript('user',event.transcript)
        if(event.usage){
          const usage=event.usage
          await this.state.usage('asr_'+event.item_id,usage.type==='duration'
            ? {transcription:true,durationSeconds:usage.seconds,input_token_details:{},output_token_details:{}}
            : {transcription:true,input_tokens:usage.input_tokens,output_tokens:usage.output_tokens,input_token_details:usage.input_token_details??{},output_token_details:{text_tokens:usage.output_tokens}})
        }
        return
      case 'conversation.item.input_audio_transcription.failed':
        if(this.current.id===event.item_id)this.current.resolve('')
        return
      case 'response.output_audio_transcript.delta':this.state.transcript('assistant',event.delta);return
      case 'response.output_audio_transcript.done':{
        const question=this.searchQuestion
        if(question && this.responses.get(event.response_id)?.source===question.from){
          const spoken=event.transcript.toLowerCase()
          question.heard=spoken.includes(question.topic.toLowerCase()) && /\?/.test(spoken) && !/\b(?:or|o kaya)\b/i.test(spoken)
        }
        return
      }
      case 'output_audio_buffer.started':
        this.playing=event.response_id
        if(this.mutedResponses.has(event.response_id) || this.quietTurn===this.current)this.clearOutput(event.response_id)
        else this.state.onNewOutput?.()
        return
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared':
        if(this.playing===event.response_id)this.playing=undefined
        return
      case 'response.created':
        if(event.response.id){
          this.responses.set(event.response.id,{source:this.current,generation:this.operationGeneration})
          if(this.quietTurn===this.current)this.clearOutput(event.response.id)
        }
        return
      case 'error':
        if(!['response_cancel_not_active','input_audio_buffer_commit_empty'].includes(event.error.code??''))this.state.onError('Realtime reported '+(event.error.code??'a protocol error')+'.')
        return
      case 'response.done':break
      default:return
    }
    const response=event.response, id=response.id
    if(!id)return
    const origin=this.responses.get(id), source=origin?.source
    this.responses.delete(id)
    if(response.usage?.input_token_details && response.usage.output_token_details)
      await this.state.usage(id,response.usage as RealtimeUsage)
    if(response.status==='failed' && source===this.current){
      this.state.onError('Realtime could not complete its response.')
      return
    }
    if(this.disposed || response.status!=='completed' || !source || !origin)return
    const calls=response.output?.filter(c=>c.type==='function_call')??[]
    const generation=origin.generation
    const obsolete=()=>source===this.quietTurn || source!==this.current || generation!==this.operationGeneration
    const settleCancelled=(from:number,claimed?:string)=>{
      if(this.disposed)return
      for(const abandoned of calls.slice(from)){
        if(!abandoned.call_id || this.consumed.has(abandoned.call_id) && abandoned.call_id!==claimed)continue
        this.consumed.add(abandoned.call_id)
        this.state.send({type:'conversation.item.create',item:{type:'function_call_output',call_id:abandoned.call_id,
          output:JSON.stringify({ok:false,cancelled:true,message:'Interrupted by a newer voice instruction. No further action was sent.'})}})
      }
    }
    if(obsolete()){settleCancelled(0);return}
    if(!calls.length){this.state.conversationReply?.();return}
    let answered=false,finish=false,clarify:ToolReceipt['searchClarification'],terminal:ToolReceipt|undefined
    for(const [index,call] of calls.entries()){
      if(!call.call_id || !call.name || this.consumed.has(call.call_id))continue
      this.consumed.add(call.call_id)
      if(terminal){
        // The first tool can carry out the entire spoken objective. Settle the
        // remaining proposals with its real outcome, without new input or a
        // spurious error that would contradict the successful result.
        this.state.send({type:'conversation.item.create',item:{type:'function_call_output',call_id:call.call_id,output:terminal.output}})
        continue
      }
      let receipt:ToolReceipt
      try{
        if(finish)throw Error('The requested browser operation already completed. No further input was sent.')
        let timer:ReturnType<typeof setTimeout>|undefined
        let utterance:string
        try{utterance=await Promise.race([source.text,new Promise<string>(r=>{timer=setTimeout(()=>r(''),8000)})])}finally{clearTimeout(timer)}
        if(this.disposed)return
        if(obsolete()){settleCancelled(index,call.call_id);return}
        if(!utterance.trim())throw Error('No microphone transcript was available for this turn.')
        const name=call.name,args=JSON.parse(call.arguments??'')
        if(Object.hasOwn(realtimeTools,name))realtimeTools[name as keyof typeof realtimeTools].schema.parse(args)
        if(this.lastSiteInstruction?.id===source.id)this.lastSiteInstruction=undefined
        const question=this.searchQuestion
        const confirmation=question?.heard && question.reply===source && ['answer_search_question','browser_control','youtube_window','background_browser_search'].includes(name) ? question.id:undefined
        receipt=await this.state.run({name,arguments:args,callId:call.call_id,turn:source.id,utterance,...(confirmation?{searchConfirmation:confirmation}:{})})
      }catch(error){receipt={output:JSON.stringify({ok:false,message:error instanceof Error?error.message.slice(0,300):'Action failed.'})}}
      if(this.disposed)return
      if(source!==this.current && generation===this.operationGeneration && receipt.verification==='verified'){
        const goal=receipt.desktopGoal || call.name==='calculate_in_window' || call.name==='youtube_window'
        const output=goal && !receipt.image?receipt.output:JSON.stringify({ok:true,verified:true,message:'The previous operation completed during the interruption.'})
        this.state.send({type:'conversation.item.create',item:{type:'function_call_output',call_id:call.call_id,output}})
        settleCancelled(index+1);return
      }
      if(source!==this.current || generation!==this.operationGeneration && call.name!=='control_task'){
        settleCancelled(index,call.call_id);return
      }
      if(call.name==='control_task' && generation!==this.operationGeneration)finish=true
      if(receipt.searchClarification){
        clarify=receipt.searchClarification
        this.searchQuestion={...clarify,from:source,heard:false}
      }
      if(receipt.image)this.state.send({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_image',image_url:receipt.image}]}})
      this.state.send({type:'conversation.item.create',item:{type:'function_call_output',call_id:call.call_id,output:receipt.output}})
      answered=true
      finish ||= receipt.finishVoiceTurn===true
      if(receipt.finishVoiceTurn)terminal=receipt
    }
    if(answered && !this.disposed && source===this.current)this.state.send({type:'response.create',...(finish?{response:{tool_choice:'none',
      ...(clarify?{instructions:'Ask a single yes-or-no question in the user’s language: is “'+clarify.topic+'” the search they want? Say the topic. Wait for their reply.'}:
        terminal?.desktopGoal?{instructions:'Report the outcome of the current desktop function to the user in their language. Its verified result and message are the source of truth. If it found video results, say what it found. If it verified a player or Calculator display, say what it observed. If it returned suggestions, use the observed titles and credits in the reply. If it failed, explain just the observed limitation. Do not prescribe a command phrase or imply a verified operation is still running.'}:{})}}:{})})
  }
  get hasAudio(){return Boolean(this.playing)}
  private clearOutput(id:string){
    if(this.mutedResponses.has(id))return
    this.mutedResponses.add(id)
    if(this.mutedResponses.size>80)this.mutedResponses.delete(this.mutedResponses.values().next().value!)
    if(this.responses.has(id))this.state.send({type:'response.cancel',response_id:id})
    this.state.send({type:'output_audio_buffer.clear'})
  }
  interruptOutput(){
    const ids=new Set(this.responses.keys())
    if(this.playing)ids.add(this.playing)
    for(const id of ids)this.clearOutput(id)
  }
  dispose(){this.earlyTranscripts.clear();this.disposed=true;this.current.resolve('');this.responses.clear()}
  cancelPending(){this.operationGeneration++}
}
