import { useEffect, useState } from 'react'
import type { AgentActivity } from '../../../shared/agent'
import { desktop } from '../../services/desktop'
import { ImageLightbox } from './ImageLightbox'

export function ActivityImagePreview({ activity, sessionId, messageId, context = desktop.chatContext }: {
  activity: AgentActivity; sessionId?: string; messageId?: string; context?: typeof desktop.chatContext
}) {
  const { id, status, hasImagePreview } = activity
  const [urls, setUrls] = useState<string[]>()
  const [failed, setFailed] = useState<string[]>([])
  const [selected, setSelected] = useState<string>()
  useEffect(() => {
    if (!sessionId || !messageId || status !== 'complete') return
    let current = true
    void context({ action: 'activity-image-urls', sessionId, messageId, activityId: id }).then(result => {
      if (current) setUrls(result.ok ? result.imageUrls ?? [] : [])
    }).catch(() => { if (current) setUrls([]) })
    return () => { current = false }
  }, [context, sessionId, messageId, id, status, hasImagePreview])
  if (!sessionId || !messageId || status === 'error' || status === 'cancelled') return <p className="agent-image-unavailable">Image unavailable</p>
  if (status === 'running' || !urls) return <p className="agent-image-unavailable" role="status">Loading image…</p>
  const available = urls.filter(url => !failed.includes(url))
  if (!available.length) return <p className="agent-image-unavailable">Image unavailable</p>
  return <div className="agent-image-previews">
    {available.map(url => <button key={url} type="button" className="agent-image-thumbnail" aria-label="Open image full size" onClick={() => setSelected(url)}>
      <img src={url} alt="" onError={() => setFailed(previous => [...previous, url])} />
    </button>)}
    {selected && <ImageLightbox source={selected} name="Image" onClose={() => setSelected(undefined)} />}
  </div>
}
