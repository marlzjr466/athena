import { Camera, Copy, Download, ExternalLink, FileArchive, FileText, Maximize2, Share2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ImageLightbox } from './ImageLightbox'
import { MediaRevision } from './MediaJobControls'
import type { MediaJob } from '../../../shared/mediaGeneration'
import type { GeneratedArtifact } from '../../../shared/chat'
import { desktop } from '../../services/desktop'

/**
 * Renders generated media as first-class conversation content. Image bytes are
 * never placed in the chat record: the main process mints a short-lived,
 * ownership-checked athena://artifact capability for the renderer.
 */
export function ArtifactCards({ sessionId, artifacts, job, containerId, context=desktop.chatContext }: { sessionId: string; artifacts: GeneratedArtifact[]; job?: MediaJob; containerId?: string; context?:typeof desktop.chatContext }) {
  const [sources, setSources] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [lightbox, setLightbox] = useState<GeneratedArtifact | null>(null)
  const [videoSizes, setVideoSizes] = useState<Record<string, { width: number; height: number }>>({})
  const requested = useRef(new Set<string>())
  const fallbackTried = useRef(new Set<string>())
  const mounted = useRef(true)
  const sessionRef = useRef(sessionId)
  sessionRef.current = sessionId

  useEffect(() => {
    // React Strict Mode replays setup/cleanup once in development. Resetting
    // the guard on setup keeps hydration valid there while still preventing
    // state writes after the component is genuinely unmounted.
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const images = artifacts.flatMap(a=>a.thumbnail?[a.thumbnail,a]:[a]).filter((artifact) => /^(image|video)\//.test(artifact.mimeType))
    for (const artifact of images) {
      const key = `${sessionId}:${artifact.id}`
      if (requested.current.has(key)) continue
      requested.current.add(key)
      setLoading((current) => ({ ...current, [artifact.id]: true }))
      void context({ action: 'artifact-url', sessionId, id: artifact.id }).then(async (result) => {
        if (!mounted.current || sessionRef.current !== sessionId) return
        if (result.ok && result.assetUrl) {
          setSources((current) => ({ ...current, [artifact.id]: result.assetUrl! }))
          setLoading((current) => ({ ...current, [artifact.id]: false }))
          return
        }
        // Browser previews and older packaged data remain compatible while the
        // secure asset capability is unavailable.
        const fallback = await context({ action: 'preview-artifact', sessionId, id: artifact.id })
        if (!mounted.current || sessionRef.current !== sessionId) return
        if (fallback.ok && fallback.preview) {
          setSources((current) => ({ ...current, [artifact.id]: fallback.preview! }))
          setErrors((current) => ({ ...current, [artifact.id]: '' }))
        } else setErrors((current) => ({ ...current, [artifact.id]: fallback.message ?? result.message ?? 'Image preview is unavailable.' }))
        setLoading((current) => ({ ...current, [artifact.id]: false }))
      }).catch(() => {
        if (!mounted.current || sessionRef.current !== sessionId) return
        setLoading((current) => ({ ...current, [artifact.id]: false }))
        setErrors((current) => ({ ...current, [artifact.id]: 'Image preview is unavailable.' }))
      })
    }
  }, [artifacts, sessionId])

  const download = async (artifact: GeneratedArtifact) => {
    setNotice('')
    try {
      const result = await context({ action: 'download-artifact', sessionId, id: artifact.id })
      if (!result.ok) setNotice(result.message ?? 'Could not save the generated file.')
      else if (result.saved) setNotice('File saved.')
    } catch { setNotice('Could not save the generated file.') }
  }
  const open = async (artifact: GeneratedArtifact) => {
    setNotice('')
    try {
      const result = await context({ action: 'open-artifact', sessionId, id: artifact.id })
      if (!result.ok) setNotice(result.message ?? 'Could not open the generated file.')
    } catch { setNotice('Could not open the generated file.') }
  }
  const previewForShare = async (artifact: GeneratedArtifact): Promise<string | undefined> => {
    const existing = sources[artifact.id]
    if (existing?.startsWith('data:')) return existing
    const result = await context({ action: 'preview-artifact', sessionId, id: artifact.id })
    if (result.ok && result.preview) {
      setSources((current) => ({ ...current, [artifact.id]: result.preview! }))
      return result.preview
    }
    throw new Error(result.message ?? 'Image bytes are unavailable for sharing.')
  }
  const recoverImagePreview = async (artifact: GeneratedArtifact) => {
    const key = `${sessionId}:${artifact.id}`
    if (fallbackTried.current.has(key)) {
      setSources((current) => { const next = { ...current }; delete next[artifact.id]; return next })
      setErrors((current) => ({ ...current, [artifact.id]: 'The generated image could not be loaded.' }))
      return
    }
    fallbackTried.current.add(key)
    try {
      const result = await context({ action: 'preview-artifact', sessionId, id: artifact.id })
      if (result.ok && result.preview) setSources((current) => ({ ...current, [artifact.id]: result.preview! }))
      else {
        setSources((current) => { const next = { ...current }; delete next[artifact.id]; return next })
        setErrors((current) => ({ ...current, [artifact.id]: result.message ?? 'The generated image could not be loaded.' }))
      }
    } catch {
      setSources((current) => { const next = { ...current }; delete next[artifact.id]; return next })
      setErrors((current) => ({ ...current, [artifact.id]: 'The generated image could not be loaded.' }))
    }
  }
  const copyImage = async (artifact:GeneratedArtifact) => {
    try {
      const source=sources[artifact.id]
      if (!source) throw new Error()
      const image=new Image()
      image.crossOrigin='anonymous'
      image.src=source
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.naturalWidth
      canvas.height=image.naturalHeight
      const drawing=canvas.getContext('2d')
      if (!drawing) throw new Error()
      drawing.drawImage(image,0,0)
      const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error()),'image/png'))
      await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
      setNotice('Image copied to the clipboard.')
    } catch {setNotice('Could not copy this image. Check clipboard access or use Download.')}
  }
  const share = async (artifact: GeneratedArtifact) => {
    setNotice('')
    try {
      const source = await previewForShare(artifact)
      if (!source) throw new Error('Image bytes are unavailable for sharing.')
      const blob = await (await fetch(source)).blob()
      const file = new File([blob], artifact.name, { type: artifact.mimeType })
      const shareApi = navigator as Navigator & { share?: (data: { title?: string; text?: string; files?: File[] }) => Promise<void>; canShare?: (data: { files?: File[] }) => boolean }
      if (shareApi.share && (!shareApi.canShare || shareApi.canShare({ files: [file] }))) {
        await shareApi.share({ title: artifact.name, files: [file] })
        return
      }
      const ClipboardItemCtor = (window as Window & { ClipboardItem?: new (items: Record<string, Blob>) => ClipboardItem }).ClipboardItem
      if (navigator.clipboard?.write && ClipboardItemCtor) {
        await navigator.clipboard.write([new ClipboardItemCtor({ [blob.type]: blob })])
        setNotice('Image copied to the clipboard.')
      } else setNotice('System sharing is unavailable. Use Download to export the image.')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not share the generated image.') }
  }
  const showLightbox = (artifact: GeneratedArtifact) => {
    if (!sources[artifact.id]) return
    setLightbox(artifact)
  }
  const sentMetadata=useRef(new Set<string>())
  async function inspectVideo(player:HTMLVideoElement,artifact:GeneratedArtifact) {
    if (!player.videoWidth || sentMetadata.current.has(artifact.id) || artifact.thumbnail && artifact.duration) return
    sentMetadata.current.add(artifact.id)
    const scale=Math.min(1,320/Math.max(player.videoWidth,player.videoHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(player.videoWidth*scale))
    canvas.height=Math.max(1,Math.round(player.videoHeight*scale))
    let jpeg:Uint8Array<ArrayBuffer>|undefined
    try{
      canvas.getContext('2d')?.drawImage(player,0,0,canvas.width,canvas.height)
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.75))
      if(blob&&blob.size<=256*1024)jpeg=new Uint8Array(await blob.arrayBuffer())
    }catch{/* The video remains playable if the platform cannot snapshot its first frame. */}
    try{await desktop.mediaGeneration({action:'video-metadata',id:artifact.id,sessionId,width:player.videoWidth,height:player.videoHeight,duration:Number.isFinite(player.duration)&&player.duration>0?player.duration:undefined,jpeg})}
    catch{sentMetadata.current.delete(artifact.id)}
  }
  async function extractFrame(button:HTMLButtonElement,artifact:GeneratedArtifact) {
    const player=button.closest('figure')?.querySelector('video')
    if(!player?.videoWidth||player.readyState<2){setNotice('Play or seek to a frame first.');return}
    try{
      const canvas=document.createElement('canvas'),scale=Math.min(1,1920/Math.max(player.videoWidth,player.videoHeight))
      canvas.width=Math.max(1,Math.round(player.videoWidth*scale));canvas.height=Math.max(1,Math.round(player.videoHeight*scale))
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error()
      ctx.drawImage(player,0,0,canvas.width,canvas.height)
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error()),'image/png'))
      const r=await desktop.mediaGeneration({action:'frame',sessionId,parentId:artifact.id,bytes:new Uint8Array(await blob.arrayBuffer())})
      if(!('ok'in r)||!r.ok)throw new Error()
      setNotice('Frame saved to this conversation.')
    }catch{setNotice('Could not save the selected video frame.')}
  }
  const source = lightbox ? sources[lightbox.id] : undefined

  return <div id={containerId} className="chat-artifacts" aria-label="Generated files">
    {artifacts.map((artifact) => {
      const image = artifact.mimeType.startsWith('image/')
      const imageSource = sources[artifact.id]
      const Icon = artifact.mimeType.includes('zip') ? FileArchive : FileText
      if (artifact.mimeType.startsWith('video/')) {
        // Use the video dimensions even while Chromium is displaying its smaller poster.
        const { width, height } = videoSizes[artifact.id] ?? artifact
        const sizing = width && height ? {
          '--video-width': `${width}px`,
          '--video-ratio': width / height,
        } as CSSProperties : undefined
        return <figure className="chat-generated-image" key={artifact.id}>
          {imageSource?<div className="chat-generated-image-frame chat-generated-video-frame">
            <video className="media-video" style={sizing} aria-label={artifact.name} crossOrigin="anonymous" controls playsInline preload={artifact.thumbnail?'metadata':'auto'} poster={artifact.thumbnail?sources[artifact.thumbnail.id]:undefined} src={imageSource}
              onLoadedMetadata={({ currentTarget: { videoWidth, videoHeight } }) => {
                if (videoWidth && videoHeight) setVideoSizes(current => ({ ...current, [artifact.id]: { width: videoWidth, height: videoHeight } }))
              }}
              onLoadedData={e=>void inspectVideo(e.currentTarget,artifact)}/>
            <button type="button" className="chat-generated-image-expand" aria-label={`Open ${artifact.name} full size`} title="Open full size" onClick={({ currentTarget }) => {
              const video = currentTarget.parentElement?.querySelector('video')
              void video?.requestFullscreen().catch(() => setNotice('Could not open the full-size video.'))
            }}><Maximize2 size={15} /></button>
          </div>:<p role="status">{errors[artifact.id]??'Loading video…'}</p>}
          <figcaption className="chat-generated-image-actions">
            <MediaRevision sessionId={sessionId} parentId={artifact.id} video job={job} />
            <button type="button" className="chat-action chat-icon-action" aria-label={`Download ${artifact.name}`} title="Download video" onClick={() => void download(artifact)}><Download size={16} aria-hidden="true" /></button>
            <button type="button" className="chat-action chat-icon-action" aria-label="Save frame" title="Save frame" onClick={event => void extractFrame(event.currentTarget, artifact)}><Camera size={16} aria-hidden="true" /></button>
          </figcaption>
        </figure>
      }
      if (image) return <figure className="chat-generated-image" key={artifact.id}>
        <div className="chat-generated-image-frame">
          {loading[artifact.id] && <div className="chat-generated-image-status" role="status">Processing image…</div>}
          {!loading[artifact.id] && imageSource && <button type="button" className="chat-generated-image-trigger" onClick={() => showLightbox(artifact)} aria-label={`Open ${artifact.name} full size`}><img className="chat-generated-image-preview" src={imageSource} alt={artifact.name} onError={() => void recoverImagePreview(artifact)} /></button>}
          {!loading[artifact.id] && !imageSource && <div className="chat-generated-image-status error" role="alert">{errors[artifact.id] ?? 'Image preview is unavailable.'}</div>}
          {imageSource && <button type="button" className="chat-generated-image-expand" onClick={() => showLightbox(artifact)} aria-label={`Open ${artifact.name} full size`} title="Open full size"><Maximize2 size={15} /></button>}
        </div>
        <figcaption className="chat-generated-image-actions">
          {artifact.mimeType !== 'image/svg+xml' && <MediaRevision sessionId={sessionId} parentId={artifact.id} video={false} job={job}/>}
          <button type="button" className="chat-action chat-icon-action" aria-label={`Download ${artifact.name}`} title="Download" onClick={() => void download(artifact)}><Download size={16} /></button>
          {imageSource && artifact.mimeType!=='image/svg+xml' && <button type="button" className="chat-action chat-icon-action" aria-label={`Copy ${artifact.name}`} title="Copy image" onClick={()=>void copyImage(artifact)}><Copy size={16}/></button>}
          <button type="button" className="chat-action chat-icon-action" aria-label={`Share ${artifact.name}`} title="Share or copy" onClick={() => void share(artifact)}><Share2 size={16} /></button>
          <button type="button" className="chat-action chat-icon-action" aria-label={`Open ${artifact.name}`} title="Open in default app" onClick={() => void open(artifact)}><ExternalLink size={16} /></button>
        </figcaption>
      </figure>
      return <article className="chat-artifact" key={artifact.id} aria-label={artifact.name}>
        <Icon size={20} aria-hidden="true" />
        <div className="chat-artifact-actions"><button type="button" className="chat-action chat-icon-action" aria-label={`Open ${artifact.name}`} title="Open" onClick={() => void open(artifact)}><ExternalLink size={16} /></button><button type="button" className="chat-action chat-icon-action" aria-label={`Save ${artifact.name}`} title="Save As" onClick={() => void download(artifact)}><Download size={17} /></button></div>
      </article>
    })}
    {notice && <p className="chat-message-note" role="status">{notice}</p>}
    {lightbox && source && <ImageLightbox source={source} name={lightbox.name} onClose={() => setLightbox(null)}
      onDownload={() => void download(lightbox)} onShare={() => void share(lightbox)} />}
  </div>
}
