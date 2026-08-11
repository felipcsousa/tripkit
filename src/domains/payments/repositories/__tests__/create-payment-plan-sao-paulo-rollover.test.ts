/**
 * Cycle 1 — T9 review: regression test for the São Paulo day-rollover bug.
 *
 * The bug: at 22:30 BRT (= 01:30 UTC next day), the repository's
 * `today: new Date()` was UTC midnight of the next day, and the
 * installment dueDate was serialized via `toIsoString().substring(0, 10)`
 * (UTC substring). The payment generator used the UTC date as "today"
 * and the RPC payload carried tomorrow's civil date for an operator
 * who, on the São Paulo wall clock, was still on the previous day.
 *
 * The fix: `parseLocalISODate(input.firstDueDate)` (noon-UTC anchor)
 * + `todayAsCivilDate()` (also noon-UTC) + `formatLocalDate(d, APP_TIME_ZONE)`
 * for the output. The test exercises the REAL `createPaymentPlanForSubmission`
 * with a deposit-bearing plan so position 1's `dueDate` is driven by
 * `input.today` — the exact path that rolled over. The fixture primes
 * the system clock to 22:30 BRT and asserts the RPC payload carries
 * the SP civil date, not the UTC substring.
 *
 * IMPORTANT: this test does NOT exercise the DB. It is a JS-side
 * regression guard for the date serialization layer. The DB-side guard
 * (live Postgres) is tracked in TODO `L-PG` in the work journal.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { formatLocalDate, parseLocalISODate } from "@/lib/format"

const rpcMock = vi.fn()
const createClientMock = vi.fn(() => ({ rpc: rpcMock }))

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface MockGeneratorInput {
  totalCents: number
  depositCents: number
  installmentCount: number
  firstDueDate: Date
  today: Date
}

/**
 * Mirror the production `generateInstallments` shape for the deposit-
 * bearing case. Position 1's `dueDate` is `today` (the SP civil date
 * captured by the repository's `todayAsCivilDate()`); positions 2..N
 * are spaced by month from the parsed `firstDueDate`.
 */
// Cycle 1 — T9 review: the assertion target is the SERIALIZATION
// path, not the generator itself. Return synthetic installments whose
// `dueDate` is the parsed-noon-UTC date the repository would have fed
// `generateInstallments` after the fix. The SP civil-date of
// `2026-09-15` is `2026-09-15T12:00:00Z` (noon UTC == 09:00 SP).
const generateInstallmentsMock = vi.fn(
  (input: MockGeneratorInput): Array<{
    position: number
    dueDate: Date
    amountCents: number
  }> => {
    const base = input.firstDueDate
    const next = new Date(base)
    next.setUTCMonth(next.getUTCMonth() + 1)
    const next2 = new Date(base)
    next2.setUTCMonth(next2.getUTCMonth() + 2)
    return [
      { position: 1, dueDate: input.today, amountCents: input.depositCents },
      { position: 2, dueDate: base, amountCents: 160_000 },
      { position: 3, dueDate: next, amountCents: 160_000 },
      { position: 4, dueDate: next2, amountCents: 160_000 },
    ]
  },
)

vi.mock("@/domains/payments/services/generate-installments", () => ({
  generateInstallments: (input: MockGeneratorInput) =>
    generateInstallmentsMock(input),
}))

import { createPaymentPlanForSubmission } from "../payment-plans"
import type { CreatePaymentPlanForSubmissionInput } from "../payment-plans"

const AGENCY_ID = "ag-1"
const SUBMISSION_ID = "550e8400-e29b-41d4-a716-446655440000"
const PLAN_ID = "770e8400-e29b-41d4-a716-446655440000"

const baseInput: CreatePaymentPlanForSubmissionInput = {
  submissionId: SUBMISSION_ID,
  totalCents: 480_000,
  // Deposit-bearing: position 1's dueDate is driven by `today`, which
  // is the value that rolled over to the UTC next day in the bug.
  depositCents: 100_000,
  installmentCount: 4,
  firstDueDate: "2026-09-15",
  paymentMethod: "pix",
  notes: undefined,
  agencyId: AGENCY_ID,
}

function setupRpc() {
  rpcMock.mockReset()
  rpcMock.mockResolvedValue({ data: PLAN_ID, error: null })
  return { rpcMock }
}

describe("cycle 1 — São Paulo civil-date rollover regression (T9 review)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("at 22:30 BRT (01:30 UTC next day) the deposit row carries the SP civil date, not UTC", async () => {
    vi.setSystemTime(new Date("2026-08-11T01:30:00Z"))
    setupRpc()

    await createPaymentPlanForSubmission(baseInput)

    const rpcArgs = rpcMock.mock.calls[0]?.[1] as Record<string, unknown>
    const installments = rpcArgs.p_installments as Array<Record<string, unknown>>

    // Position 1 (deposit) — driven by today. The bug produced "2026-08-11"
    // (UTC substring). The fix produces "2026-08-10" (SP civil date).
    expect(installments[0]?.dueDate).toBe("2026-08-10")
    // Position 2..N — driven by the parsed firstDueDate. The bug
    // produced "2026-09-14" (UTC roll-back on date-only parse). The fix
    // produces "2026-09-15".
    expect(installments[1]?.dueDate).toBe("2026-09-15")
  })

  it("at 23:45 BRT (02:45 UTC next day) the deposit row carries the SP civil date", async () => {
    vi.setSystemTime(new Date("2026-08-11T02:45:00Z"))
    setupRpc()

    await createPaymentPlanForSubmission(baseInput)

    const rpcArgs = rpcMock.mock.calls[0]?.[1] as Record<string, unknown>
    const installments = rpcArgs.p_installments as Array<Record<string, unknown>>
    expect(installments[0]?.dueDate).toBe("2026-08-10")
    expect(installments[1]?.dueDate).toBe("2026-09-15")
  })

  it("at noon BRT (15:00 UTC, same civil day) the deposit row carries the SP civil date", async () => {
    vi.setSystemTime(new Date("2026-08-10T15:00:00Z"))
    setupRpc()

    await createPaymentPlanForSubmission(baseInput)

    const rpcArgs = rpcMock.mock.calls[0]?.[1] as Record<string, unknown>
    const installments = rpcArgs.p_installments as Array<Record<string, unknown>>
    expect(installments[0]?.dueDate).toBe("2026-08-10")
    expect(installments[1]?.dueDate).toBe("2026-09-15")
  })

  it("parseLocalISODate('2026-09-15') round-trips through formatLocalDate to the SP civil date", () => {
    // The noon-UTC anchor keeps the SP civil date intact; this is the
    // single source of truth that the repository's `parseFirstDueDate`
    // and `todayAsCivilDate` helpers both rely on.
    const parsed = parseLocalISODate("2026-09-15")
    expect(parsed).not.toBeNull()
    expect(formatLocalDate(parsed!)).toBe("2026-09-15")
  })
})
