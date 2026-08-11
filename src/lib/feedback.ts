"use client"

/**
 * Centralized feedback module.
 *
 * AGENTS.md mandates: "Never import toast directly in components. The
 * feedback module exposes a narrow public API: showSuccess, showQuickSuccess,
 * showError, showWarning, showInfo, showLoading, dismissToast. Error
 * sanitization uses an allowlist approach."
 *
 * This module is the ONLY place that imports from `sonner`. Components and
 * hooks must import from `@/lib/feedback`. A test in `feedback.test.ts`
 * asserts no other file imports from `sonner`.
 */

import { toast } from "sonner"

const TECHNICAL_PATTERNS: ReadonlyArray<RegExp> = [
  /\bPGRST\d{2,}\b/,
  // Procedural SQLSTATE (P0001 raise exception, P0002 no_data, …).
  /\bP0\d{3}\b/,
  // Enumerated numeric SQLSTATE codes our stack actually surfaces
  // (auth, integrity, data, syntax). Context-free bare \d{5} is too
  // broad for operator-facing copy (pedido refs, counts).
  /\b(?:42501|23505|23514|23503|23502|22P02|22007|22008|22012|42601|42703|42883|42P01|40P01)\b/,
  /\bPG\d{3,}\b/,
  /https?:\/\//,
  /[A-Z][a-z]+(?:Error|Exception)\b/,
  /\b(stack|traceback)\b/i,
]

const GENERIC_ERROR_FALLBACK = "Algo deu errado. Tente novamente em instantes."

export function sanitizeErrorMessage(raw: string): string {
  if (typeof raw !== "string") return GENERIC_ERROR_FALLBACK
  const trimmed = raw.trim()
  if (trimmed.length === 0 || trimmed.length > 240) return GENERIC_ERROR_FALLBACK
  for (const pattern of TECHNICAL_PATTERNS) {
    if (pattern.test(trimmed)) return GENERIC_ERROR_FALLBACK
  }
  return trimmed
}

interface SuccessOptions {
  description?: string
}

export function showSuccess(message: string, options?: SuccessOptions): void {
  toast.success(message, options)
}

export function showQuickSuccess(message: string): void {
  toast.success(message, { duration: 1800 })
}

interface ErrorOptions {
  description?: string
}

export function showError(error: unknown, options?: ErrorOptions): void {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : GENERIC_ERROR_FALLBACK
  toast.error(sanitizeErrorMessage(raw), options)
}

export function showWarning(message: string, options?: SuccessOptions): void {
  toast.warning(message, options)
}

export function showInfo(message: string, options?: SuccessOptions): void {
  toast.info(message, options)
}

export function showLoading(message: string): string | number {
  // sonner returns `string | number` depending on the message contents.
  // Pass the value through with its natural type so callers can dismiss
  // the toast by id.
  return toast.loading(message)
}

export function dismissToast(id?: string): void {
  toast.dismiss(id)
}
