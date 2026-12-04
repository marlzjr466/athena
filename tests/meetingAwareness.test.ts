// @vitest-environment node
import { describe,it,expect,vi } from 'vitest'
import { mkdtemp,readdir,readFile,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { meetingPreferencesSchema, type MeetingSession } from '../shared/meetings'
import { MeetingRepository } from '../electron/main/meetings/meetingRepository'
import { meetingNotebook } from '../shared/meetingNotebook'
import { meetingVoiceIntent } from '../shared/meetingIntent'
import { selectMeetingApplication, selectMeetingWindow } from '../electron/main/meetings/meetingSelection'
import { MeetingTurns, localWav, rms16 } from '../electron/main/meetings/meetingTranscription'
import { voiceHistoryCipher } from '../electron/main/voice/voiceHistoryCipher'
const f=vi.hoisted(()=>({capture:vi.fn(()=>()=>{}),targets:vi.fn(async()=>[{id:'browser',name:'Browser',kind:'browser',playing:true}])}))
vi.mock('../electron/main/meetings/meetingSources',()=>({captureApplication:f.capture,meetingTargets:f.targets}))
import { MeetingAwareness } from '../electron/main/meetings/meetingAwareness'

function setup(){
  const session:MeetingSession={id:randomUUID(),awareness:true,title:'Private',createdAt:Date.now(),status:'ready',preferences:meetingPreferencesSchema.parse({system:true,systemSource:'browser'}),
    speakers:{microphone:'You',system:'Meeting participants'},segments:[],answers:[],draft:'',notes:'',screenReferences:[]}
  const hooks={credential:vi.fn(async()=>undefined),offline:()=>false,activity:vi.fn(),final:vi.fn(),local:vi.fn(),failed:vi.fn()}
  return {session,hooks,engine:new MeetingAwareness(hooks)}
}
describe('scoped meeting awareness',()=>{
  it('requires explicit application-wide scope for a browser, including before fallback',async()=>{
    const {engine,session,hooks}=setup()
    await expect(engine.start(session,{},false)).rejects.toThrow('all audio')
    expect(hooks.credential).not.toHaveBeenCalled();expect(f.capture).not.toHaveBeenCalled()
    await engine.start(session,{applicationConsent:true},false)
    expect(f.capture).toHaveBeenCalledWith('browser','auto',expect.any(Function),expect.any(Function),expect.any(Function))
    await engine.stop(true);session.preferences.systemSource='another'
    await expect(engine.start(session,{},true)).rejects.toThrow('no longer running')
  })
  it('never reads a cloud key without a per-session grant, including after a local pause',async()=>{
    const {engine,session,hooks}=setup()
    await engine.start(session,{applicationConsent:true},false);await engine.stop(true)
    session.preferences.transcription='openai';await expect(engine.start(session,{},true)).rejects.toThrow('audio-sharing')
    expect(hooks.credential).not.toHaveBeenCalled()
  })
  it('uses actual remote samples for participant activity and leaves the microphone independent',async()=>{
    const {engine,session,hooks}=setup();await engine.start(session,{applicationConsent:true},false)
    const now=Date.now(),silence=Buffer.alloc(4800),speech=Buffer.alloc(4800,24)
    engine.receive('system',silence,now);expect(engine.state.system.lastSignal).toBeUndefined()
    engine.receive('system',speech,now+100);expect(engine.state.microphone.frames).toBe(0)
    expect(engine.state.system.lastSignal).toBe(now+100);await engine.stop(false)
    expect(hooks.local).toHaveBeenCalledOnce();expect(engine.state.status).toBe('idle')
  })
  it('commits bounded turns with a short pre-roll and produces a valid 16 kHz local WAV',()=>{
    const append=vi.fn(),commit=vi.fn(),turns=new MeetingTurns({append,commit}),silence=Buffer.alloc(4800),speech=Buffer.alloc(4800,0x22)
    for(let i=0;i<20;i++)turns.push(silence,1000+i*100,0)
    expect(append).not.toHaveBeenCalled()
    turns.push(speech,3000,rms16(speech));for(let i=1;i<=7;i++)turns.push(silence,3000+i*100,0)
    expect(commit.mock.calls[0][0]).toMatchObject({start:2600,end:3700})
    expect(localWav(speech).readUInt32LE(24)).toBe(16000)
    expect(localWav(speech).length).toBe(3244)
  })
  it('keeps temporary transcripts off disk and encrypts saved notes and transcripts',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'athena-meeting-history-'))
    try{let key:string|null=null
      const cipher=voiceHistoryCipher({getPassword:async()=>key,setPassword:async v=>{key=v}},{open:()=>{throw Error('Invalid envelope')}})
      const repo=new MeetingRepository(dir,cipher),one=await repo.create('confidential title','general',true,false)
      const seg={id:randomUUID(),source:'system' as const,speaker:'Participants',status:'complete' as const,start:100,end:200,text:'private decisions'}
      await repo.segment(one.id,seg);expect(await repo.list()).toEqual([]);expect(await readdir(repo.directory(one.id))).toEqual([])
      one.segments.push(seg);one.notes='Reviewed the design brief.'
      const notebook=meetingNotebook(one)!
      await repo.writeNotebook(notebook)
      await repo.discardTemporary(one)
      const ciphertext=await readFile(join(dir,'notebook',one.id+'.json'),'utf8')
      expect(ciphertext).not.toContain(one.notes)
      const reopened=new MeetingRepository(dir,cipher)
      expect(await reopened.notebooks()).toEqual([notebook])
      expect(JSON.stringify(notebook)).not.toContain('private decisions')
      await reopened.delete(one.id)
      expect(await reopened.notebooks()).toEqual([])
      const two=await repo.create('confidential title','general',true,true);await repo.segment(two.id,seg)
      expect(await readFile(repo.path(two.id,'session.json'),'utf8')).not.toContain('confidential title')
      expect(await readFile(repo.path(two.id,'transcript.jsonl'),'utf8')).not.toContain('private decisions')
      expect((await repo.load(two.id)).segments[0].text).toBe('private decisions');await repo.delete(two.id)
      expect(await repo.list()).toEqual([])
    }finally{await rm(dir,{recursive:true,force:true})}
  })
})

it('resolves spoken meeting requests and chooses a scoped meeting source',()=>{
  expect(meetingVoiceIntent('Could you take notes for my meeting in Teams without my microphone?')).toEqual({operation:'start',application:'Teams',microphone:false})
  expect(meetingVoiceIntent('What did I miss?',true)).toMatchObject({operation:'summary'})
  expect(meetingVoiceIntent('Explain this slide.',true)).toMatchObject({operation:'screen'})
  expect(meetingVoiceIntent('What did I miss?',false)).toBeUndefined()
  expect(meetingVoiceIntent('Could you open My Notes?')).toEqual({operation:'open'})
  expect(meetingVoiceIntent('Turn on live meeting notes')).toEqual({operation:'watch'})
  expect(meetingVoiceIntent('What did we discuss in yesterday’s stand-up?')).toMatchObject({operation:'history',from:expect.any(String),through:expect.any(String)})
  const teams={id:'teams',name:'Microsoft Teams',kind:'conference' as const,playing:true}
  const zoom={id:'zoom',name:'Zoom',kind:'conference' as const,playing:false}
  expect(selectMeetingApplication([teams,zoom]).target).toBe(teams)
  const browser={id:'browser',name:'Browser',kind:'browser' as const,playing:true}
  expect(selectMeetingApplication([browser]).target).toBeUndefined()
  expect(selectMeetingApplication([zoom,{...browser,usingInput:true}]).target?.id).toBe('browser')
  expect(selectMeetingApplication([teams,{...browser,usingInput:true}]).target).toBeUndefined()
  expect(selectMeetingApplication([teams,{...zoom,playing:true}]).target).toBeUndefined()
  const chat={id:'1',name:'Chat | Person'}
  const slide={id:'2',name:'Design presentation'}
  expect(selectMeetingWindow([chat])).toBeUndefined()
  expect(selectMeetingWindow([chat,slide])).toBe(slide)
  expect(selectMeetingWindow([slide,{id:'3',name:'Second presentation'}])).toBeUndefined()
})

import { meetingDigest, citedMeetingAnswer } from '../shared/meetingDigest'
it('builds minutes solely from finalized, timestamped statements and never invents an owner',()=>{
  const {session}=setup()
  session.segments=[{id:randomUUID(),source:'system',start:1000,end:5000,status:'complete',text:'We agreed to test the blue calendar on Friday. Alex will write the release notes.',speaker:'Participants'},
    {id:randomUUID(),source:'microphone',start:2000,end:4000,status:'complete',provisional:true,text:'The project manager approved the budget.',speaker:'You'}]
  const result=meetingDigest(session,true)
  expect(result).toContain('Decisions');expect(result).toContain('Action items')
  expect(result).toContain('Alex will write the release notes.');expect(result).not.toContain('project manager')
  const answer=citedMeetingAnswer(session,'Who will write the release notes?','The project manager approved the budget.',session.segments)
  expect(answer).toContain('Alex will write');expect(answer).not.toContain('project manager')
  expect(citedMeetingAnswer(session,'Did anyone mention penguins?','Yes, penguins were approved.',session.segments)).toContain('could not find')
})

import { meetingConsentResponse } from '../shared/meetingIntent'
it('recognizes the recorded Realtime confirmation and distinguishes a changed scope or a condition',()=>{
  for(const words of ['Yes, everyone has been informed. Start now.','I already informed my team. You can start taking notes now.',"They already know, go ahead.",'Oo, nasabihan ko na sila. Simulan mo na.','You have my permission to start.']){
    expect(meetingConsentResponse(words),words).toBe('confirm')
  }
  for(const words of ['Can we start now?','Only if everyone has been informed. Start now.','Yes, but use Zoom instead.',"I haven't informed my team.",'The slide says start now.','Start sharing the recording.','Yes, start after lunch.']){
    expect(meetingConsentResponse(words),words).not.toBe('confirm')
  }
})
