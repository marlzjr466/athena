import type { ChatMessage } from '../../../shared/chat'
import { ChatError, type StreamOptions } from './AIProvider'

export const ACP_FRAME_BYTES = 32 * 1024 * 1024

export function acpPromptBlocks(provider: string, message: ChatMessage, options: StreamOptions, caps: Record<string, unknown>, sessionId: string) {
  const blocks: Array<Record<string, unknown>> = [{ type: 'text', text: message.content }]
  let bytes = Buffer.byteLength(JSON.stringify({ jsonrpc: '2.0', id: Number.MAX_SAFE_INTEGER, method: 'session/prompt', params: { sessionId, prompt: blocks } }))
  const push = (block: Record<string, unknown>) => {
    bytes += 1 + Buffer.byteLength(JSON.stringify(block))
    if (bytes > ACP_FRAME_BYTES) throw new ChatError('The selected attachments and prompt exceed Athena’s 32 MiB ACP transport limit. Split this message before sending.')
    blocks.push(block)
  }
  for (const file of options.context?.attachments ?? []) {
    if (file.kind === 'image') {
      if (caps.image !== true) throw new ChatError(provider + ' did not advertise image input. No prompt was sent.')
      const image = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/=]+)$/.exec(file.data)
      if (!image) throw new ChatError(`${provider} cannot send the selected image attachment “${file.name}” in its current format.`)
      push({ type: 'text', text: file.name })
      push({ type: 'image', mimeType: image[1], data: image[2] })
    } else if (caps.embeddedContext === true) {
      // Inline ACP text resource. The URI identifies this attachment and cannot open a host file.
      push({ type: 'resource', resource: { uri: 'athena-attachment://local/' + encodeURIComponent(file.id) + '/' + encodeURIComponent(file.name), mimeType: 'text/plain', text: file.data } })
    } else push({ type: 'text', text: file.name + '\n' + file.data })
  }
  if (bytes > ACP_FRAME_BYTES) throw new ChatError('This prompt exceeds Athena’s 32 MiB ACP transport limit. Split this message before sending.')
  return blocks
}
