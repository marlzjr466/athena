import type { Group, Mesh } from 'three'
import type { RobotAnimator } from './robotAnimation'
import type { makeRobotMaterials } from './robotMaterials'

export function applyRobotPose(rig: Group, left: Mesh, right: Mesh, materials: ReturnType<typeof makeRobotMaterials>, animator: RobotAnimator, glowIntensity: number) {
  const { uniforms, rim, hand } = materials
  const { face } = animator, s = face.shape, open = 1 - face.blink
  uniforms.robotEyes.value.set((s.left + animator.eyeAttention) * open, (s.right + animator.eyeAttention) * open, s.width, s.arch)
  uniforms.robotGaze.value.set(s.x + animator.gazeX, s.y + animator.gazeY, s.leftSlope, s.rightSlope)
  const speech = face.speech
  uniforms.robotMouth.value.set(s.mouthWidth + speech * (.012 - .052 * face.roundness),
    s.mouthHeight + speech * (.086 + .022 * face.roundness) + animator.laugh, s.smile * (1 - .56 * speech), s.hollow * (1 - speech))
  const power = animator.light * (.65 + .35 * glowIntensity)
  uniforms.robotLight.value.set(s.cheeks, s.light * power, s.leftY, s.rightY)
  rim.emissiveIntensity = power * .88
  hand.emissiveIntensity = animator.handLight * power
  rig.position.y = animator.y
  rig.quaternion.copy(animator.rotation)
  rig.scale.setScalar(animator.scale)
  for (let i = 0; i < animator.hands.length; i++) {
    const paddle = i === 0 ? left : right
    const pose = animator.hands[i]
    paddle.position.copy(pose.position)
    paddle.rotation.set(pose.pitch, 0, pose.angle)
  }
}
