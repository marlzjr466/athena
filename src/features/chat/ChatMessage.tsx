import { Pencil, RotateCcw, SquarePen, Volume2, VolumeX } from 'lucide-react'
import { useState } from 'react'
import { stripTrailingSourcesSection, type ChatMessage as Message } from '../../../shared/chat'
import { CopyText, MessageMarkdown } from './MessageMarkdown'
import { AttachmentCards } from './AttachmentCards'
import { MediaJobControls } from './MediaJobControls'
import { ArtifactCards } from './ArtifactCards'
import { AgentActivity, AgentDuration, AgentLiveStatus, AgentTimeline } from './AgentActivity'
import { ChatTooltip } from './ChatTooltip'
import { commandAtStart } from '../../../shared/slashCommands'
import { ChatChoices, parseChoiceInteraction } from './ChatChoices'
import { clipboardHtmlToMarkdown } from './richPaste'
import { CollapsibleUserMessage } from './CollapsibleUserMessage'

export function ChatMessage({ message, canRetry, retryDisabled, onRetry, onEdit, onAnswerChoice, restoreInput, choiceDisabled = false, onSpeak, onStopSpeaking, sessionId, workspaceRoot, mediaMessages, speaking = false }: {
  message: Message
  canRetry: boolean
  retryDisabled: boolean
  onRetry(): void
  onEdit?(text: string): Promise<boolean>
  restoreInput?(inputId: string): Promise<void>
  onAnswerChoice?(text: string): Promise<boolean>
  choiceDisabled?: boolean
  onSpeak?(): void
  onStopSpeaking?(): void
  sessionId?: string
  mediaMessages?: Message[]
  workspaceRoot?: string
  speaking?: boolean
}) {
  const assistant = message.role === 'assistant'
  const [editing, setEditing] = useState(false), [text, setText] = useState(message.content)
  const visibleContent = assistant ? stripTrailingSourcesSection(message.content) : message.content
  const notice = message.execution?.budgetNotice
  // Earlier versions appended a checkpoint recovery instruction even when the browser
  // paused before its limit and there was no checkpoint available to continue.
  const error = notice && message.execution?.browserBlocked && !message.execution.browserCheckpoint &&
    message.error?.startsWith(notice + ' Automatic continuation is unavailable.') ? notice : message.error
  const timestamp = <time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</time>
  const parsedCommand = commandAtStart(message.content)
  const commandOffset = message.content.length - message.content.trimStart().length
  const recognizedCommand = !assistant && !!message.command && parsedCommand?.name === message.command.name
  const parsedChoices = assistant && !message.execution && message.status === 'complete'
    ? parseChoiceInteraction(visibleContent, { conversationId: sessionId ?? 'conversation', messageId: message.id })
    : null
  const storedInteraction = message.interaction?.messageId === message.id && (!sessionId || message.interaction.conversationId === sessionId) ? message.interaction : undefined
  const hasTimeline = assistant && !!message.execution
  const choiceInteraction = assistant && !hasTimeline && message.status === 'complete' && (storedInteraction ?? ((onAnswerChoice || sessionId) ? parsedChoices?.interaction : undefined))
  const choiceBody = choiceInteraction ? parsedChoices?.bodyContent ?? visibleContent : visibleContent
  const choiceCard = choiceInteraction && <><ChatChoices key={choiceInteraction.id} interaction={choiceInteraction} disabled={choiceDisabled || !onAnswerChoice} onAnswer={onAnswerChoice ?? (async () => false)} />
    {parsedChoices?.followingContent && <div className="chat-message-content"><MessageMarkdown content={parsedChoices.followingContent} /></div>}</>
  const visibleArtifacts = message.artifacts?.filter(artifact => !artifact.activityImageHash) ?? []
  return <div id={`chat-message-${message.id}`} className={`chat-message-row ${message.role} ${speaking ? 'is-speaking' : ''}`}>{!assistant && !!message.attachments?.length && sessionId && <div className="chat-message-attachments"><AttachmentCards sessionId={sessionId} attachments={message.attachments} /></div>}<article className={`chat-message ${message.role}`} aria-label={assistant ? 'Athena message' : 'Your message'}>
    {editing ? <form className="chat-edit" onSubmit={(event) => { event.preventDefault(); void onEdit?.(text).then((ok) => { if (ok) setEditing(false) }) }}><textarea autoFocus aria-label="Edit message" value={text} maxLength={12_000} onChange={(event) => setText(event.target.value)} onPaste={(event) => {
      const html = event.clipboardData.getData('text/html')
      const formatted = clipboardHtmlToMarkdown(html)
      if (!formatted) return
      event.preventDefault()
      const target = event.currentTarget
      const replacement = `${text.slice(0, target.selectionStart)}${formatted}${text.slice(target.selectionEnd)}`
      if (replacement.length > 12_000) return
      const caret = target.selectionStart + formatted.length
      setText(replacement)
      requestAnimationFrame(() => target.setSelectionRange(caret, caret))
    }} /><p className="chat-message-note">Resending replaces all later messages in this conversation.</p><button type="button" className="chat-action" onClick={() => setEditing(false)}>Cancel</button><button className="chat-action" disabled={retryDisabled || !text.trim()}>Save & resend</button></form> : assistant && message.execution ? <AgentTimeline execution={message.execution} message={message} executionId={message.id} sessionId={sessionId} workspaceRoot={workspaceRoot} fallbackText={visibleContent} canAnswerChoice={!!onAnswerChoice && !choiceDisabled} restoreInput={restoreInput} mediaMessages={mediaMessages} /> : assistant ? <div className="chat-message-content"><MessageMarkdown content={choiceInteraction ? choiceBody : visibleContent} /></div> : <CollapsibleUserMessage messageId={message.id} content={message.content}>{recognizedCommand ? <p className="chat-user-text">{message.content.slice(0, commandOffset)}<span className="chat-sent-command" title={message.command!.source}><SquarePen size={16} strokeWidth={1.8} aria-hidden="true" />{message.command!.name}</span>{message.content.slice(commandOffset + message.command!.name.length)}</p> : <MessageMarkdown content={message.content} stripSources={false} />}</CollapsibleUserMessage>}
    {!hasTimeline && choiceCard}
    {assistant && !!message.attachments?.length && sessionId && <AttachmentCards sessionId={sessionId} attachments={message.attachments} />}
    {!hasTimeline && message.mediaJob && sessionId && <MediaJobControls message={message} sessionId={sessionId} />}
    {!hasTimeline && visibleArtifacts.length > 0 && sessionId && <ArtifactCards sessionId={sessionId} artifacts={visibleArtifacts} job={message.mediaJob} />}
    {assistant && message.execution && <AgentActivity execution={message.execution} executionId={message.id} error={error} />}
    {assistant && error && <p className="chat-error" role="alert">{error}</p>}
    {assistant && !message.execution && <AgentLiveStatus message={message} />}
    {assistant && message.execution && <AgentDuration execution={message.execution} />}
    {assistant && message.execution && message.status === 'complete' && <span className="sr-only">Completed</span>}
    {assistant && message.execution && message.status === 'error' && <span className="sr-only">Failed</span>}
    {message.status === 'stopped' && <p className="chat-message-note">Interrupted · partial response</p>}
    {assistant && message.status !== 'streaming' && <footer>
      {visibleContent && <CopyText text={visibleContent} compact />}
      {message.content && message.status === 'complete' && onSpeak && <ChatTooltip label={speaking ? 'Stop speaking' : 'Speak response'}><button type="button" className="chat-action chat-icon-action" aria-label={speaking ? 'Stop speaking' : 'Speak response'} onClick={speaking ? onStopSpeaking : onSpeak}>{speaking ? <VolumeX size={16} strokeWidth={1.8} /> : <Volume2 size={16} strokeWidth={1.8} />}</button></ChatTooltip>}
      {canRetry && !message.mediaJob && (message.execution?.taskCheckpoint?.resumable ? <button className="chat-action" disabled={retryDisabled} onClick={onRetry}><RotateCcw size={16} strokeWidth={1.8} /> Resume Task</button> : <ChatTooltip label={message.status !== 'complete' && message.execution?.activities.length ? 'Continue unfinished task' : 'Regenerate response'}><button className="chat-action chat-icon-action" aria-label={message.status !== 'complete' && message.execution?.activities.length ? 'Continue unfinished task' : 'Retry response'} disabled={retryDisabled} onClick={onRetry}><RotateCcw size={16} strokeWidth={1.8} /></button></ChatTooltip>)}
      <span className="chat-message-timestamp">{timestamp}</span>
    </footer>}
  </article>{!assistant && <div className="chat-user-actions" aria-label="Message actions">{!editing && <>{message.content && <CopyText text={message.content} compact />}{onEdit && <ChatTooltip label="Edit and resend"><button type="button" className="chat-action chat-icon-action" aria-label="Edit message" disabled={retryDisabled} onClick={() => { setText(message.content); setEditing(true) }}><Pencil size={16} strokeWidth={1.8} /></button></ChatTooltip>}</>}</div>}</div>
}
