import { describe, it, expect } from "vitest"
import {
  createLeadNoteSchema,
  updateLeadNoteSchema,
  deleteLeadNoteSchema,
} from "../lead-note"

const validSubmissionId = "00000000-0000-4000-8000-000000000001"
const validNoteId = "00000000-0000-4000-8000-000000000002"

describe("createLeadNoteSchema", () => {
  it("accepts a valid note", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: validSubmissionId,
      body: "Cliente perguntou sobre café da manhã.",
    })
    expect(result.success).toBe(true)
  })
  it("rejects empty body", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: validSubmissionId,
      body: "",
    })
    expect(result.success).toBe(false)
  })
  it("rejects body > 2000 chars", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: validSubmissionId,
      body: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("2000")
    }
  })
  it("rejects invalid submissionId", () => {
    const result = createLeadNoteSchema.safeParse({ submissionId: "not-a-uuid", body: "ok" })
    expect(result.success).toBe(false)
  })
})

describe("updateLeadNoteSchema", () => {
  it("accepts a valid note update", () => {
    const result = updateLeadNoteSchema.safeParse({
      noteId: validNoteId,
      body: "Anotação atualizada.",
    })
    expect(result.success).toBe(true)
  })
  it("rejects empty body", () => {
    const result = updateLeadNoteSchema.safeParse({
      noteId: validNoteId,
      body: "",
    })
    expect(result.success).toBe(false)
  })
  it("rejects body > 2000 chars", () => {
    const result = updateLeadNoteSchema.safeParse({
      noteId: validNoteId,
      body: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("2000")
    }
  })
  it("rejects non-uuid noteId", () => {
    const result = updateLeadNoteSchema.safeParse({
      noteId: "not-a-uuid",
      body: "ok",
    })
    expect(result.success).toBe(false)
  })
})

describe("deleteLeadNoteSchema", () => {
  it("accepts a valid noteId", () => {
    const result = deleteLeadNoteSchema.safeParse({ noteId: validNoteId })
    expect(result.success).toBe(true)
  })
  it("rejects non-uuid noteId", () => {
    const result = deleteLeadNoteSchema.safeParse({ noteId: "not-a-uuid" })
    expect(result.success).toBe(false)
  })
  it("rejects missing noteId", () => {
    const result = deleteLeadNoteSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})
