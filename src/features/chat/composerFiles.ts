import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS } from '../../../shared/conversations'
import type { desktop } from '../../services/desktop'

export function clipboardFiles(data: DataTransfer): File[] {
  const files = Array.from(data.files ?? [])
  return files.length ? files : Array.from(data.items ?? []).flatMap(item => {
    const file = item.kind === 'file' ? item.getAsFile() : null
    return file ? [file] : []
  })
}

export async function importComposerFiles(
  context: typeof desktop.chatContext, sessionId: string, files: File[], existingCount: number,
) {
  if (files.length + existingCount > MAX_ATTACHMENTS) throw new Error(`Attach up to ${MAX_ATTACHMENTS} files per message.`)
  if (files.some(file => !file.size || file.size > MAX_ATTACHMENT_BYTES))
    throw new Error('Each attachment must be non-empty and no larger than 20 MB.')
  for (const file of files) {
    const result = await context({ action: 'import', sessionId, name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
    if (!result.ok) throw new Error(result.message ?? 'Could not attach the selected file.')
  }
}
