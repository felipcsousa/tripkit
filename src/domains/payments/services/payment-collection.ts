import type { PaymentPlanWithInstallments } from "../repositories/payment-plans"

export type PaymentCollectionInstallment =
  PaymentPlanWithInstallments["payment_installments"][number]

function compareByScheduleOrder(
  left: PaymentCollectionInstallment,
  right: PaymentCollectionInstallment,
): number {
  if (left.due_date < right.due_date) return -1
  if (left.due_date > right.due_date) return 1
  return left.position - right.position
}

function collectionPriority(
  installment: PaymentCollectionInstallment,
  today: string,
): number {
  if (installment.due_date < today) return 0
  if (installment.due_date === today) return 1
  return 2
}

export function selectNextCollectionInstallment(
  installments: PaymentCollectionInstallment[],
  today: string,
): PaymentCollectionInstallment | null {
  const pending = installments
    .filter((installment) => installment.status === "pending")
    .sort(
      (left, right) =>
        collectionPriority(left, today) - collectionPriority(right, today) ||
        compareByScheduleOrder(left, right),
    )

  return pending[0] ?? null
}

export function splitInstallmentsForSchedule(
  installments: PaymentCollectionInstallment[],
) {
  const sorted = [...installments].sort(compareByScheduleOrder)

  return {
    pending: sorted.filter((installment) => installment.status === "pending"),
    settled: sorted.filter((installment) => installment.status !== "pending"),
  }
}
