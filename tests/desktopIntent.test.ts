import { describe, expect, it } from 'vitest'
import { agreesToSearch, confirmsPendingAction, normalizeMediaIntent } from '../shared/desktopIntent'
import { youtubeBrowserStep } from '../shared/realtimeBrowserIntent'

describe('materializing Realtime media proposals',()=>{
  it('keeps an inspection read-only even during a spoken search or result selection',()=>{
    const speech='Search YouTube for classical guitar music'
    expect(youtubeBrowserStep(speech,true,{action:'inspect'})).toEqual({action:'inspect'})
    expect(youtubeBrowserStep(speech,true,{action:'type',label:'Search',text:'classical guitar music'})).toBeUndefined()
    expect(youtubeBrowserStep(speech,true,{action:'submit-search',label:'Search',text:'classical guitar music'})).toMatchObject({action:'search',topic:'classical guitar music'})
    expect(youtubeBrowserStep('Play the first video from these new search results and verify playback',true,{action:'read'})).toEqual({action:'inspect'})
  })
  it.each([
    ['Would you put something on while I work?',undefined,'music'],
    ['Puwedeng magpatugtog ng pamparelaks?', 'relaxing','relaxing music'],
    ['I could use a little jazz while I work.', 'jazz','jazz music'],
  ] as const)('uses a public music default for %s',(speech,genre,topic)=>{
    expect(normalizeMediaIntent({action:'play-topic',genre},speech,false)).toMatchObject({command:{action:'play-topic',topic},selectSite:true})
  })
  it.each([['louder','Palakasan mo ng kaunti.'],['pause','Sandali, pahinto muna.'],['result','Ibang kanta naman.'],['play','Ituloy mo na.']])('resolves %s only on a named or remembered player',(action,speech)=>{
    expect(normalizeMediaIntent({action},speech,true)).toMatchObject({command:{action},selectSite:false})
    expect(normalizeMediaIntent({action},speech,false)).toHaveProperty('error')
  })
  it('rejects substituted search text, competing destinations and unrequested new tabs',()=>{
    const goal={action:'play-topic',topic:'a private name'}
    expect(normalizeMediaIntent(goal,'Play something',false)).toHaveProperty('error')
    expect(normalizeMediaIntent({action:'play-topic'},'Put something on Spotify.',false)).toHaveProperty('error')
    expect(normalizeMediaIntent({action:'play-topic',newTab:true},'Put on music',false)).toHaveProperty('error')
  })
})
describe('answers to an identified search question',()=>{
  it.each(['Okay, do it.','Sige.','Oo, gawin mo.','Please do.','That’s fine.'] )('recognizes %s',speech=>expect(confirmsPendingAction(speech)).toBe(true))
  it.each(['','please po','Maybe later','How are you?','Sige pero hindi ngayon.'])('keeps %s unresolved',speech=>{
    expect(confirmsPendingAction(speech)).toBe(false)
    expect(agreesToSearch(speech,'unclear')).toBe(false)
  })
  it('handles a contextual affirmative in the same model turn',()=>{
    expect(agreesToSearch('Tamang tama ang pagkaintindi mo.','approve')).toBe(true)
    expect(agreesToSearch('Baka mamaya.','approve')).toBe(false)
    expect(agreesToSearch('I like the weather today.','approve')).toBe(false)
    expect(agreesToSearch('Sure, but not now.','approve')).toBe(false)
  })
})

describe('model-selected Athena dictation',()=>{
  it('stages the verbatim words from the microphone item and keeps submission separate',async()=>{
    const {resolvedComposerDictation}=await import('../electron/main/ai/voiceActionPlan')
    expect(resolvedComposerDictation('Pakiayos sa chat, ang sasabihin ko ay Kumusta ka ngayon?', 'Kumusta ka ngayon?')).toEqual({text:'Kumusta ka ngayon?',send:false})
    expect(resolvedComposerDictation('Type this into Slack, hello there.', 'hello there.')).toBeUndefined()
    expect(resolvedComposerDictation('Here are my words.', 'Generated substitute')).toBeUndefined()
    expect(resolvedComposerDictation('Send to the current chat, saying Hello.', 'Hello.')).toBeUndefined()
  })
})
