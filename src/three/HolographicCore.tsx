import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, ShaderMaterial, Vector4 } from 'three'
import type { Snapshot } from '../../shared/contracts'
import { floatingOrbFragment, floatingOrbVertex } from './floatingOrbShader'
import { idleActionPose } from './AthenaIdleActions'
import { flightPose } from '../../shared/flight'
import { avatarAudio, avatarCue } from './voiceAmplitude'

export type CoreActivity = Pick<Snapshot,'state'|'handsFreeState'|'floatingVoiceActive'|'taskVisual'|'coreActivity'> & Partial<Pick<Snapshot,'flight'|'idleAction'>>
interface CoreProps {
  activity?: CoreActivity; glow: number; intensity: number; particles: number
  hover: boolean; reduced: boolean; compact?: boolean; portrait?: boolean; greeting?: boolean
}
export function coreState(activity?: CoreActivity) {
  const voice=activity?.floatingVoiceActive ? activity.handsFreeState?.state : undefined
  const task=activity?.taskVisual
  const ongoing=task && !['idle','completed','failed','cancelled'].includes(task.mode)
  return {
    listening:voice==='listening'||voice==='follow-up'||(!voice && activity?.state==='listening'),
    speaking:voice==='speaking'||(!voice && activity?.state==='speaking'),
    thinking:voice==='processing'||activity?.state==='thinking'||activity?.state==='working'||task?.mode==='thinking'||!!activity?.coreActivity?.thinking,
    executing:!!activity?.coreActivity?.executing || !!(ongoing && (task.source==='voice-automation'||(task.activityType && task.activityType!=='assistant'))),
  }
}
function orbMaterial() {
  const number=(value=0)=>({value})
  const uniforms={uTime:number(),uSpin:number(),uAudio:number(),uThinking:number(),uListening:number(),uSpeaking:number(),uWork:number(),
    uTool:number(),uWake:number(),uSuccess:number(),uFailure:number(),uGlow:number(1),uTexture:number(.5),uMotion:number(),uBands:{value:new Vector4()}}
  const material=new ShaderMaterial({
    name:'Athena cyan membrane',vertexShader:floatingOrbVertex,fragmentShader:floatingOrbFragment,uniforms,
    transparent:true,depthWrite:false,toneMapped:false
  })
  return {uniforms,material}
}

export function HolographicCore({activity,glow,intensity,particles,hover,reduced,compact=false,portrait=false,greeting=false}:CoreProps) {
  const {uniforms:u,material}=useMemo(orbMaterial,[])
  const animation=useMemo(()=>coreState(activity),[activity])
  const orb=useRef<Group>(null)
  const invalidate=useThree(s=>s.invalidate)
  const grip=useRef({tool:0,ended:0,greeting:false,wake:0,interrupted:0})
  useEffect(()=>()=>material.dispose(),[material])
  useEffect(()=>{invalidate()},[glow,greeting,activity,reduced,particles,compact,invalidate])
  useFrame((_,delta)=>{
    const dt=Math.min(delta,.15), motion=portrait||reduced ? 0 : Math.max(0,intensity)
    const approach=(a:number,b:number,rate:number)=>MathUtils.damp(a,b,rate,dt)
    const seen=grip.current, signal=activity?.coreActivity
    const now=performance.now(), output=avatarAudio('playback',now), input=avatarAudio('microphone',now)
    // Chat's push-to-talk recorder has its own capture lease, independent of
    // floating voice. Its measured signal expires as soon as capture stops.
    const listening=animation.listening || (!portrait && !activity?.floatingVoiceActive && !!input)
    const audio=portrait ? undefined : output && (output.level>0 || animation.speaking) ? output : listening ? input : undefined
    const volume=audio?.level??0
    const responsive=reduced ? .23 : 1
    const speaking=!portrait && (animation.speaking || (output?.level??0)>.015)
    u.uAudio.value=approach(u.uAudio.value,volume*responsive,volume>u.uAudio.value ? 22 : 12)
    for(let i=0;i<4;i++) u.uBands.value.setComponent(i,approach(u.uBands.value.getComponent(i),(audio?.bands?.[i]??0)*responsive,14))
    u.uListening.value=approach(u.uListening.value,Number(listening),8)
    u.uSpeaking.value=approach(u.uSpeaking.value,Number(speaking)*responsive,12)
    u.uThinking.value=approach(u.uThinking.value,Number(animation.thinking),5)
    u.uWork.value=approach(u.uWork.value,Number(animation.executing),6)
    if(!portrait && (avatarCue.interrupted!==seen.interrupted)){
      seen.interrupted=avatarCue.interrupted; u.uAudio.value=0; u.uSpeaking.value=0; u.uBands.value.set(0,0,0,0)
    }
    if(!portrait && ((greeting&&!seen.greeting)||(avatarCue.wake!==seen.wake && now-avatarCue.wake<800)))u.uWake.value=responsive
    seen.greeting=greeting;seen.wake=avatarCue.wake
    if(signal?.toolAt && signal.toolAt!==seen.tool && Date.now()-signal.toolAt<1300)u.uTool.value=responsive
    if(signal?.endedAt && signal.endedAt!==seen.ended && Date.now()-signal.endedAt<1300){
      u.uSuccess.value=signal.outcome==='complete' ? responsive : 0
      u.uFailure.value=signal.outcome==='failed' ? responsive : 0
    }
    seen.tool=signal?.toolAt??0;seen.ended=signal?.endedAt??0
    u.uTool.value*=Math.exp(-dt*3.5);u.uWake.value*=Math.exp(-dt*2.4)
    u.uSuccess.value*=Math.exp(-dt*1.85);u.uFailure.value*=Math.exp(-dt*2.1)
    const rate=1+u.uThinking.value*1.65+u.uWork.value*2.25+u.uListening.value*.24
    u.uTime.value+=dt*motion; u.uSpin.value+=dt*rate*motion
    u.uGlow.value=(.66+.42*glow)*(1.+.16*u.uWake.value)
    u.uMotion.value=Math.min(1,motion)
    u.uTexture.value=MathUtils.clamp(particles,0,1)*(compact ? .55 : 1)
    const roaming=motion>0 && !animation.executing && !animation.speaking && !animation.listening && !animation.thinking
    const gesture=roaming && activity?.idleAction ? idleActionPose(activity.idleAction,Date.now()) : undefined
    const flight=roaming && activity?.flight ? flightPose(activity.flight,Date.now()) : undefined
    if(orb.current){
      orb.current.rotation.z=(flight?.lean??0)*.35+(gesture?.z??0)+(gesture?.y??0)*.35
      const idleBreath=roaming ? Math.min(1,motion)*.018*Math.sin(u.uTime.value*1.55) : 0
      orb.current.scale.setScalar(1+idleBreath)
      orb.current.position.y=(hover ? .009*Math.sin(u.uTime.value*1.05)*motion : 0)+(gesture?.lift??0)*.20+(flight?.lift??0)*.16
    }
  })
  return <group name="athena-classic" position={[0,.1,0]} scale={1.22}>
    <group name="holographic-core" ref={orb}>
      <mesh name="cyan-membrane-orb" material={material}>
        <sphereGeometry args={[.80, compact ? 48 : 80, compact ? 32 : 56]}/>
      </mesh>
    </group>
  </group>
}
