import type { TripGroupRow } from "./types"
import type { TripGroupStatus } from "./schemas/trip-group"

/**
 * Pure helpers and constants for trip groups. No server-only imports —
 * safe to import from client components.
 */

/** Per-status "Próximos passos" copy for the trip detail Resumo tab. */
export const TRIP_STATUS_NEXT_STEPS: Record<TripGroupStatus, string> = {
  draft: "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto.",
  capturing: "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse.",
  negotiating: "Você tem interessados em negociação. Programe follow-ups para converter em vendas.",
  attention: "Esta viagem precisa de atenção. Revise os interessados e tome uma ação.",
  confirmed: "Viagem confirmada! Gerencie os viajantes e acompanhe os pagamentos.",
  closed: "Esta viagem está encerrada. O histórico fica disponível para consulta.",
}

/** Which statuses allow the "Compartilhar link público" CTA on Resumo. */
export const TRIP_STATUS_SHOW_SHARE_LINK: Record<TripGroupStatus, boolean> = {
  draft: false,
  capturing: true,
  negotiating: true,
  attention: true,
  confirmed: true,
  closed: false,
}

export const TRIP_STATUSES_ALLOWING_MANUAL_LEAD = [
  "draft",
  "capturing",
  "negotiating",
  "attention",
  "confirmed",
] as const

export type AllowedManualLeadStatus = (typeof TRIP_STATUSES_ALLOWING_MANUAL_LEAD)[number]

export function isManualLeadAllowed(status: string): status is AllowedManualLeadStatus {
  return (TRIP_STATUSES_ALLOWING_MANUAL_LEAD as readonly string[]).includes(status)
}

export type TripGroupAccessResult =
  | { ok: true; trip: TripGroupRow & { agencies: { slug: string } }; allowsManualLead: boolean }
  | { ok: false; reason: "not_found" | "cross_agency" | "closed" }
