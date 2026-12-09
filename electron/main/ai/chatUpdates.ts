import type { ChatSnapshot } from '../../../shared/chat'
import { applyChatUpdate, diffChat, type ChatUpdate } from '../../../shared/chatUpdates'

export function publishChatUpdates(send: (update: ChatUpdate) => void) {
  let previous: ChatSnapshot | undefined
  return (snapshot: ChatSnapshot, streamingMessageId?: string) => {
    const update = structuredClone(diffChat(previous, snapshot, streamingMessageId))
    send(update)
    previous = applyChatUpdate(previous, update)
  }
}
