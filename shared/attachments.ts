import { z } from 'zod'

export const MAX_ATTACHMENTS = 25
export const attachmentSchema = z.object({ id: z.string().uuid(), name: z.string().max(255), mime: z.string().max(100), size: z.number().int().nonnegative(), kind: z.enum(['image', 'video', 'pdf', 'text']), characters: z.number().int().nonnegative().default(0), origin: z.enum(['file', 'paste']).optional() })
export type Attachment = z.infer<typeof attachmentSchema>
