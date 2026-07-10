import { describe, it, expect } from "vitest"
import {
  normalizePaymentError,
  PaymentUnauthenticatedError,
  PaymentForbiddenError,
  PaymentNotFoundError,
  PaymentValidationError,
  PaymentConflictError,
} from "../errors"

describe("normalizePaymentError", () => {
  it("returns PaymentUnauthenticatedError for unauthenticated claims", () => {
    const result = normalizePaymentError(new Error("unauthenticated"))
    expect(result).toBeInstanceOf(PaymentUnauthenticatedError)
  })

  it("returns PaymentUnauthenticatedError for 'Auth session missing!' (Supabase)", () => {
    const result = normalizePaymentError(new Error("Auth session missing!"))
    expect(result).toBeInstanceOf(PaymentUnauthenticatedError)
  })

  it("returns PaymentForbiddenError for PG 42501 (insufficient_privilege)", () => {
    const result = normalizePaymentError({
      code: "42501",
      message: "new row violates row-level security policy",
    })
    expect(result).toBeInstanceOf(PaymentForbiddenError)
  })

  it("returns PaymentForbiddenError for PGRST301 (RLS denial)", () => {
    const result = normalizePaymentError({
      code: "PGRST301",
      message: "permission denied for table payment_plans",
    })
    expect(result).toBeInstanceOf(PaymentForbiddenError)
  })

  it("returns PaymentNotFoundError for PG P0002 (no_data_found)", () => {
    const result = normalizePaymentError({
      code: "P0002",
      message: "no data found",
    })
    expect(result).toBeInstanceOf(PaymentNotFoundError)
  })

  it("returns PaymentNotFoundError for PGRST116 (no rows)", () => {
    const result = normalizePaymentError({
      code: "PGRST116",
      message: "Results contain 0 rows",
    })
    expect(result).toBeInstanceOf(PaymentNotFoundError)
  })

  it("returns PaymentValidationError for Zod-style invalid input", () => {
    const result = normalizePaymentError(new Error("Invalid input: expected number"))
    expect(result).toBeInstanceOf(PaymentValidationError)
  })

  it("passes through PaymentConflictError instances", () => {
    const err = new PaymentConflictError("Installment not pending")
    const result = normalizePaymentError(err)
    expect(result).toBe(err)
    expect(result).toBeInstanceOf(PaymentConflictError)
  })

  it("returns generic Error for unknown shapes", () => {
    const result = normalizePaymentError(new Error("totally unexpected"))
    expect(result).toBeInstanceOf(Error)
    expect(result).not.toBeInstanceOf(PaymentUnauthenticatedError)
    expect(result).not.toBeInstanceOf(PaymentForbiddenError)
    expect(result).not.toBeInstanceOf(PaymentNotFoundError)
    expect(result).not.toBeInstanceOf(PaymentValidationError)
    expect(result).not.toBeInstanceOf(PaymentConflictError)
  })

  it("returns generic Error for non-Error throws", () => {
    const result = normalizePaymentError("a string")
    expect(result).toBeInstanceOf(Error)
  })

  it("returns generic Error for null/undefined", () => {
    const result = normalizePaymentError(null)
    expect(result).toBeInstanceOf(Error)
  })

  it("does not classify by substring of error message (stable contract)", () => {
    const result = normalizePaymentError(new Error("totally unexpected"))
    expect(result).not.toBeInstanceOf(PaymentForbiddenError)
    expect(result).not.toBeInstanceOf(PaymentNotFoundError)
  })
})
