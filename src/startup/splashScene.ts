import { ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { StartupPresentation } from '../../shared/startup'
import { RobotAnimator, robotStates, type RobotMotionOptions } from '../three/robotAnimation'
import { makeRobotGeometry } from '../three/robotGeometry'
import { makeRobotMaterials } from '../three/robotMaterials'
import { applyRobotPose } from '../three/robotPose'

/** The same procedural robot as the companion, using the splash's isolated canvas. */
export function createSplashScene(host: HTMLElement, options: {
  signal: AbortSignal; reduced: boolean; presentation(): StartupPresentation
}): () => void {
  let renderer: WebGLRenderer
  try { renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }) }
  catch { host.dataset.fallback = 'true'; return () => {} }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = ACESFilmicToneMapping
  host.append(renderer.domElement)
  const scene = new Scene(), rig = new Group()
  const geometry = makeRobotGeometry(false), materials = makeRobotMaterials()
  const left = new Mesh(geometry.hand, materials.hand), right = new Mesh(geometry.hand, materials.hand)
  rig.add(
    new Mesh(geometry.shell, materials.pearl), new Mesh(geometry.rim, materials.rim),
    new Mesh(geometry.glass, materials.display), left, right,
  )
  scene.add(rig, new HemisphereLight('#e4f4ff', '#13acbd', .65))
  const key = new DirectionalLight('#fffaf5', 3.15); key.position.set(-3, 5, 4)
  const fill = new DirectionalLight('#d7ecff', 1.02); fill.position.set(4, 2, 1)
  const rim = new DirectionalLight('#00eeff', 2.05); rim.position.set(-.5, -4, .3)
  scene.add(key, fill, rim)
  const camera = new PerspectiveCamera(34, 1, .1, 30)
  camera.zoom = .57
  const resize = () => {
    const { width, height } = host.getBoundingClientRect()
    camera.aspect = Math.max(.1, width / Math.max(1, height))
    camera.position.set(0, .04, Math.max(3.65, .35 + 3.35 / camera.aspect))
    camera.lookAt(0, .04, 0)
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize()
  let disposed = false, revealed = false, previous = 0
  const cleanup = () => {
    if (disposed) return
    disposed = true
    renderer.setAnimationLoop(null); observer.disconnect()
    options.signal.removeEventListener('abort', cleanup)
    renderer.domElement.removeEventListener('webglcontextlost', lost)
    for (const mesh of Object.values(geometry)) mesh.dispose()
    materials.dispose()
    scene.clear(); renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss()
    renderer.domElement.remove()
  }
  const lost = (event: Event) => { event.preventDefault(); host.dataset.fallback = 'true'; cleanup() }
  renderer.domElement.addEventListener('webglcontextlost', lost)
  options.signal.addEventListener('abort', cleanup, { once: true })
  if (options.signal.aborted) { cleanup(); return cleanup }

  const animator = new RobotAnimator(), idle = robotStates()
  const signals = { wake: -Infinity, interrupted: -Infinity }
  const motion: RobotMotionOptions = {
    intensity: .65, taskIntensity: 0, reduced: options.reduced, hover: true, idleSmiles: false,
    completion: false, greeting: false, screenSide: 1,
  }
  renderer.setAnimationLoop((now: number) => {
    const dt = previous ? Math.min((now - previous) / 1000, .05) : 0
    previous = now
    const state = options.presentation()
    const elapsed = state.startedAt ? Math.max(0, (Date.now() - state.startedAt) / state.durationMs) : 0
    if (!revealed && elapsed >= (options.reduced ? .01 : .20) && state.stage !== 'exiting') {
      revealed = true; host.classList.add('revealed')
    }
    motion.greeting = !options.reduced && elapsed >= .40
    animator.update(undefined, idle, signals, motion, dt, now, Date.now())
    applyRobotPose(rig, left, right, materials, animator, 1)
    renderer.render(scene, camera)
    host.dataset.model = 'robot'
  })
  return cleanup
}
