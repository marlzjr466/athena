import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { flightPose } from '../../shared/flight'
import type { IdleActionSession } from '../../shared/idleActions'
import type { Snapshot, TaskVisualMode } from '../../shared/contracts'
import type { AudioBands } from '../../shared/speech'
import { idleActionPose } from './AthenaIdleActions'
import { RobotFaceController, type RobotExpression, type SpeakingStyle } from './robotFace'
import { workingGaze } from './taskWorkingPose'

export type RobotActivity = Pick<Snapshot, 'state' | 'handsFreeState' | 'taskVisual' | 'coreActivity'> & Partial<Pick<Snapshot, 'flight' | 'idleAction'>>
const terminal = (mode?: TaskVisualMode) => mode === 'completed' || mode === 'failed' || mode === 'cancelled'
export function robotStates(activity?: RobotActivity) {
  const voice = activity?.handsFreeState?.state, state = activity?.state, task = activity?.taskVisual
  const tool = task?.source === 'voice-automation' || Boolean(task?.activityType && task.activityType !== 'assistant')
  return {
    listening: voice === 'listening' || voice === 'follow-up' || state === 'listening',
    speaking: voice === 'speaking' || state === 'speaking',
    thinking: voice === 'processing' || state === 'thinking' || state === 'working' || task?.mode === 'thinking' || Boolean(activity?.coreActivity?.thinking),
    executing: Boolean(activity?.coreActivity?.executing || (tool && task && task.mode !== 'idle' && !terminal(task.mode))),
  }
}

interface Sound { level: number; bands?: AudioBands }
export interface RobotSignals {
  microphone?: Sound; playback?: Sound; wake: number; interrupted: number; style?: SpeakingStyle
}
export interface RobotMotionOptions {
  intensity: number; taskIntensity: number; reduced: boolean; hover: boolean; idleSmiles: boolean
  completion: boolean; greeting: boolean; screenSide: number
}
const { smoothstep, damp } = MathUtils
const expressionForStyle: Record<SpeakingStyle, RobotExpression> = {
  friendly: 'neutral', excited: 'excited', serious: 'focused', curious: 'curious', gentle: 'neutral',
}
function actionExpression(action: IdleActionSession | undefined, progress: number): RobotExpression {
  switch (action?.id) {
    case 'wave': return progress > .24 && progress < .72 ? 'winking' : 'neutral'
    case 'sitting': return progress > .77 ? 'surprised' : 'sleepy'
    case 'look-around': case 'turn-around': return 'curious'
    case 'happy-pose': return progress > .30 && progress < .76 ? 'laughing' : 'happy'
    case 'slight-jump': case 'hover-bounce': return 'excited'
    case 'stretch': return 'happy'
    default: return 'neutral'
  }
}

/** One instance per live surface. Body, hands, face and audio envelopes are
 * composed every rendered frame without changing React or application state. */
export class RobotAnimator {
  readonly face = new RobotFaceController()
  readonly rotation = new Quaternion()
  readonly hands = [-1, 1].map(side => ({ position: new Vector3(side * .919, -.085, .04), angle: side * .28, pitch: 0 }))
  private euler = new Euler(0, 0, 0, 'ZXY')
  private target = new Quaternion()
  private time = 0
  private phase = Math.random() * 6
  private endAt = 0
  private outcomeAt = -Infinity
  private outcome?: 'complete' | 'failed' | 'cancelled'
  private previousMode?: TaskVisualMode
  private taskHadTools = false
  private greetingAt = -Infinity
  private greeting = false
  private lastInterrupt = -Infinity
  private listen = 0
  private microphone = 0
  private thought = 0
  private work = 0
  private speakingEnergy = 0
  private softVoice = 0
  expression: RobotExpression = 'neutral'
  y = 0
  scale = 1
  gazeX = 0
  gazeY = 0
  eyeAttention = 0
  light = 1
  handLight = 0
  laugh = 0

  update(activity: RobotActivity | undefined, state: ReturnType<typeof robotStates>, signals: RobotSignals,
    options: RobotMotionOptions, delta: number, now: number, wall: number) {
    const dt = Math.min(.12, Math.max(0, delta))
    this.time += dt
    const t = this.time, phase = t + this.phase
    const mode = activity?.taskVisual?.mode ?? 'idle', event = activity?.coreActivity
    const interrupted = Number.isFinite(signals.interrupted) && signals.interrupted > this.lastInterrupt && now - signals.interrupted < 300
    this.lastInterrupt = signals.interrupted
    const wake = 1 - smoothstep((now - signals.wake) / 1000, .12, 1.1)
    const playback = interrupted ? 0 : signals.playback?.level ?? 0
    const mic = signals.microphone?.level ?? 0
    const talking = !interrupted && (playback > .008 || state.speaking && (!state.listening || playback > 0))
    const listening = state.listening || wake > .03 || (!talking && !state.thinking && !state.executing && mic > .012) || interrupted
    this.listen = damp(this.listen, +listening, 8, dt)
    this.microphone = damp(this.microphone, listening ? mic : 0, mic > this.microphone ? 22 : 10, dt)
    this.thought = damp(this.thought, +(state.thinking && !state.executing && !talking && !listening), 6, dt)
    this.work = damp(this.work, +state.executing, 7, dt)
    this.speakingEnergy = interrupted ? 0 : damp(this.speakingEnergy, playback, 4, dt)

    if (mode === 'idle') this.taskHadTools = false
    else if (state.executing) this.taskHadTools = true
    if (event?.endedAt && event.endedAt !== this.endAt) {
      this.endAt = event.endedAt
      this.outcomeAt = now - Math.max(0, wall - event.endedAt)
      this.outcome = event.outcome
    } else if (mode !== this.previousMode && terminal(mode) && (this.taskHadTools || (this.outcome && terminal(this.previousMode)))) {
      this.outcomeAt = now
      this.outcome = mode === 'completed' ? 'complete' : mode === 'failed' ? 'failed' : 'cancelled'
      this.taskHadTools = false
    }
    this.previousMode = mode
    const outcomeAge = (now - this.outcomeAt) / 1000
    const finish = options.completion ? smoothstep(outcomeAge, 0, .16) * (1 - smoothstep(outcomeAge, .68, 1.42)) : 0
    const success = this.outcome === 'complete' ? finish : 0, failure = this.outcome === 'failed' ? finish : 0
    const tool = event?.toolAt ? 1 - smoothstep((wall - event.toolAt) / 1000, .06, .68) : 0
    if (options.greeting && !this.greeting) this.greetingAt = now
    this.greeting = options.greeting
    const free = !(listening || talking || state.thinking || state.executing || success || failure)
    const waveAge = (now - this.greetingAt) / 1000
    const greeting = free && !activity?.flight ? smoothstep(waveAge, 0, .2) * (1 - smoothstep(waveAge, 1.10, 1.54)) : 0
    const session = free && !activity?.flight && !options.reduced ? activity?.idleAction : null
    const action = session && wall >= session.startedAt && wall < session.startedAt + session.durationMs ? session : undefined
    const progress = action ? (wall - action.startedAt) / action.durationMs : 0
    const envelope = smoothstep(progress, 0, .18) * (1 - smoothstep(progress, .80, 1))
    const gesture = action ? idleActionPose(action, wall) : undefined
    const flight = free && activity?.flight ? flightPose(activity.flight, wall) : undefined
    const sleepy = activity?.state === 'sleeping' || (action?.id === 'sitting' && progress < .77)
    const style = signals.style ?? (this.speakingEnergy > .64 ? 'excited' : this.speakingEnergy < .17 ? 'gentle' : 'friendly')
    this.softVoice = damp(this.softVoice, +(talking && style === 'gentle'), 7, dt)
    const variation = Math.sin(phase * .69)
    let expression: RobotExpression = 'neutral'
    if (failure > .05) expression = 'confused'
    else if (success > .05) expression = 'happy'
    else if (talking) expression = expressionForStyle[style === 'excited' && this.speakingEnergy < .04 ? 'friendly' : style]
    else if (listening) expression = wake > .78 ? 'surprised' : 'neutral'
    else if (state.executing) expression = 'focused'
    else if (state.thinking) expression = variation < -.78 ? 'focused' : 'thinking'
    else if (sleepy) expression = 'sleepy'
    else if (activity?.state === 'error') expression = 'sad'
    else if (activity?.state === 'happy') expression = 'happy'
    else if (greeting > .15) expression = waveAge > .38 && waveAge < .96 ? 'winking' : 'excited'
    else if (action) expression = actionExpression(action, progress)
    else if (options.idleSmiles && !options.reduced && !flight && phase % 19 > 17.85) expression = 'happy'
    this.expression = expression
    this.face.update(expression, t, dt, playback, signals.playback?.bands, interrupted)
    const motion = options.reduced ? 0 : options.intensity
    const workMotion = options.reduced ? 0 : options.taskIntensity
    const resting = free && !sleepy
    const gaze = state.executing ? workingGaze(mode === 'idle' ? 'browser' : mode, phase, workMotion, options.reduced) : undefined
    const side = options.screenSide
    this.gazeX = damp(this.gazeX, (this.thought * (variation > 0 ? -.076 : .023) + this.work * (side * .05 + ((gaze?.u ?? .5) - .5) * .12) + (resting ? Math.sin(phase * .65) * .012 : 0)) * motion, 8, dt)
    this.gazeY = damp(this.gazeY, (.016 * this.thought - .047 * this.work + ((gaze?.v ?? .5) - .5) * .08) * motion, 8, dt)
    this.eyeAttention = this.listen * .07 + this.microphone * .12 - this.softVoice * .13
    this.laugh = expression === 'laughing' ? (.5 + .5 * Math.sin(phase * 21)) * envelope * .017 * motion : 0
    this.light = 1 + this.listen * .06 + this.microphone * .19 + wake * .11 + tool * .13 + success * .12 - this.softVoice * .07
      + motion * (.020 * Math.sin(phase * 1.48) + this.thought * .055 * Math.sin(phase * 3.1))
    this.handLight = damp(this.handLight, this.work * (.08 + .13 * tool + workMotion * .09 * (.5 + .5 * Math.sin(phase * 5))), 10, dt)

    const wave = Math.max(greeting, action?.id === 'wave' ? envelope : 0)
    const stretch = action?.id === 'stretch' ? envelope : 0
    const celebrate = Math.max(success, action?.id === 'happy-pose' ? envelope : 0)
    const breath = Math.sin(phase * (sleepy ? .85 : 1.64))
    const pitch = (this.listen * .066 + this.microphone * .075 + this.thought * -.055 + this.work * .084
      + this.face.speech * -.043 + (gesture?.headPitch ?? 0) + (flight?.pitch ?? 0)) * motion
    const flip = action?.id === 'front-flip' || action?.id === 'back-flip'
    const turn = flip ? (action.id === 'front-flip' ? -1 : 1) * Math.PI * (smoothstep(progress, 0, .40) + smoothstep(progress, .60, 1)) : gesture?.x ?? 0
    const yaw = (-.075 + Math.sin(phase * .49) * .077 + this.work * side * .25 + this.thought * .105 * variation
      + (gesture?.headYaw ?? 0) + this.face.speech * .07) * motion
    const roll = (Math.sin(phase * .71) * .030 + this.thought * .12 + failure * -.15 + wave * .115
      + (expression === 'curious' ? -.092 : 0) + (gesture?.z ?? 0) + (flight?.lean ?? 0) * .32) * motion
    this.euler.set(pitch + turn * (motion > 0 ? 1 : 0), yaw + (motion > 0 ? (gesture?.y ?? 0) + (flight?.yaw ?? 0) : 0), roll, 'ZXY')
    this.rotation.slerp(this.target.setFromEuler(this.euler), 1 - Math.exp(-dt * (flip || flight ? 22 : 8)))
    const bounce = success * Math.sin(Math.min(1, outcomeAge / .70) * Math.PI) * .13
    this.y = damp(this.y, motion * ((options.hover ? breath * (sleepy ? .016 : .028) : 0) + bounce + (gesture?.lift ?? 0)), 13, dt)
    this.scale = damp(this.scale, 1 + motion * (breath * .006 + ((gesture?.scale ?? 1) - 1) * .65), 10, dt)

    for (let i = 0; i < 2; i++) {
      const hand = this.hands[i], sign = i === 0 ? -1 : 1, beat = Math.sin(phase * 4.7 + i * 2.9)
      const salute = i === 0 ? wave : 0
      const chin = i === 1 ? this.thought : 0
      const tap = this.work * workMotion
      const excited = expression === 'excited' ? .06 * (1 + beat) : 0
      const lift = excited + this.listen * .075 + this.microphone * .065 + this.face.speech * (.072 + beat * .05) * (1 - this.softVoice * .60)
      const x = sign * (.919 + motion * (salute * .035 + stretch * .12 + celebrate * .055 - chin * .48) - tap * .09)
      const y = -.085 + motion * (Math.sin(phase * 1.41 + i * 2) * .015 + lift + salute * (.39 + .037 * Math.sin(phase * 15))
        + celebrate * .24 + stretch * .17 - chin * .245 - (sleepy ? .055 : 0)) + tap * (-.10 + beat * .058 + tool * .068)
      const z = .035 + motion * (this.listen * .075 + salute * .075 + chin * .58) + tap * (.38 + beat * .065 + tool * .095)
      hand.position.set(damp(hand.position.x, x, 10, dt), damp(hand.position.y, y, 10, dt), damp(hand.position.z, z, 11, dt))
      hand.angle = damp(hand.angle, sign * (.28 + motion * (.045 * Math.sin(phase + i) - salute * (1.44 + .24 * Math.sin(phase * 14))
        - stretch * 1.58 - celebrate * .96 + chin * .57 - this.listen * .15) - tap * .45), 12, dt)
      hand.pitch = damp(hand.pitch, tap * (.51 + beat * .19) + chin * .27 * motion, 10, dt)
    }
  }
}
