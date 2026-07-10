import { formatBRLFromCents } from "@/lib/format"

export type ReceivablesHeroKpiSnapshot = {
  pendingCount: number
  overdueCount: number
  overdueCents: number
}

/**
 * Hero context line under "A receber este mês".
 * Distinguishes open pending from overdue so a zero "A receber" with overdue
 * rows is not misread as empty.
 */
export function buildReceivablesHeroContext(
  kpis: ReceivablesHeroKpiSnapshot,
): string {
  if (kpis.pendingCount === 0 && kpis.overdueCount === 0) {
    return "Nenhuma parcela prevista para este mês."
  }

  const pendingPart =
    kpis.pendingCount === 0
      ? "0 previsto"
      : `${kpis.pendingCount} ${
          kpis.pendingCount === 1 ? "previsto" : "previstos"
        }`

  const overduePart =
    kpis.overdueCount === 0
      ? "nenhuma em atraso"
      : `${kpis.overdueCount} em atraso (${formatBRLFromCents(kpis.overdueCents)})`

  return [pendingPart, overduePart].join(" · ")
}

/** Supporting-stat sub-line for the "Em atraso" column. */
export function buildReceivablesOverdueSub(overdueCount: number): string {
  if (overdueCount === 0) return "Sem pendências"
  if (overdueCount === 1) return "1 parcela vencida · confira na lista abaixo"
  return `${overdueCount} parcelas vencidas · confira na lista abaixo`
}
