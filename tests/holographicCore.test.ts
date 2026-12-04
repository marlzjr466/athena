import { describe, expect, it } from 'vitest'
import { CoreActivityFeed } from '../electron/main/coreActivity'
import { microphoneBands } from '../src/services/speech/avatarSpectrum'
import { makeCoreGeometry, orbitPosition } from '../src/three/holographicCoreGeometry'
import { avatarAudio, receiveAvatarMeter, avatarCue } from '../src/three/voiceAmplitude'
import type { ChatMessage } from '../shared/chat'

describe('holographic core', () => {
  it('distinguishes the frequency content of real PCM with equal RMS; silence has no voice energy', () => {
    const tone=(hz:number)=>Float32Array.from({length:512},(_,i)=>.25*Math.sin(2*Math.PI*hz*i/16000))
    expect(microphoneBands(tone(0))).toEqual([0,0,0,0])
    for (const [i,hz] of [187.5,625,1750,4250].entries()) {
      const band=microphoneBands(tone(hz))
      expect(band.indexOf(Math.max(...band))).toBe(i)
    }
    receiveAvatarMeter({source:'microphone',level:.6,bands:microphoneBands(tone(187.5))})
    receiveAvatarMeter({source:'playback',level:.4})
    expect(avatarAudio('microphone')?.level).toBe(.6)
    receiveAvatarMeter({level:0,cue:'interrupted'})
    expect(avatarAudio('playback')?.level).toBe(0)
    expect(avatarCue.interrupted).toBeGreaterThan(0)
    expect(avatarAudio('microphone',performance.now()+300)).toBeUndefined()
  })
  it('keeps distinct simultaneous activities, deduplicates tools and ignores restored endings', () => {
    let time=100,updates=0
    const feed=new CoreActivityFeed(()=>updates++,()=>++time)
    feed.chat({id:'old',role:'assistant',status:'complete'} as ChatMessage)
    expect(updates).toBe(0)
    feed.update('voice',1,true)
    feed.update('chat',0,false)
    const first=feed.state.toolAt
    feed.update('voice',1,true)
    expect(feed.state).toMatchObject({thinking:true,executing:true,toolAt:first})
    expect(updates).toBe(2)
    feed.update('chat',1,true)
    expect(feed.state.toolAt).toBeGreaterThan(first)
    feed.update('voice',1,true,'failed')
    expect(feed.state).toMatchObject({executing:true,outcome:'failed'})
    feed.update('chat',1,true,'cancelled')
    expect(feed.state).toMatchObject({executing:false,outcome:'cancelled'})
    feed.update('chat2',1,true)
    feed.update('chat2',1,true,'complete')
    expect(feed.state.outcome).toBe('complete')
  })
  it('builds real connected shells and counter-tilted orbits with a compact geometry budget', () => {
    const full=makeCoreGeometry(false),compact=makeCoreGeometry(true)
    try {
      expect(full.nodes.attributes.position.count).toBeGreaterThan(550)
      expect(compact.nodes.attributes.position.count).toBeLessThan(full.nodes.attributes.position.count)
      expect(full.net.attributes.endpoint.count).toBe(full.net.attributes.position.count)
      expect(orbitPosition(Math.PI/2,false)[2]).toBeGreaterThan(.8)
      expect(orbitPosition(3*Math.PI/2,true)[2]).toBeLessThan(-.8)
      expect(orbitPosition(0,true)[1]*orbitPosition(0,false)[1]).toBeLessThan(0)
    }finally{for(const g of [...Object.values(full),...Object.values(compact)])g.dispose()}
  })
})
