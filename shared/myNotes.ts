import { z } from 'zod'

export const meetingNoteBasisSchema = z.object({
  digest: z.string().max(64),
  entries: z.array(z.string().max(100)).max(10000),
}).strict()
export type MeetingNoteBasis = z.infer<typeof meetingNoteBasisSchema>
export const notePatchSchema = z.object({
  title: z.string().max(240).optional(),
  body: z.string().max(2_000_000).optional(),
  basis: meetingNoteBasisSchema.optional(),
  pinned: z.boolean().optional(),
}).strict()
export type NotePatch = z.infer<typeof notePatchSchema>

export interface MyNote {
  id: string
  title: string
  body: string
  createdAt: number
  updatedAt: number
  pinned: boolean
  basis?: MeetingNoteBasis
  temporary?: boolean
}

export interface LiveNotesPreference {
  enabled: boolean
  listening: boolean
}

export function noteTitle(note: Pick<MyNote, 'title'>) {
  return note.title.trim() || 'Untitled note'
}

export function noteAsMarkdown(note: MyNote) {
  const title = noteTitle(note).replace(/([\\`*_{}\[\]<>#!|~])/g, '\\$1')
  return '# ' + title + '\n\n' + note.body + (note.body.endsWith('\n') ? '' : '\n')
}
