import { formatBRLFromCents } from "@/lib/format"
import type { ReceivableView } from "@/domains/payments/types"

export function sumPendingCents(rows: ReceivableView[]): number {
  let total = 0
  for (const r of rows) {
    if (r.effective_status === "pending") total += r.amount_cents
  }
  return total
}

export function buildReceivablesHeroContext(
  pendingCount: number,
  overdueCount: number,
  overdueCents: number,
): string {
  if (pendingCount === 0 && overdueCount === 0) {
    return "Nenhuma parcela prevista."
  }

  const pendingPart =
    pendingCount === 0
      ? "Nenhum previsto"
      : `${pendingCount} ${pendingCount === 1 ? "previsto" : "previstos"}`

  const overduePart =
    overdueCount === 0
      ? "nenhuma em atraso"
      : `${overdueCount} em atraso (${formatBRLFromCents(overdueCents)})`

  return [pendingPart, overduePart].join(" · ")
}

export function buildReceivablesOverdueSub(overdueCount: number): string {
  if (overdueCount === 0) return "Sem pendências"
  if (overdueCount === 1) return "1 parcela vencida · confira na lista abaixo"
  return `${overdueCount} parcelas vencidas · confira na lista abaixo`
}
