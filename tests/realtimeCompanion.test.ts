import { describe,it,expect,vi } from 'vitest'
import type { RealtimeServerEvent } from 'openai/resources/realtime/realtime'
import { realtimeCost, realtimeTools, functionParameters, type ToolReceipt } from '../shared/realtimeVoice'
import { liveVoiceDefaults } from '../shared/liveVoice'
import { restoreSettings } from '../shared/settings'
import { resolveVoiceActionPlan } from '../electron/main/ai/voiceActionPlan'
import { RealtimeEvents } from '../src/services/speech/realtimeEvents'
import { negotiateRealtime } from '../electron/main/voice/realtimeSession'

describe('OpenAI Realtime companion',()=>{
  it('advertises object schemas while validating operation-specific arguments locally',()=>{
    for(const tool of Object.values(realtimeTools)){
      const advertised=functionParameters(tool.schema)
      expect(advertised.type).toBe('object')
      expect(advertised).not.toHaveProperty('$schema')
    }
    expect(functionParameters(realtimeTools.browser_control.schema)).toMatchObject({required:['action'],properties:{action:{enum:expect.arrayContaining(['read','video-result','window','media'])}}})
    expect(realtimeTools.browser_control.schema.safeParse({action:'video-result'}).success).toBe(false)
  })
  it('uses the exact spoken text without requiring punctuation to be dictated',()=>{
    const snapshot={sessionId:undefined,sessions:[]}
    for(const speech of ['Send to the current chat, saying, Please reply ready.', 'Could you send to the current chat. Saying: Please reply ready.']){
      const plan=resolveVoiceActionPlan(speech,snapshot)
      expect(plan?.kind).toBe('dictated-conversation-message')
      const staged=plan?.steps.find(step=>step.name==='athena_chat_set_composer_text')
      expect(typeof staged?.input==='function' && staged.input({sessionId:'scratch'})).toEqual({sessionId:'scratch',text:'Please reply ready.'})
    }
    expect(resolveVoiceActionPlan('Send a message to my coworker, saying Please reply ready.',snapshot)).toBeUndefined()
  })
  it('preserves the recorded voice engine, saved voice and consent in older and current profiles',()=>{
    expect(restoreSettings({liveVoice:{engine:'live',cloudAllowed:false,voice:'voice_saved'}}).liveVoice).toMatchObject({engine:'live',cloudAllowed:false,voice:'voice_saved'})
    expect(restoreSettings({liveVoice:{...liveVoiceDefaults,engine:'live'}}).liveVoice.engine).toBe('live')
    expect(restoreSettings({liveVoice:{engine:'local'}}).liveVoice.engine).toBe('local')
  })
  it('negotiates SDP through multipart Realtime calls and keeps the project credential on the main side',async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response('v=0 answer',{headers:{Location:'/v1/realtime/calls/rtc_test'}}))
    const result=await negotiateRealtime(fetcher,'fixture','v=0 offer',liveVoiceDefaults,'Speak briefly.',[])
    expect(result).toEqual({session:{id:'rtc_test'},transport:{type:'webrtc',sdp:'v=0 answer'}})
    const [url,options]=fetcher.mock.calls[0]
    expect(url).toBe('https://api.openai.com/v1/realtime/calls')
    expect(JSON.parse(String((options!.body as FormData).get('session')))).toMatchObject({model:'gpt-realtime-2.1',type:'realtime',reasoning:{effort:'low'},audio:{output:{voice:'marin'}}})
  })
  it('prices cached image, text and audio independently and includes reasoning output',()=>{
    expect(realtimeCost({input_token_details:{image_tokens:100,audio_tokens:100,text_tokens:100,cached_tokens_details:{image_tokens:50,audio_tokens:50,text_tokens:50}},output_token_details:{audio_tokens:20,text_tokens:5},output_tokens:30})).toBeCloseTo((250+25+1600+20+200+20+1280+240)/1e6,9)
  })
  const response={type:'response.done',response:{id:'r',status:'completed',output:[{type:'function_call',call_id:'call',name:'inspect_window',arguments:'{}'}]}}
  const setup=()=>{
    const state={send:vi.fn(),run:vi.fn(async():Promise<ToolReceipt>=>({output:'observed',image:'data:image/jpeg;base64,YQ=='})),transcript:vi.fn(),onReady:vi.fn(),onInput:vi.fn(),onError:vi.fn(),usage:vi.fn()}
    const events=new RealtimeEvents(state)
    const emit=(value:unknown)=>events.receive(value as RealtimeServerEvent)
    return {state,emit,events}
  }
  it('clears buffered speech and suppresses an automatic reply to repeated stop until the next turn',async()=>{
    const {events,emit,state}=setup()
    await emit({type:'response.created',response:{id:'first'}})
    await emit({type:'output_audio_buffer.started',response_id:'first'})
    events.interruptOutput();events.interruptOutput()
    await emit({type:'input_audio_buffer.speech_started',item_id:'stop'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'stop',transcript:'Stop. Stop!'})
    await emit({type:'response.created',response:{id:'stop-reply'}})
    await emit({type:'input_audio_buffer.speech_started',item_id:'new'})
    await emit({type:'response.created',response:{id:'next'}})
    expect(state.send.mock.calls.map(([event])=>event)).toEqual([
      {type:'response.cancel',response_id:'first'},{type:'output_audio_buffer.clear'},
      {type:'response.cancel',response_id:'stop-reply'},{type:'output_audio_buffer.clear'},
    ])
  })
  it('retains an early transcript only for its own microphone item',async()=>{
    const {state,emit}=setup()
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'other',transcript:'An earlier request.'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'u',transcript:'Can you look at this window?'})
    await emit({type:'input_audio_buffer.committed',item_id:'u'})
    await emit({type:'response.created',response:{id:'r'}})
    await emit(response)
    expect(state.run).toHaveBeenCalledWith(expect.objectContaining({utterance:'Can you look at this window?',turn:'u'}))
  })
  it('silences a stop-only turn even when its transcript arrives first',async()=>{
    const {state,emit}=setup()
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'stop',transcript:'Stop talking.'})
    await emit({type:'input_audio_buffer.committed',item_id:'stop'})
    await emit({type:'response.created',response:{id:'stop-reply'}})
    expect(state.send).toHaveBeenCalledWith({type:'response.cancel',response_id:'stop-reply'})
  })
  it.each(['input_audio_buffer.speech_started','input_audio_buffer.committed'])('binds the tool to %s and continues only once',async type=>{
    const {state,emit}=setup()
    await emit({type,item_id:'u'})
    await emit({type:'response.created',response:{id:'r'}})
    const done=emit(response)
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'u',transcript:'What is on my screen?'})
    await done;await emit(response)
    expect(state.run).toHaveBeenCalledExactlyOnceWith({name:'inspect_window',arguments:{},callId:'call',turn:'u',utterance:'What is on my screen?'})
    expect(state.send.mock.calls.map(([e])=>e.type)).toEqual(['conversation.item.create','conversation.item.create','response.create'])
    expect(state.send.mock.calls[1][0].item.call_id).toBe('call')
  })
  it.each(['verified','failed'] as const)('finishes a playback press without allowing another toggle when the receipt is %s',async verification=>{
    const {state,emit}=setup()
    state.run.mockResolvedValueOnce({output:'playback press issued once',verification,finishVoiceTurn:true})
    await emit({type:'input_audio_buffer.speech_started',item_id:'u'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'u',transcript:'Play the video.'})
    await emit({type:'response.created',response:{id:'r'}})
    await emit({...response,response:{...response.response,output:[response.response.output[0],{...response.response.output[0],call_id:'another'}]}})
    expect(state.run).toHaveBeenCalledTimes(1)
    const extra=state.send.mock.calls.map(([e])=>e).find(e=>e.item?.call_id==='another')
    expect(extra?.item.output).toBe('playback press issued once')
    expect(state.send).toHaveBeenLastCalledWith({type:'response.create',response:{tool_choice:'none'}})
  })
  it('binds a brief endpoint fragment to a recent, unissued spoken site instruction',async()=>{
    const {state,emit}=setup()
    for(const [id,transcript] of [['site','Open YouTube.'],['qualifier','in the first step.']]){
      await emit({type:'input_audio_buffer.speech_started',item_id:id})
      await emit({type:'conversation.item.input_audio_transcription.completed',item_id:id,transcript})
    }
    await emit({type:'response.created',response:{id:'r'}})
    await emit(response)
    expect(state.run).toHaveBeenCalledWith(expect.objectContaining({utterance:'Open YouTube.',turn:'qualifier'}))
  })
  it.each([
    ['Did you mean Hillsong Worship?',true],
    ['Did you mean Hillsong Worship or Hillsong United?',false],
    ['Did you mean worship music?',false],
  ])('binds a short reply to the clarification actually spoken: %s',async(spoken,expected)=>{
    const {state,emit}=setup()
    const speech=async(id:string,text:string)=>{
      await emit({type:'input_audio_buffer.speech_started',item_id:id})
      await emit({type:'conversation.item.input_audio_transcription.completed',item_id:id,transcript:text})
    }
    const submit=async(id:string)=>{
      await emit({type:'response.created',response:{id}})
      await emit({type:'response.done',response:{id,status:'completed',output:[{type:'function_call',call_id:id,name:'browser_control',arguments:'{"action":"inspect"}'}]}})
    }
    state.run.mockResolvedValueOnce({output:'Clarify the topic.',searchClarification:{id:'question',topic:'Hillsong Worship'},finishVoiceTurn:true})
    await speech('first','Can you find Hillsong on YouTube?');await submit('one')
    await emit({type:'response.created',response:{id:'question-audio'}})
    await emit({type:'response.output_audio_transcript.done',response_id:'question-audio',transcript:spoken})
    await speech('second','Yes.');await submit('two')
    const call=vi.mocked(state.run).mock.calls.at(-1) as unknown as [Record<string,unknown>]
    expect(call[0].searchConfirmation).toBe(expected?'question':undefined)
  })
  it('discards obsolete tool proposals on interruption or disconnect',async()=>{
    const {state,emit,events}=setup()
    await emit({type:'input_audio_buffer.speech_started',item_id:'old'})
    await emit({type:'response.created',response:{id:'r'}})
    const pending=emit(response)
    await emit({type:'input_audio_buffer.speech_started',item_id:'new'})
    events.dispose();await pending
    expect(state.run).not.toHaveBeenCalled();expect(state.send).not.toHaveBeenCalled()
  })
  it('drops a pending consent result after emergency stop and keeps the audio session available',async()=>{
    const {state,emit,events}=setup()
    let release!:()=>void
    state.run.mockImplementationOnce(()=>new Promise(resolve=>{release=()=>resolve({output:'stale',image:''})}))
    await emit({type:'input_audio_buffer.speech_started',item_id:'a'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'a',transcript:'Point to the tab.'})
    await emit({type:'response.created',response:{id:'r'}})
    const active=emit(response)
    await vi.waitFor(()=>expect(state.run).toHaveBeenCalledTimes(1))
    events.cancelPending();release();await active
    expect(state.send).toHaveBeenCalledTimes(1)
    expect(state.send).toHaveBeenCalledWith(expect.objectContaining({type:'conversation.item.create',item:expect.objectContaining({call_id:'call',output:expect.stringContaining('"cancelled":true')})}))
    await emit({type:'input_audio_buffer.speech_started',item_id:'b'})
    expect(state.onInput).toHaveBeenCalledTimes(2)
  })
  it('retains the verified outcome of an in-flight action after a progress question',async()=>{
    const {state,emit}=setup()
    let complete!:()=>void
    state.run.mockImplementationOnce(()=>new Promise(resolve=>{complete=()=>resolve({output:'Verified display 8',verification:'verified'})}))
    await emit({type:'input_audio_buffer.speech_started',item_id:'a'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'a',transcript:'Calculate 3 plus 5.'})
    await emit({type:'response.created',response:{id:'r'}})
    const ongoing=emit({...response,response:{...response.response,output:[{...response.response.output[0],name:'calculate_in_window'}]}})
    await vi.waitFor(()=>expect(state.run).toHaveBeenCalledTimes(1))
    await emit({type:'input_audio_buffer.speech_started',item_id:'b'})
    await emit({type:'conversation.item.input_audio_transcription.completed',item_id:'b',transcript:'How is it going?'})
    complete();await ongoing
    expect(state.send).toHaveBeenCalledExactlyOnceWith({type:'conversation.item.create',item:{type:'function_call_output',call_id:'call',output:'Verified display 8'}})
  })
})
