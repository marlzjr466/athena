import { useId, useRef, useState } from 'react'
import { ArrowUp, MessageCircle } from 'lucide-react'
import type { QuestionRecord } from '../../../shared/codex'
import { desktop } from '../../services/desktop'
import { UserMessageReceipt } from './UserMessageReceipt'

export function CodexQuestions({ record, sessionId, eventId, active, submit = desktop.chatSession }: {
  record: QuestionRecord; sessionId: string; eventId: string; active: boolean; submit?: typeof desktop.chatSession
}) {
  const { request, status } = record
  const prefix = useId()
  const [selected, setSelected] = useState<Record<string,string[]>>({})
  const [custom, setCustom] = useState<Record<string,string>>({})
  const [other, setOther] = useState<Record<string,boolean>>({})
  const [error, setError] = useState('')
  const locked = useRef(false)
  const [sending, setSending] = useState(false)
  const editable = active && status === 'pending'
  const answers = Object.fromEntries(request.questions.map(q => [q.id, {answers:
    !q.options?.length || other[q.id] ? [custom[q.id]?.trim() ?? ''] : selected[q.id] ?? []}]))
  async function send(skip = false) {
    if (!editable || locked.current) return
    locked.current = true
    setSending(true); setError('')
    try {
      const result = await submit({action:'codex-answer',id:sessionId,eventId,requestId:request.requestId,answers:skip ? {} : answers})
      if (result.ok) return
      setError(result.message ?? 'Could not deliver your answer.')
    } catch { setError('Could not deliver your answer.') }
    locked.current = false
    setSending(false)
  }
  return <><form className="chat-choices native-question" aria-label={(request.provider ?? 'Codex') + ' questions'} onSubmit={event => {event.preventDefault(); void send()}}>
    {request.questions.map(q => <fieldset key={q.id} disabled={!editable || sending}><legend>{q.question}</legend>
      {editable ? <>
        {q.options?.map(option => {
          const value = option.value ?? option.label
          return <label key={value} className="chat-choice" title={option.description}>
            <input type={q.allowMultiple ? 'checkbox' : 'radio'} name={prefix + q.id} checked={!other[q.id] && (selected[q.id]?.includes(value) ?? false)}
              onChange={event => {
                const checked = event.target.checked
                setOther(prev => ({...prev,[q.id]:false}))
                setSelected(prev => ({...prev,[q.id]:q.allowMultiple ? checked ? [...(prev[q.id] ?? []),value] : (prev[q.id] ?? []).filter(v => v !== value) : [value]}))
              }}/><span>{option.label}</span>
          </label>
        })}
        {!!q.options?.length && q.isOther && <label className="chat-choice"><input type="radio" name={prefix + q.id} checked={!!other[q.id]} onChange={() => setOther(prev => ({...prev,[q.id]:true}))}/>Other</label>}
        {(!q.options?.length || other[q.id]) && <input className="settings-input" aria-label={'Answer: ' + q.question} type={q.isSecret ? 'password':'text'} autoComplete="off" maxLength={12000} value={custom[q.id] ?? ''} onChange={e => setCustom({...custom,[q.id]:e.target.value})}/>}
      </> : null}
    </fieldset>)}
    {error && <p role="alert">{error}</p>}
    {editable && <><button type="submit" className="button primary question-submit" disabled={sending || Object.values(answers).some(a => !a.answers.some(v => v.trim()))}>Submit answer <ArrowUp size={15}/></button>
      {request.provider === 'Cursor' && <button type="button" className="chat-action" disabled={sending} onClick={() => void send(true)}>Skip</button>}</>}
    <div className="question-status" role="status"><MessageCircle size={14}/>{status === 'pending' ? 'Waiting for your answer' : status === 'submitted' ? 'Awaiting acknowledgment' : status === 'answered' ? 'Answered' : status === 'skipped' ? 'Skipped' : 'Question closed'}</div>
  </form>
    {status === 'answered' && request.questions.map(q => {
      const text = record.answers?.[q.id]?.answers.map(value =>
        q.isSecret ? '••••' : q.options?.find(option => (option.value ?? option.label) === value)?.label ?? value).join('\n\n')
      return text && <UserMessageReceipt key={q.id} id={eventId + '-' + q.id} text={text}
        note={request.questions.length > 1 ? q.question : undefined} />
    })}
  </>
}
