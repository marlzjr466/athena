import { useRef, useState } from 'react'
import type { ChatMessage } from '../../../shared/chat'
import { desktop } from '../../services/desktop'

export function useTurnInput(send: typeof desktop.chatSession) {
  const lock = useRef(false)
  const [sending, setSending] = useState(false)
  async function submit(id: string | undefined, message: ChatMessage | undefined, text: string) {
    if (lock.current || !id || message?.status !== 'streaming' || !text.trim()) return {ok:false}
    lock.current = true
    setSending(true)
    try {
      return await send({action:'turn-input',id,executionId:message.id,inputId:crypto.randomUUID(),text})
    } catch { return {ok:false,message:'Could not confirm delivery. Review the conversation before sending again.'} }
    finally { lock.current = false; setSending(false) }
  }
  return {sending, submit}
}
