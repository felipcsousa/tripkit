// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

/**
 * BRL helpers — single source of truth used by both the form mask
 * and the server action. Treats user input as REAIS (decimal currency,
 * pt-BR formatted) and converts to integer cents for storage.
 *
 * Why a single helper: the previous implementation had two separate
 * copies (one in the form, one in the action) that disagreed about
 * whether the input was reais or centavos. The dogfood session
 * surfaced this as bug #8 — "2300" displayed as "R$ 23,00" instead
 * of "R$ 2.300,00".
 *
 * Input format: pt-BR currency string. Dots are thousands separators,
 * comma is the decimal separator. Examples:
 *   "2300"      → 2300.00 reais → 230000 cents
 *   "1.234,56"  → 1234.56 reais → 123456 cents
 *   "0,50"      → 0.50 reais    →    50 cents
 *   ""          →               →     0 cents
 */
export function brlToCents(input: string | null | undefined): number {
  if (!input) return 0
  // Convert pt-BR format to a JS-parseable number.
  //   "1.234,56"  →  "1234.56"
  //   "2300"      →  "2300"
  //   "0,50"      →  "0.50"
  const normalized = input.replace(/\./g, "").replace(",", ".")
  if (!normalized) return 0
  const reais = Number(normalized)
  if (!Number.isFinite(reais)) return 0
  return Math.round(reais * 100)
}

export function fmtBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
