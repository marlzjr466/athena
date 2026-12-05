import { Download, Share2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Pan = { x: number; y: number }

export function ImageLightbox({ source, name, onClose, onDownload, onShare }: {
  source: string; name: string; onClose(): void; onDownload?(): void; onShare?(): void
}) {
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; pan: Pan } | null>(null)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === '+' || event.key === '=') setZoom((current) => Math.min(4, current + .25))
      if (event.key === '-') setZoom((current) => Math.max(.5, current - .25))
      if (event.key === '0') { setZoom(1); setPan({ x: 0, y: 0 }) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return createPortal(<div className="chat-image-lightbox" role="dialog" aria-modal="true" aria-label={`${name} full-size viewer`} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <button type="button" className="chat-image-lightbox-close chat-action" aria-label="Close image viewer" onClick={onClose}><X size={19} /></button>
      <div className="chat-image-lightbox-viewport" onWheel={(event) => { event.preventDefault(); setZoom((current) => Math.max(.5, Math.min(4, current + (event.deltaY < 0 ? .15 : -.15)))) }} onPointerDown={(event) => { if (zoom <= 1) return; event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, pan } }} onPointerMove={(event) => { if (!drag.current) return; setPan({ x: drag.current.pan.x + event.clientX - drag.current.x, y: drag.current.pan.y + event.clientY - drag.current.y }) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <img src={source} alt={name} className="chat-image-lightbox-image" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }} draggable={false} />
      </div>
      <div className="chat-image-lightbox-toolbar"><button type="button" className="chat-action" onClick={() => setZoom((current) => Math.max(.5, current - .25))} aria-label="Zoom out"><ZoomOut size={16} /> Zoom out</button><button type="button" className="chat-action" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}>Fit</button><button type="button" className="chat-action" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}>Original</button><button type="button" className="chat-action" onClick={() => setZoom((current) => Math.min(4, current + .25))} aria-label="Zoom in"><ZoomIn size={16} /> Zoom in</button>{onDownload && <button type="button" className="chat-action" onClick={onDownload}><Download size={16} /> Download</button>}{onShare && <button type="button" className="chat-action" onClick={onShare}><Share2 size={16} /> Share</button>}</div>
    </div>, document.body)
}
