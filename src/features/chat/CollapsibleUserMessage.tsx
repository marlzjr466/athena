import { ChevronDown, ChevronUp } from 'lucide-react'
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export const USER_MESSAGE_COLLAPSED_HEIGHT = 260

function collapsedHeight(element: HTMLElement): number {
  const configured = Number.parseFloat(getComputedStyle(element).getPropertyValue('--user-message-collapsed-height'))
  return Number.isFinite(configured) && configured > 0 ? configured : USER_MESSAGE_COLLAPSED_HEIGHT
}

/**
 * Visually collapses long user-authored content without changing its DOM,
 * stored value, clipboard value, edit value, or adjacent attachment cards.
 */
export function CollapsibleUserMessage({ messageId, content, children }: { messageId: string; content: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const measured = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)
  const contentId = `user-message-content-${messageId.replace(/[^a-zA-Z0-9_-]/g, '-')}`

  const measure = useCallback(() => {
    if (!root.current || !measured.current) return
    const next = measured.current.scrollHeight > collapsedHeight(root.current) + 1
    setOverflowing(current => current === next ? current : next)
  }, [])

  // A virtualized row may reuse a mounted component. Never carry expansion
  // state from one stable message ID to another.
  useLayoutEffect(() => { setExpanded(false) }, [messageId])

  useLayoutEffect(() => {
    measure()
    const element = measured.current
    if (!element) return
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    resize?.observe(element)
    const mutation = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(measure)
    mutation?.observe(element, { childList: true, subtree: true, characterData: true })
    window.addEventListener('resize', measure)
    let live = true
    void document.fonts?.ready.then(() => { if (live) measure() })
    return () => {
      live = false
      resize?.disconnect()
      mutation?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [content, measure, messageId])

  return <div ref={root} className={`chat-user-message-collapse ${overflowing ? 'is-overflowing' : ''} ${expanded ? 'is-expanded' : 'is-collapsed'}`} data-message-id={messageId}>
    <div className="chat-user-message-viewport">
      <div ref={measured} id={contentId} className="chat-message-content chat-user-message-content">{children}</div>
      {overflowing && !expanded && <span className="chat-user-message-fade" aria-hidden="true" />}
    </div>
    {overflowing && <button type="button" className="chat-user-message-toggle" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(current => !current)}>
      {expanded ? <><span>Show less</span><ChevronUp size={14} aria-hidden="true" /></> : <><span>Show more</span><ChevronDown size={14} aria-hidden="true" /></>}
    </button>}
  </div>
}
