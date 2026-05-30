export type GroupStatus = "budget" | "confirmed" | "preparing" | "traveling" | "completed"
export type PaymentStatus = "paid" | "pending" | "overdue" | "partial"

export interface MockGroup {
  id: string
  name: string
  destination: string
  departureDate: string
  returnDate: string
  travelers: number
  maxTravelers: number
  status: GroupStatus
  revenue: number
  targetRevenue: number
}

export interface MockPayment {
  id: string
  clientName: string
  group: string
  amount: number
  dueDate: string
  status: PaymentStatus
}

export interface MockMetrics {
  activeGroups: number
  totalTravelers: number
  monthlyRevenue: number
  averageTicket: number
}

export const mockMetrics: MockMetrics = {
  activeGroups: 12,
  totalTravelers: 187,
  monthlyRevenue: 284500,
  averageTicket: 1520,
}

export const mockGroups: MockGroup[] = [
  {
    id: "1",
    name: "Nordeste Cultural",
    destination: "Salvador, BA",
    departureDate: "2026-07-15",
    returnDate: "2026-07-22",
    travelers: 28,
    maxTravelers: 35,
    status: "confirmed",
    revenue: 42000,
    targetRevenue: 52500,
  },
  {
    id: "2",
    name: "Serra Gaucha",
    destination: "Gramado, RS",
    departureDate: "2026-08-05",
    returnDate: "2026-08-10",
    travelers: 18,
    maxTravelers: 25,
    status: "preparing",
    revenue: 27000,
    targetRevenue: 37500,
  },
  {
    id: "3",
    name: "Litoral Paulista",
    destination: "Ubatuba, SP",
    departureDate: "2026-06-20",
    returnDate: "2026-06-25",
    travelers: 32,
    maxTravelers: 30,
    status: "traveling",
    revenue: 38400,
    targetRevenue: 36000,
  },
  {
    id: "4",
    name: "Chapada Diamantina",
    destination: "Lencois, BA",
    departureDate: "2026-09-10",
    returnDate: "2026-09-16",
    travelers: 5,
    maxTravelers: 20,
    status: "budget",
    revenue: 5000,
    targetRevenue: 20000,
  },
  {
    id: "5",
    name: "Bonito MS",
    destination: "Bonito, MS",
    departureDate: "2026-06-01",
    returnDate: "2026-06-05",
    travelers: 22,
    maxTravelers: 22,
    status: "completed",
    revenue: 33000,
    targetRevenue: 33000,
  },
  {
    id: "6",
    name: "Canyon Itaimbezinho",
    destination: "Cambara do Sul, RS",
    departureDate: "2026-10-01",
    returnDate: "2026-10-04",
    travelers: 8,
    maxTravelers: 15,
    status: "budget",
    revenue: 9600,
    targetRevenue: 18000,
  },
]

export const mockPayments: MockPayment[] = [
  { id: "1", clientName: "Maria Silva", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-07-01", status: "paid" },
  { id: "2", clientName: "Joao Santos", group: "Serra Gaucha", amount: 1500, dueDate: "2026-07-15", status: "pending" },
  { id: "3", clientName: "Ana Oliveira", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-06-20", status: "paid" },
  { id: "4", clientName: "Carlos Pereira", group: "Litoral Paulista", amount: 1200, dueDate: "2026-06-10", status: "overdue" },
  { id: "5", clientName: "Lucia Ferreira", group: "Bonito MS", amount: 1500, dueDate: "2026-05-25", status: "paid" },
  { id: "6", clientName: "Pedro Costa", group: "Serra Gaucha", amount: 1500, dueDate: "2026-07-20", status: "partial" },
  { id: "7", clientName: "Fernanda Lima", group: "Chapada Diamantina", amount: 1000, dueDate: "2026-08-15", status: "pending" },
  { id: "8", clientName: "Ricardo Almeida", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-07-05", status: "paid" },
]

export const pipelineStages = [
  { label: "Orcamento", key: "budget" as GroupStatus, count: 2 },
  { label: "Confirmado", key: "confirmed" as GroupStatus, count: 3 },
  { label: "Em preparacao", key: "preparing" as GroupStatus, count: 3 },
  { label: "Em viagem", key: "traveling" as GroupStatus, count: 2 },
  { label: "Concluido", key: "completed" as GroupStatus, count: 2 },
]

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}
