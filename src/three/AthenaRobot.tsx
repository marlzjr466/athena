import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Mesh } from 'three'
import type { Settings } from '../../shared/settings'
import { desktop } from '../services/desktop'
import { avatarAudio, avatarCue } from './voiceAmplitude'
import { RobotAnimator, robotStates, type RobotActivity } from './robotAnimation'
import { speakingStyle, type SpeakingStyle } from './robotFace'
import { makeRobotGeometry } from './robotGeometry'
import { makeRobotMaterials } from './robotMaterials'
import { applyRobotPose } from './robotPose'

interface RobotProps {
  settings: Settings; activity?: RobotActivity; reduced: boolean; economy?: boolean
  greeting?: boolean; portrait?: boolean; screenSide?: number; active?: boolean
}

export function AthenaRobot({ settings, activity, reduced, economy = false, greeting = false, portrait = false, screenSide = 1, active = true }: RobotProps) {
  const compact = portrait || economy || settings.renderQuality === 'performance'
  const geometry = useMemo(() => makeRobotGeometry(compact), [compact])
  const materials = useMemo(makeRobotMaterials, [])
  const animator = useMemo(() => new RobotAnimator(), [])
  const states = useMemo(() => robotStates(activity), [activity])
  const rig = useRef<Group>(null), left = useRef<Mesh>(null), right = useRef<Mesh>(null)
  const tone = useRef<{ style?: SpeakingStyle; at: number }>({ at: -Infinity })
  useEffect(() => () => { for (const mesh of Object.values(geometry)) mesh.dispose() }, [geometry])
  useEffect(() => () => materials.dispose(), [materials])
  useEffect(() => {
    if (portrait || !active) return
    let replyId = '', tail = ''
    const remember = (text: string) => { tone.current = { style: speakingStyle(text), at: performance.now() } }
    const releaseVoice = desktop.onHandsFreeReplyProgress(event => {
      if (event.type !== 'text' || !event.text || event.ownership?.origin !== 'athena-local') return
      if (event.id !== replyId) { replyId = event.id; tail = '' }
      tail = (tail + event.text.slice(-260)).slice(-260)
      remember(tail)
    })
    const releaseChat = desktop.onAthenaChat(chat => {
      const reply = chat.messages.at(-1)
      if (reply?.role === 'assistant' && (reply.ownership ?? chat.ownership)?.origin === 'athena-local' && reply.content)
        remember(reply.content.slice(-260))
    })
    return () => { releaseVoice(); releaseChat() }
  }, [portrait, active])

  useFrame((_, delta) => {
    if (!rig.current || !left.current || !right.current || !active) return
    if (portrait) {
      materials.uniforms.robotLight.value.y = .70 + settings.glowIntensity * .30
      return
    }
    const now = performance.now()
    animator.update(activity, states, {
      microphone: avatarAudio('microphone', now), playback: avatarAudio('playback', now),
      wake: avatarCue.wake, interrupted: avatarCue.interrupted,
      style: now - tone.current.at < 12000 ? tone.current.style : undefined,
    }, {
      intensity: settings.animationIntensity * (economy ? .58 : 1), taskIntensity: settings.taskAnimationIntensity * (economy ? .58 : 1),
      reduced, hover: settings.hoverAnimation, idleSmiles: settings.randomActions && settings.enabledActions.includes('happy-pose'),
      completion: settings.taskCompletionNotification, greeting, screenSide,
    }, delta, now, Date.now())
    applyRobotPose(rig.current, left.current, right.current, materials, animator, settings.glowIntensity)
  })
  return <>
    <hemisphereLight args={['#e4f4ff', '#13acbd', .65]} />
    <directionalLight position={[-3, 5, 4]} color="#fffaf5" intensity={3.15} />
    <directionalLight position={[4, 2, 1]} color="#d7ecff" intensity={1.02} />
    <directionalLight position={[-.5, -4, .3]} color="#00eeff" intensity={2.05} />
    <group name="athena-classic" position={[0, .071, 0]} dispose={null}>
      <group name="athena-robot" ref={rig} rotation={portrait ? [0, -.12, .045] : [0, 0, 0]}>
        <mesh name="robot-pearl-housing" geometry={geometry.shell} material={materials.pearl} />
        <mesh name="robot-light-seal" geometry={geometry.rim} material={materials.rim} />
        <mesh name="robot-face-glass" geometry={geometry.glass} material={materials.display} />
        <mesh name="robot-left-hand" ref={left} geometry={geometry.hand} material={materials.hand} position={[-.919, -.085, .035]} rotation={[0, 0, -.28]} />
        <mesh name="robot-right-hand" ref={right} geometry={geometry.hand} material={materials.hand} position={[.919, -.085, .035]} rotation={[0, 0, .28]} />
      </group>
    </group>
  </>
}
