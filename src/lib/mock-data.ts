export type GroupStatus = "capturing" | "negotiating" | "attention" | "confirmed" | "draft" | "closed"
export type PaymentStatus = "paid" | "pending" | "overdue" | "due_today"

export interface MockGroup {
  id: string
  name: string
  departureDate: string
  returnDate: string
  totalSpots: number
  filledSpots: number
  status: GroupStatus
  interestedCount: number
  revenue: number
}

export interface MockPayment {
  id: string
  clientName: string
  group: string
  amount: number
  dueDate: string
  status: PaymentStatus
}

export interface MockMetric {
  label: string
  value: string
  delta: string
  deltaType: "positive" | "negative" | "neutral"
}

export interface PipelineStage {
  label: string
  key: string
  count: number
  percentage: number
}

export interface ReceivementsSummary {
  forecast: number
  received: number
  open: number
  overdue: number
  realizationPercent: number
}

export const mockMetrics: MockMetric[] = [
  { label: "Novos interessados", value: "48", delta: "+12", deltaType: "positive" },
  { label: "Follow-ups pendentes", value: "15", delta: "+3", deltaType: "negative" },
  { label: "Clientes fechados", value: "21", delta: "+4", deltaType: "positive" },
  { label: "Recebimentos no mês", value: "R$ 28.400", delta: "+R$ 4.200", deltaType: "positive" },
]

export const mockGroups: MockGroup[] = [
  {
    id: "1",
    name: "Ouro Preto",
    departureDate: "2026-10-18",
    returnDate: "2026-10-21",
    totalSpots: 24,
    filledSpots: 14,
    status: "capturing",
    interestedCount: 48,
    revenue: 18600,
  },
  {
    id: "2",
    name: "Capitólio",
    departureDate: "2026-11-02",
    returnDate: "2026-11-05",
    totalSpots: 20,
    filledSpots: 14,
    status: "negotiating",
    interestedCount: 25,
    revenue: 8400,
  },
  {
    id: "3",
    name: "Jalapão",
    departureDate: "2026-11-16",
    returnDate: "2026-11-21",
    totalSpots: 16,
    filledSpots: 9,
    status: "attention",
    interestedCount: 18,
    revenue: 2100,
  },
]

export const pipelineStages: PipelineStage[] = [
  { label: "Novo interesse", key: "new_interest", count: 124, percentage: 52 },
  { label: "Contactada", key: "contacted", count: 72, percentage: 30 },
  { label: "Em negociação", key: "negotiating", count: 39, percentage: 16 },
  { label: "Fechada", key: "closed", count: 21, percentage: 9 },
  { label: "Perdida", key: "lost", count: 8, percentage: 3 },
]

export const pipelineConversionRate = 16.9

export const receivementsSummary: ReceivementsSummary = {
  forecast: 28400,
  received: 21700,
  open: 6700,
  overdue: 3200,
  realizationPercent: 76,
}

export const mockPayments: MockPayment[] = [
  { id: "1", clientName: "Ana Clara", group: "Ouro Preto", amount: 450, dueDate: "Hoje", status: "due_today" },
  { id: "2", clientName: "Fernanda Lima", group: "Jalapão", amount: 2300, dueDate: "18 mai", status: "pending" },
  { id: "3", clientName: "Juliana Martins", group: "Ouro Preto", amount: 950, dueDate: "20 mai", status: "pending" },
]

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}

export function formatDateRange(start: string, end: string): string {
  const s = new Date(start + "T00:00:00")
  const e = new Date(end + "T00:00:00")
  const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
  return `${s.getDate()}\u2013${e.getDate()} ${months[e.getMonth()]} ${e.getFullYear()}`
}
