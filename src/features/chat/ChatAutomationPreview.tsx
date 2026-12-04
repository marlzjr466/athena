import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, MonitorPlay, X } from 'lucide-react'
import type { ChatPreviewUpdate } from '../../../shared/chatAutomation'
import { desktop } from '../../services/desktop'
import '../../app/embeddedAutomationPreview.css'
import './chatAutomationPreview.css'

const preference = 'athena.chat.preview.width'
function preferredWidth() {
  try { const value = Number(localStorage.getItem(preference)); if (value >= 160 && value <= 840) return value } catch { /* Optional storage. */ }
  return 340
}

export function ChatAutomationPreview({conversationId}: {conversationId: string}) {
  const [update, setUpdate] = useState<ChatPreviewUpdate>()
  const [width, setWidth] = useState(preferredWidth)
  const [expanded, setExpanded] = useState(false)
  const grip = useRef<{x:number; width:number; scale:number} | undefined>(undefined)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => desktop.onChatPreview?.(conversationId, setUpdate), [conversationId])
  if (!update || update.state === 'closed') return null
  const {frame, taskId} = update
  if (!frame) return <button type="button" className="chat-preview-reopen" aria-label="Show automation preview" title="Show automation preview"
    onClick={() => desktop.setChatPreview(conversationId, taskId, 'show')}><MonitorPlay size={16}/></button>
  const aspect = frame.size[0] / frame.size[1]
  const mark = frame.mark, window = frame.bounds
  const rect = mark && window && window.width > 0 && window.height > 0 ? {
    left: (mark.bounds.x - window.x) / window.width * 100, top: (mark.bounds.y - window.y) / window.height * 100,
    width: mark.bounds.width / window.width * 100, height: mark.bounds.height / window.height * 100,
  } : undefined
  function resize(value: number) {
    const next = Math.round(Math.max(160, Math.min(840, value)))
    setExpanded(false)
    setWidth(next)
    return next
  }
  function save(value: number) { try { localStorage.setItem(preference, String(value)) } catch { /* Optional storage. */ } }
  const still = update.state === 'finished'
  return <div className="automation-preview-anchor chat-preview-anchor" style={{height:expanded?'54%':`min(${Math.round(width/aspect)+8}px, 38%)`}}>
    <div ref={panel} className="automation-preview-image" style={{aspectRatio:aspect, width:expanded?'100%':width, maxWidth:`min(100cqw, ${aspect * 100}cqh)`}}>
      <img src={frame.image} alt={still?'Last verified automation frame':'Live chat automation window'} draggable={false}/>
      {rect && mark && <div className="automation-preview-marks" key={mark.sequence} data-phase={mark.phase} data-click={mark.click} data-scroll={mark.label.startsWith('scroll')}>
        {frame.highlight && <i style={{left:rect.left+'%',top:rect.top+'%',width:rect.width+'%',height:rect.height+'%'}}/>}
        {frame.cursor && <b style={{left:(rect.left + rect.width/2)+'%',top:(rect.top + rect.height/2)+'%'}}/>}
      </div>}
      {still ? <span className="chat-preview-still">Last verified frame</span> : <div className="chat-preview-controls">
        <button type="button" aria-label={expanded?'Restore preview size':'Expand automation preview'} onClick={() => setExpanded(!expanded)}>{expanded?<Minimize2 size={14}/>:<Maximize2 size={14}/>}</button>
        <button type="button" aria-label="Minimize automation preview" onClick={() => desktop.setChatPreview(conversationId, taskId, 'hide')}>−</button>
        <button type="button" aria-label="Hide automation preview" onClick={() => desktop.setChatPreview(conversationId, taskId, 'hide')}><X size={14}/></button>
      </div>}
      <button type="button" className="preview-resize corner" aria-label="Resize chat preview"
        onPointerDown={event => {
          if (event.button !== 0 || !panel.current) return
          const box = panel.current.getBoundingClientRect()
          grip.current = {x:event.clientX, width:panel.current.offsetWidth, scale:box.width / panel.current.offsetWidth}
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => { const drag=grip.current; if (drag) resize(drag.width + (drag.x-event.clientX)/drag.scale) }}
        onLostPointerCapture={() => {grip.current=undefined; save(width)}}
        onKeyDown={event => {
          if (!['ArrowLeft','ArrowRight'].includes(event.key)) return
          event.preventDefault()
          save(resize(width + (event.key === 'ArrowLeft' ? 24 : -24)))
        }}/>
    </div>
  </div>
}
