import { describe, expect, it } from 'vitest'
import { RobotAnimator, robotStates, type RobotActivity, type RobotMotionOptions, type RobotSignals } from '../src/three/robotAnimation'
import { RobotFaceController, speakingStyle, type RobotExpression } from '../src/three/robotFace'
import { IDLE_ACTIONS } from '../shared/idleActions'

const motion: RobotMotionOptions = { intensity: 1, taskIntensity: 1, reduced: false, hover: true, idleSmiles: true, completion: true, greeting: false, screenSide: 1 }
const quiet = { wake: -Infinity, interrupted: -Infinity }
const idle: RobotActivity = { state: 'idle' }
function frame(robot: RobotAnimator, activity: RobotActivity, time: number, sound: RobotSignals = quiet) {
  robot.update(activity, robotStates(activity), sound, motion, .04, time, time)
}

describe('Athena Robot', () => {
  it('smooths all twelve expressions and blinks independently of a wink', () => {
    const poses: RobotExpression[] = ['neutral','happy','excited','thinking','curious','surprised','confused','sad','laughing','winking','focused','sleepy']
    const face = new RobotFaceController(() => 0)
    const settled = new Set<string>()
    for (const id of poses) {
      for (let i = 0; i < 36; i++) face.update(id, i * .04, .04, 0)
      settled.add(JSON.stringify(Object.values(face.shape).map(x => x.toFixed(2))))
    }
    expect(settled.size).toBe(12)
    face.update('winking', 1.8, .04, 0)
    expect(face.shape.right).toBeGreaterThan(.18)
    face.update('winking', 1.884, .084, 0)
    expect(face.blink).toBeCloseTo(1)
    face.update('winking', 2.12, .1, 0)
    expect(face.blink).toBe(0)
    expect(face.shape.left).toBeGreaterThan(face.shape.right * 3)
  })
  it('opens only on measured playback, shapes vowels from its spectrum and releases on interruption while a tool keeps running', () => {
    const robot = new RobotAnimator()
    const active: RobotActivity = { state: 'speaking', coreActivity: { thinking: false, executing: true, toolAt: 900, endedAt: 0 } }
    frame(robot, active, 1000)
    expect(robot.face.speech).toBe(0)
    for (let i = 0; i < 18; i++) frame(robot, active, 1040 + i * 40, { ...quiet, playback: { level: .8, bands: [.8,.5,.1,0] } })
    expect(robot.face.speech).toBeCloseTo(.8)
    expect(robot.face.roundness).toBeGreaterThan(.8)
    expect(robot.hands[0].position.z).toBeGreaterThan(.25)
    frame(robot, active, 1800, { ...quiet, interrupted: 1800, microphone: { level: .7 } })
    expect(robot.face.speech).toBe(0)
    expect(robot.face.roundness).toBe(0)
    expect(robot.eyeAttention).toBeGreaterThan(0)
    expect(robot.handLight).toBeGreaterThan(0)
  })
  it('uses the microphone for attention, and raises one hand to think without speech playback', () => {
    const robot = new RobotAnimator()
    for (let i = 0; i < 20; i++) frame(robot, { state: 'listening' }, i * 40)
    const quietLight = robot.light
    for (let i = 20; i < 40; i++) frame(robot, { state: 'listening' }, i * 40, { ...quiet, microphone: { level: .8 } })
    expect(robot.light).toBeGreaterThan(quietLight + .1)
    expect(robot.face.speech).toBe(0)
    for (let i = 40; i < 70; i++) frame(robot, { state: 'thinking' }, i * 40)
    expect(robot.hands[1].position.z - robot.hands[0].position.z).toBeGreaterThan(.4)
    expect(['thinking','focused']).toContain(robot.expression)
  })
  it('distinguishes success, failure, cancellation and stale outcomes', () => {
    const robot = new RobotAnimator()
    const result = (at: number, outcome: 'complete' | 'failed' | 'cancelled'): RobotActivity => ({
      state: 'idle', coreActivity: { thinking: false, executing: false, toolAt: 0, endedAt: at, outcome },
    })
    frame(robot, result(1000, 'complete'), 1210)
    expect(robot.expression).toBe('happy')
    frame(robot, result(1220, 'failed'), 1430)
    expect(robot.expression).toBe('confused')
    frame(robot, result(1440, 'cancelled'), 1650)
    expect(robot.expression).toBe('neutral')
    const resumed = new RobotAnimator()
    frame(resumed, result(1000, 'complete'), 10000)
    expect(resumed.expression).not.toBe('happy')
  })
  it('adapts every saved action, yields to listening, and infers spoken tone locally', () => {
    for (const id of IDLE_ACTIONS) {
      const robot = new RobotAnimator()
      const activity = { ...idle, idleAction: { id, startedAt: 1000, durationMs: 2000 } }
      for (let time = 1000; time <= 2000; time += 40) frame(robot, activity, time)
      expect(robot.rotation.toArray().every(Number.isFinite)).toBe(true)
      if (id === 'wave') expect(robot.expression).toBe('winking')
      if (id === 'sitting') expect(robot.expression).toBe('sleepy')
      if (id === 'front-flip') expect(Math.abs(robot.rotation.x)).toBeGreaterThan(.9)
      frame(robot, { ...activity, state: 'listening' }, 2040)
      expect(robot.expression).toBe('neutral')
    }
    expect(['Hello there.', 'Fantastic!', 'An important detail.', 'How are you?', 'Take your time.'].map(speakingStyle))
      .toEqual(['friendly','excited','serious','curious','gentle'])
  })
})
