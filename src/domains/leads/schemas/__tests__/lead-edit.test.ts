import { describe, it, expect } from "vitest"
import {
  updateLeadContactSchema,
  updateCustomFieldValuesSchema,
} from "../lead-edit"

const validSubmissionId = "00000000-0000-4000-8000-000000000001"

describe("updateLeadContactSchema", () => {
  it("accepts valid contact", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: validSubmissionId,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result.success).toBe(true)
  })
  it("rejects phone with invalid chars", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: validSubmissionId,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11#98888#1234",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/caracteres inv/i)
    }
  })
  it("rejects phone with zero digits (e.g. '()()()()()') even though it passes the char regex and .min(8)", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: validSubmissionId,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "()()()()()",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => /pelo menos 8 d/i.test(i.message))).toBe(true)
    }
  })
  it("rejects fullName < 2 chars", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: validSubmissionId,
      fullName: "M",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result.success).toBe(false)
  })
})

describe("updateCustomFieldValuesSchema", () => {
  it("accepts valid input", () => {
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: validSubmissionId,
      values: { origem_pais: "Portugal", preferencia: "janela" },
    })
    expect(result.success).toBe(true)
  })

  it("rejects values with > 50 keys", () => {
    const values: Record<string, unknown> = {}
    for (let i = 0; i < 51; i++) values[`field_${i}`] = "x"
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: validSubmissionId,
      values,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("50")
    }
  })

  it("rejects keys with invalid characters (key regex branch)", () => {
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: validSubmissionId,
      values: { "bad key with space": "v" },
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/inválid/i)
    }
  })

  it("rejects values exceeding 102400 total chars (size limit branch)", () => {
    const big = "x".repeat(102_401)
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: validSubmissionId,
      values: { big_field: big },
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/excede o limite/i)
    }
  })

  it("rejects a circular reference without crashing (JSON.stringify guard)", () => {
    // A circular structure makes JSON.stringify throw RangeError. The
    // guard in customFieldLimits must turn that into a Zod issue instead
    // of letting the throw escape the parse and crash the action.
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: validSubmissionId,
      values: circular,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/inválido/i)
    }
  })
})