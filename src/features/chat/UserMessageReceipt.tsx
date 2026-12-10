import type { Attachment } from '../../../shared/conversations'
import { AttachmentCards } from './AttachmentCards'
import type { desktop } from '../../services/desktop'
import { CollapsibleUserMessage } from './CollapsibleUserMessage'
import { CopyText, MessageMarkdown } from './MessageMarkdown'

/** A user message recorded inside an assistant turn. */
export function UserMessageReceipt({ id, text, note, attachments, sessionId, context, restore }: {
  id: string; text: string; note?: string; attachments?: Attachment[]; sessionId?: string
  context?: typeof desktop.chatContext; restore?(): Promise<void>
}) {
  if (!text && !attachments?.length) return null
  return <div className="chat-message-row user">
    {!!attachments?.length && sessionId && <div className="chat-message-attachments">
      <AttachmentCards sessionId={sessionId} attachments={attachments} context={context} />
    </div>}
    <article className="chat-message user" aria-label="Your message">
      {note && <p className="chat-message-note">{note}</p>}
      <CollapsibleUserMessage messageId={id} content={text}>
        <MessageMarkdown content={text} stripSources={false} />
      </CollapsibleUserMessage>
    </article>
    {restore && <button type="button" className="chat-action" onClick={() => void restore()}>Restore follow-up</button>}
    <div className="chat-user-actions" aria-label="Message actions"><CopyText text={text} compact /></div>
  </div>
}
