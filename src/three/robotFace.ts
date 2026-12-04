import { MathUtils } from 'three'
import type { AudioBands } from '../../shared/speech'

const neutral = {
  left: 1, right: 1, width: 1, arch: 0, leftSlope: 0, rightSlope: 0,
  leftY: 0, rightY: 0, x: 0, y: 0, mouthWidth: .114, mouthHeight: .036,
  smile: .046, hollow: 0, cheeks: 0, light: 1,
}
const presets = {
  neutral,
  happy: { left: .24, right: .24, arch: .046, mouthWidth: .134, mouthHeight: .044, smile: .064, cheeks: 1, light: 1.09 },
  excited: { left: 1.16, right: 1.16, width: 1.10, mouthWidth: .126, mouthHeight: .061, smile: .045, cheeks: .72, light: 1.18 },
  thinking: { left: .80, right: .62, x: .045, y: .038, rightY: .012, mouthWidth: .061, mouthHeight: .012, smile: -.004 },
  curious: { left: 1.08, right: .72, leftY: .009, rightY: -.008, x: -.016, mouthWidth: .056, mouthHeight: .033, smile: .007 },
  surprised: { left: 1.21, right: 1.21, width: 1.13, mouthWidth: .052, mouthHeight: .061, smile: 0, hollow: .48, light: 1.15 },
  confused: { left: .68, right: .96, leftSlope: .23, rightY: .014, mouthWidth: .079, mouthHeight: .015, smile: -.022 },
  sad: { left: .57, right: .57, leftSlope: .24, rightSlope: -.24, y: -.033, mouthWidth: .083, mouthHeight: .016, smile: -.047, light: .82 },
  laughing: { left: .16, right: .16, arch: .055, mouthWidth: .121, mouthHeight: .058, smile: .068, cheeks: 1, light: 1.13 },
  winking: { left: 1.02, right: .18, mouthWidth: .116, mouthHeight: .040, smile: .050, cheeks: .30 },
  focused: { left: .58, right: .58, leftSlope: -.06, rightSlope: .06, mouthWidth: .078, mouthHeight: .014, smile: .013 },
  sleepy: { left: .37, right: .34, width: .96, y: -.015, mouthWidth: .066, mouthHeight: .012, smile: .014, light: .70 },
} satisfies Record<string, Partial<typeof neutral>>

export type RobotExpression = keyof typeof presets
export type SpeakingStyle = 'friendly' | 'excited' | 'serious' | 'curious' | 'gentle'
export function speakingStyle(text: string): SpeakingStyle {
  const tail = text.slice(-260).trim()
  if (/\b(careful|important|warning|failed|urgent|risk|error)\b/i.test(tail)) return 'serious'
  if (/\b(sorry|take your time|gently|here for you|no rush|rest|breathe)\b/i.test(tail)) return 'gentle'
  if (/\?|\b(wonder|curious)\b/i.test(tail)) return 'curious'
  if (/!|\b(yay|fantastic|amazing|hooray)\b/i.test(tail)) return 'excited'
  return 'friendly'
}
const keys = Object.keys(neutral) as (keyof typeof neutral)[]

/** All expression channels are continuous. A blink and articulation are
 * independent layers so neither can overwrite a wink or a smiling eye. */
export class RobotFaceController {
  readonly shape = { ...neutral }
  blink = 0
  speech = 0
  roundness = 0
  private nextBlink: number
  private blinkStart = -Infinity
  constructor(private random = Math.random) { this.nextBlink = 1.8 + random() * 2.6 }

  update(expression: RobotExpression, time: number, dt: number, playback: number, bands?: AudioBands, interrupted = false) {
    const target: Partial<typeof neutral> = presets[expression]
    const blend = 1 - Math.exp(-dt * 11)
    for (const key of keys) this.shape[key] += ((target[key] ?? neutral[key]) - this.shape[key]) * blend
    if (time >= this.nextBlink) {
      this.blinkStart = time
      this.nextBlink = time + 2.7 + this.random() * 3.3
    }
    const age = time - this.blinkStart
    this.blink = MathUtils.smoothstep(age, 0, .073) * (1 - MathUtils.smoothstep(age, .095, .23))
    const level = MathUtils.clamp(playback, 0, 1)
    this.speech = interrupted ? 0 : MathUtils.damp(this.speech, level, level > this.speech ? 34 : 19, dt)
    // Low vowels round the opening. Mid and high bands spread it horizontally.
    const rounded = bands ? MathUtils.clamp((bands[0] + bands[1] * .55 - bands[2] - bands[3] * .55) * 1.4, -1, 1) : 0
    this.roundness = interrupted ? 0 : MathUtils.damp(this.roundness, rounded, 16, dt)
  }
}
