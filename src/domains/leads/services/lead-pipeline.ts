export interface LeadStage {
  key: string
  label: string
  order: number
  isTerminal: boolean
  isWon: boolean
  isLost: boolean
}

export const LEAD_STAGES: LeadStage[] = [
  { key: "new", label: "Novo", order: 1, isTerminal: false, isWon: false, isLost: false },
  { key: "contacted", label: "Contactado", order: 2, isTerminal: false, isWon: false, isLost: false },
  { key: "negotiating", label: "Em negociação", order: 3, isTerminal: false, isWon: false, isLost: false },
  { key: "won", label: "Fechado", order: 4, isTerminal: true, isWon: true, isLost: false },
  { key: "lost", label: "Perdido", order: 5, isTerminal: true, isWon: false, isLost: true },
]

export const LEAD_STAGE_KEYS = LEAD_STAGES.map((s) => s.key) as [string, ...string[]]

export function getStage(key: string): LeadStage | undefined {
  return LEAD_STAGES.find((s) => s.key === key)
}

export function statusLabel(key: string): string {
  return getStage(key)?.label ?? key
}
