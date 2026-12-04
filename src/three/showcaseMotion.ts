import type { Settings } from '../../shared/settings'

export type AvatarVariant = Settings['avatarVariant']

// Keep the full body in view as the preview column narrows.
export function showcasePreviewCameraPose(aspect: number) {
  const fov = 35, halfHeight = 2.55, halfWidth = 2.25
  const distance = Math.max(halfHeight, halfWidth / Math.max(.55, aspect)) / Math.tan(fov * Math.PI / 360) + .6
  return { x: 0, y: 1.05, z: distance, targetY: 1.05, fov }
}

export function vroidPreviewCameraPose(aspect: number, height: number, width: number) {
  const fov = 35
  // Frame measured body dimensions at 80% height, preserving full width on
  // narrow panels. This camera is independent of the desktop size preference.
  const z = Math.max(height / .8, width / (.9 * Math.max(.1, aspect))) / (2 * Math.tan(fov * Math.PI / 360))
  return { x: 0, y: height * .035, z, targetY: height * .035, fov }
}

export function showcaseRenderPolicy(quality: Settings['renderQuality'], reduced: boolean, economy: boolean) {
  return { fps: reduced ? 8 : economy ? 15 : { performance: 20, balanced: 30, quality: 45 }[quality], dpr: economy || quality === 'performance' ? 1 : quality === 'quality' ? 1.75 : 1.5, particles: reduced || economy ? 0 : quality === 'performance' ? 8 : 24 }
}

export function coreRenderPolicy(quality: Settings['renderQuality'], reduced:boolean, economy:boolean, busy:boolean, deviceDpr:number) {
  const fps = busy ? {performance:24,balanced:40,quality:60} : {performance:15,balanced:24,quality:30}
  const limit = economy || quality==='performance' ? 1 : quality==='quality' ? 2 : 1.5
  return { fps:reduced ? 8 : economy ? 15 : fps[quality], dpr:Math.min(limit,Math.max(1,deviceDpr)) }
}
