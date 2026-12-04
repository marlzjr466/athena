import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

/** Existing demand canvases sleep when hidden. On a busy GPU the core can
 * trade Retina samples for frame time without altering the saved preference. */
export function AvatarRenderClock({ fps, active, maxDpr }: { fps:number; active:boolean; maxDpr?:number }) {
  const { invalidate,setDpr,gl }=useThree()
  const budget=useRef({frames:0,elapsed:0,good:0})
  useEffect(()=>{
    budget.current={frames:0,elapsed:0,good:0}
    if(!active)return
    invalidate()
    const interval=window.setInterval(invalidate,1000/fps)
    return ()=>window.clearInterval(interval)
  },[active,fps,invalidate,maxDpr])
  useFrame((_,dt)=>{
    if(!active || !maxDpr || maxDpr<=1 || dt>.25)return
    const sample=budget.current
    sample.frames++;sample.elapsed+=dt
    if(sample.elapsed<2)return
    const achieved=sample.frames/sample.elapsed, current=gl.getPixelRatio()
    sample.good=achieved>fps*.9 ? sample.good+1 : 0
    let next=current
    if(achieved<fps*.64)next=Math.max(1,current-.25)
    else if(sample.good>=3){next=Math.min(maxDpr,current+.25);sample.good=0}
    if(Math.abs(next-current)>.01)setDpr(next)
    sample.frames=0;sample.elapsed=0
  })
  return null
}
