import type { PaymentMethod } from "@/domains/payments/schemas/payment-plan"

/**
 * Cycle 1 — T3: optional paid-deposit metadata. When the operator
 * toggles "Já recebi a entrada", position 1's installment is
 * generated with the paid* fields populated so the very same write
 * to the DB can land the row as `status='paid'`. When omitted, the
 * legacy behavior is unchanged: installments are generated without
 * any paid metadata.
 */
export interface PriorDepositPaidInput {
  paidAt: Date
  paidMethod: PaymentMethod
  paidAmountCents: number
  receiptUrl?: string
  notes?: string
}

export interface GenerateInstallmentsInput {
  totalCents: number
  depositCents: number
  installmentCount: number
  firstDueDate: Date
  today: Date
  priorDepositPaid?: PriorDepositPaidInput
}

export interface GeneratedInstallment {
  position: number
  dueDate: Date
  amountCents: number
  paidAt?: Date
  paidMethod?: PaymentMethod
  paidAmountCents?: number
  receiptUrl?: string
  notes?: string
}


function paidMetadataFrom(
  prior: PriorDepositPaidInput | undefined,
): Partial<
  Pick<
    GeneratedInstallment,
    "paidAt" | "paidMethod" | "paidAmountCents" | "receiptUrl" | "notes"
  >
> {
  if (!prior) return {}
  return {
    paidAt: prior.paidAt,
    paidMethod: prior.paidMethod,
    paidAmountCents: prior.paidAmountCents,
    ...(prior.receiptUrl && { receiptUrl: prior.receiptUrl }),
    ...(prior.notes && { notes: prior.notes }),
  }
}

function addMonthsClamped(date: Date, months: number): Date {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  const targetMonth = d.getUTCMonth() + months
  d.setUTCMonth(targetMonth)
  if (d.getUTCMonth() !== ((targetMonth % 12) + 12) % 12) {
    d.setUTCDate(0)
  }
  return d
}

export function generateInstallments(input: GenerateInstallmentsInput): GeneratedInstallment[] {
  const {
    totalCents,
    depositCents,
    installmentCount,
    firstDueDate,
    today,
    priorDepositPaid,
  } = input

  if (totalCents <= 0) {
    throw new Error("totalCents deve ser positivo.")
  }
  if (depositCents < 0) {
    throw new Error("depositCents não pode ser negativo.")
  }
  if (depositCents > totalCents) {
    throw new Error("depositCents não pode exceder totalCents.")
  }
  if (installmentCount < 1) {
    throw new Error("installmentCount deve ser >= 1.")
  }
  // Cycle 1 — T3: priorDepositPaid is a no-op when no deposit is set
  // (mirrors the schema cross-field guard). Without this guard, a
  // caller could attach paid metadata to a zero-deposit plan and
  // silently produce a position-1 installment with paidAmountCents=0
  // — the DB's chk_paid_installment_complete would then reject the
  // row. We fail fast in the service so the error is localizable.
  if (priorDepositPaid && depositCents <= 0) {
    throw new Error("priorDepositPaid exige depositCents > 0.")
  }

  if (installmentCount === 1) {
    return [
      {
        position: 1,
        dueDate: depositCents === totalCents ? today : firstDueDate,
        amountCents: totalCents,
        ...paidMetadataFrom(priorDepositPaid),
      },
    ]
  }

  if (depositCents === 0) {
    const base = Math.floor(totalCents / installmentCount)
    const remainder = totalCents - base * installmentCount
    const result: GeneratedInstallment[] = []
    for (let i = 0; i < installmentCount; i++) {
      const isLast = i === installmentCount - 1
      result.push({
        position: i + 1,
        dueDate: i === 0 ? today : addMonthsClamped(firstDueDate, i - 1),
        amountCents: isLast ? base + remainder : base,
      })
    }
    return result
  }

  const remaining = totalCents - depositCents
  const trailing = installmentCount - 1
  const base = Math.floor(remaining / trailing)
  const remainder = remaining - base * trailing
  const result: GeneratedInstallment[] = [
    {
      position: 1,
      dueDate: today,
      amountCents: depositCents,
      ...paidMetadataFrom(priorDepositPaid),
    },
  ]
  for (let i = 0; i < trailing; i++) {
    const isLast = i === trailing - 1
    result.push({
      position: i + 2,
      dueDate: addMonthsClamped(firstDueDate, i),
      amountCents: isLast ? base + remainder : base,
    })
  }
  return result
}
