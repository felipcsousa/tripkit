import { z } from "zod"

export const createLeadNoteSchema = z.object({
  submissionId: z.string().max(36).uuid(),
  body: z.string().min(1).max(2000),
})

export const updateLeadNoteSchema = z.object({
  noteId: z.string().max(36).uuid(),
  body: z.string().min(1).max(2000),
})

export const deleteLeadNoteSchema = z.object({
  noteId: z.string().max(36).uuid(),
})

export type CreateLeadNoteInput = z.infer<typeof createLeadNoteSchema>
export type UpdateLeadNoteInput = z.infer<typeof updateLeadNoteSchema>
export type DeleteLeadNoteInput = z.infer<typeof deleteLeadNoteSchema>
