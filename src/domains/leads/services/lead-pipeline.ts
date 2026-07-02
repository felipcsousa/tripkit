import type { LossReason, ContactMethod } from "../schemas/status-extras"

export const LEAD_STAGES = [
  { key: "new", label: "Novo", order: 1, isTerminal: false, isWon: false, isLost: false },
  { key: "contacted", label: "Contactado", order: 2, isTerminal: false, isWon: false, isLost: false },
  { key: "negotiating", label: "Em negociação", order: 3, isTerminal: false, isWon: false, isLost: false },
  { key: "won", label: "Ganho", order: 4, isTerminal: true, isWon: true, isLost: false },
  { key: "lost", label: "Perdido", order: 5, isTerminal: true, isWon: false, isLost: true },
] as const

export type LeadStageKey = (typeof LEAD_STAGES)[number]["key"]

export interface LeadStage {
  key: LeadStageKey
  label: string
  order: number
  isTerminal: boolean
  isWon: boolean
  isLost: boolean
}

export const LEAD_STAGE_KEYS = LEAD_STAGES.map((s) => s.key) as [LeadStageKey, ...LeadStageKey[]]

export function getStage(key: string): LeadStage | undefined {
  return LEAD_STAGES.find((s) => s.key === key)
}

export function statusLabel(key: string): string {
  return getStage(key)?.label ?? key
}

export function isRevenueStatus(status: string): status is LeadStageKey {
  return getStage(status)?.isWon === true
}

const LOSS_REASON_LABELS: Record<LossReason, string> = {
  price: "Preço",
  date: "Data",
  competitor: "Concorrente",
  no_response: "Sem resposta",
  other: "Outro",
}

const CONTACT_METHOD_LABELS: Record<ContactMethod, string> = {
  whatsapp: "WhatsApp",
  phone: "Telefone",
  email: "E-mail",
  in_person: "Pessoalmente",
}

export function lossReasonLabel(reason: LossReason): string {
  return LOSS_REASON_LABELS[reason] ?? reason
}

export function contactMethodLabel(method: ContactMethod): string {
  return CONTACT_METHOD_LABELS[method] ?? method
}
