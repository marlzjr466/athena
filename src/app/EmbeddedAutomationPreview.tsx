import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { PreviewFrame } from '../../shared/automationPreview'
import { desktop } from '../services/desktop'
import './embeddedAutomationPreview.css'

const sizeKey='athena.automationPreview.width'
const minWidth=160, maxWidth=840
function storedWidth(){
  try{
    const value=Number(localStorage.getItem(sizeKey))
    if(Number.isFinite(value) && value>=minWidth && value<=maxWidth)return value
  }catch{/* Storage is optional. */}
  return 360
}

export function EmbeddedAutomationPreview(){
  const [frame,setFrame]=useState<PreviewFrame|null>(null)
  const [width,setWidth]=useState(storedWidth)
  const host=useRef<HTMLDivElement>(null)
  const panel=useRef<HTMLDivElement>(null)
  const drag=useRef<{x:number;y:number;width:number;scale:number;edge:string}|null>(null)
  const preferred=useRef(width)
  useEffect(()=>desktop.onAutomationPreview(setFrame),[])
  if(!frame)return null
  const aspect=frame.size[0]/frame.size[1]
  function resize(candidate:number){
    const area=host.current
    if(!area)return
    const maximum=Math.min(maxWidth,area.clientWidth,area.clientHeight*aspect)
    const next=Math.round(Math.min(maximum,Math.max(Math.min(minWidth,maximum),candidate)))
    preferred.current=next
    setWidth(next)
  }
  function persist(){
    try{localStorage.setItem(sizeKey,String(Math.max(minWidth,preferred.current)))}catch{/* No persistent storage. */}
  }
  function start(e:PointerEvent<HTMLButtonElement>,edge:string){
    if(e.button!==0 || !panel.current || !host.current)return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const scale=host.current.getBoundingClientRect().width/host.current.clientWidth
    drag.current={x:e.clientX,y:e.clientY,width:panel.current.offsetWidth,scale,edge}
  }
  function move(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current
    if(!d || !e.currentTarget.hasPointerCapture(e.pointerId))return
    const dx=(d.x-e.clientX)/d.scale,dy=(e.clientY-d.y)*aspect/d.scale
    resize(d.width+(d.edge==='bottom'?dy:d.edge==='left'?dx:(dx+dy/(aspect*aspect))/(1+1/(aspect*aspect))))
  }
  const {mark,bounds}=frame,box=mark?.bounds
  const region=box && bounds && bounds.width>0 && bounds.height>0 ? {
    left:(box.x-bounds.x)*100/bounds.width,top:(box.y-bounds.y)*100/bounds.height,
    width:box.width*100/bounds.width,height:box.height*100/bounds.height,
  }:undefined
  return <div ref={host} className="automation-preview-anchor">
    <div ref={panel} className="automation-preview-image" style={{aspectRatio:aspect,width:width,maxWidth:`min(100cqw, ${aspect*100}cqh)`}}>
      <img src={frame.image} alt="Live automation target window" draggable={false}/>
      {region && mark && <div key={mark.sequence} className="automation-preview-marks" data-phase={mark.phase} data-click={mark.click} data-scroll={mark.label.startsWith('scroll')}>
        {frame.highlight && <i style={{left:region.left+'%',top:region.top+'%',width:region.width+'%',height:region.height+'%'}}/>}
        {frame.cursor && <b style={{left:(region.left+region.width/2)+'%',top:(region.top+region.height/2)+'%'}}/>}
      </div>}
      {['left','bottom','corner'].map(edge=><button key={edge} type="button" className={'preview-resize '+edge} aria-label="Resize automation preview"
        tabIndex={edge==='corner'?0:-1} onPointerDown={e=>start(e,edge)} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null;persist()}}
        onKeyDown={e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();resize((panel.current?.offsetWidth??width)+(['ArrowLeft','ArrowDown'].includes(e.key)?24:-24));persist()}}}/>)}
    </div>
  </div>
}
