import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeRobotGeometry } from '../src/three/robotGeometry'
import { makeRobotMaterials } from '../src/three/robotMaterials'
import { createSplashScene } from '../src/startup/splashScene'

const mock = vi.hoisted(() => ({
  createRenderer: vi.fn(), renderers: [] as any[], observers: [] as any[],
}))
vi.mock('../src/three/robotGeometry', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/three/robotGeometry')>()
  return { ...actual, makeRobotGeometry: vi.fn((...args: Parameters<typeof actual.makeRobotGeometry>) => {
    const geometry = actual.makeRobotGeometry(...args)
    for (const mesh of Object.values(geometry)) vi.spyOn(mesh, 'dispose')
    return geometry
  }) }
})
vi.mock('../src/three/robotMaterials', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/three/robotMaterials')>()
  return { ...actual, makeRobotMaterials: vi.fn(() => {
    const materials = actual.makeRobotMaterials()
    vi.spyOn(materials, 'dispose')
    return materials
  }) }
})
vi.mock('three', async importOriginal => ({ ...await importOriginal<typeof import('three')>(), WebGLRenderer: class {
  domElement = document.createElement('canvas')
  renderLists = { dispose: vi.fn() }
  setAnimationLoop = vi.fn()
  setPixelRatio = vi.fn()
  setClearColor = vi.fn()
  setSize = vi.fn()
  render = vi.fn()
  dispose = vi.fn()
  forceContextLoss = vi.fn()
  constructor() { mock.createRenderer(); mock.renderers.push(this) }
} }))
beforeEach(() => {
  vi.clearAllMocks(); mock.renderers.length = 0; mock.observers.length = 0
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); disconnect = vi.fn(); constructor() { mock.observers.push(this) } })
})
afterEach(() => vi.unstubAllGlobals())
const options = (signal: AbortSignal) => ({ signal, reduced: false, presentation: () => ({ durationMs: 6000, startedAt: Date.now(), stage: 'intro' as const }) })

describe('startup scene resource ownership', () => {
  it('renders the robot and releases its resources exactly once on abort', () => {
    const abort = new AbortController(), host = document.createElement('div')
    const cleanup = createSplashScene(host, options(abort.signal))
    const renderer = mock.renderers[0]
    renderer.setAnimationLoop.mock.calls[0][0](16)
    expect(renderer.render).toHaveBeenCalledOnce()
    expect(host.dataset.model).toBe('robot')
    abort.abort(); cleanup()
    const geometry = vi.mocked(makeRobotGeometry).mock.results[0]
    const materials = vi.mocked(makeRobotMaterials).mock.results[0]
    if (geometry.type !== 'return' || materials.type !== 'return') throw new Error('The robot resources were not created.')
    for (const mesh of Object.values(geometry.value)) expect(mesh.dispose).toHaveBeenCalledOnce()
    expect(materials.value.dispose).toHaveBeenCalledOnce()
    expect(renderer.setAnimationLoop).toHaveBeenLastCalledWith(null)
    expect(renderer.renderLists.dispose).toHaveBeenCalledOnce()
    expect(renderer.dispose).toHaveBeenCalledOnce()
    expect(renderer.forceContextLoss).toHaveBeenCalledOnce()
    expect(mock.observers[0].disconnect).toHaveBeenCalledOnce()
    expect(host.querySelector('canvas')).toBeNull()
  })
  it('does not start an animation on an already aborted splash', () => {
    const abort = new AbortController(), host = document.createElement('div')
    abort.abort()
    const cleanup = createSplashScene(host, options(abort.signal))
    cleanup()
    expect(mock.renderers[0].setAnimationLoop).toHaveBeenCalledExactlyOnceWith(null)
    expect(mock.renderers[0].dispose).toHaveBeenCalledOnce()
    expect(host.querySelector('canvas')).toBeNull()
  })
  it('leaves the HTML presentation intact and releases resources after losing WebGL', () => {
    const host = document.createElement('div')
    const fallback = document.createElement('p')
    host.append(fallback)
    createSplashScene(host, options(new AbortController().signal))
    const loss = new Event('webglcontextlost', {cancelable:true})
    mock.renderers[0].domElement.dispatchEvent(loss)
    expect(loss.defaultPrevented).toBe(true)
    expect(host.dataset.fallback).toBe('true')
    expect(host.firstChild).toBe(fallback)
    expect(host.querySelector('canvas')).toBeNull()
    expect(mock.renderers[0].dispose).toHaveBeenCalledOnce()
  })
  it('uses the HTML fallback when the renderer cannot be created', () => {
    mock.createRenderer.mockImplementationOnce(() => { throw new Error('WebGL unavailable') })
    const host = document.createElement('div')
    const cleanup = createSplashScene(host, options(new AbortController().signal))
    cleanup()
    expect(host.dataset.fallback).toBe('true')
    expect(host.querySelector('canvas')).toBeNull()
    expect(makeRobotGeometry).not.toHaveBeenCalled()
  })
})
