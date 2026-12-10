import { useId, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, MessageCircle } from 'lucide-react'
import type { TimelineEvent } from '../../../shared/agent'
import { parseChoiceInteraction, type ChoiceInteraction } from '../../../shared/chatInteraction'

export { parseChoiceInteraction }

/** Compatibility shape retained for existing callers and focused parser tests. */
export interface ChoicePrompt { mode: 'single' | 'multiple'; options: string[] }
export function parseChoicePrompt(content: string): ChoicePrompt | null {
  const parsed = parseChoiceInteraction(content, { conversationId: 'compat', messageId: 'compat' })
  return parsed ? { mode: parsed.interaction.mode, options: parsed.interaction.options.filter(option => !parsed.interaction.freeTextOptions.includes(option) && !/^other(?:\s*[:—–-].*)?$/i.test(option)) } : null
}

export function ChatChoices({ interaction, disabled, onAnswer, activeTurn = false, delivery, settling = false }: {
  activeTurn?: boolean; interaction: ChoiceInteraction; disabled: boolean; onAnswer(answer: string): Promise<boolean>
  settling?: boolean
  delivery?: TimelineEvent['delivery']
}) {
  const name = useId()
  const lock = useRef(false)
  const [selection, setSelected] = useState<string[]>([])
  const [other, setOther] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState(false)
  const alreadyAnswered = interaction.status === 'answered'
  const waiting = activeTurn && !!delivery && ['sending', 'queued', 'unconfirmed'].includes(delivery)
  const options = [...interaction.options, ...(interaction.allowOther ? ['Other'] : [])]
  const selected = selection.filter(option => options.includes(option))
  const selectedNeedsText = selected.some(option => interaction.freeTextOptions.includes(option)) || (interaction.allowOther && selected.includes('Other'))
  const toggle = (value: string) => {
    setFailed(false)
    setSelected(current => interaction.mode === 'single' ? [value] : current.includes(value) ? current.filter(item => item !== value) : [...current, value])
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (disabled || settling || alreadyAnswered || waiting || lock.current || sending || sent || !selected.length || (selectedNeedsText && !other.trim())) return
    const choices = selected.map(choice => {
      if (interaction.freeTextOptions.includes(choice)) return `${choice}: ${other.trim()}`
      if (choice === 'Other' && interaction.allowOther) return `Other: ${other.trim()}`
      return choice
    })
    lock.current = true
    setSending(true)
    setFailed(false)
    try {
      const accepted = await onAnswer(interaction.mode === 'single' ? choices[0] : choices.join('\n\n'))
      if (accepted) setSent(true)
      else setFailed(true)
    } catch { setFailed(true) }
    finally { lock.current = false; setSending(false) }
  }
  const status = alreadyAnswered ? 'Answered'
    : delivery === 'queued' ? 'Queued for the next turn'
    : delivery === 'unconfirmed' ? 'Answer delivery unconfirmed'
    : delivery === 'sending' || sent || sending ? 'Awaiting acknowledgment'
    : !disabled ? 'Waiting for your answer' : undefined
  return <form className="chat-choices native-question" onSubmit={(event) => void submit(event)}>
    <fieldset disabled={disabled || settling || sending || sent || waiting || alreadyAnswered}>
      <legend>{interaction.question}</legend>
      {options.map((option, index) => <label key={`${index}-${option}`} className="chat-choice">
        <input type={interaction.mode === 'multiple' ? 'checkbox' : 'radio'} name={name} checked={selected.includes(option) || (alreadyAnswered && (interaction.answer === option || interaction.answer?.startsWith(`${option}:`) === true || interaction.answer?.split(/\n+/).some(line => line === option || line.startsWith(`${option}:`) || line === `- ${option}` || line.startsWith(`- ${option}:`)) === true))} onChange={() => toggle(option)} />
        <span>{option}</span>
      </label>)}
      {selectedNeedsText && <textarea aria-label="Explain your choice" placeholder="Add your answer…" value={other} onChange={event => { setOther(event.target.value); setFailed(false) }} maxLength={1000} rows={2} />}
      {alreadyAnswered && !activeTurn && interaction.answer && <p className="chat-message-note">Answer sent: {interaction.answer}</p>}
      <button type="submit" className="button primary question-submit" disabled={!selected.length || (selectedNeedsText && !other.trim())}>{alreadyAnswered ? 'Choice sent' : <>Submit answer <ArrowUp size={15} aria-hidden="true" /></>}</button>
      {failed && !waiting && <p role="alert" className="chat-error">Athena could not send that choice. Your selection is saved here; try again.</p>}
    </fieldset>
    {status && <div className="question-status" role="status"><MessageCircle size={14} aria-hidden="true" />{status}</div>}
  </form>
}
