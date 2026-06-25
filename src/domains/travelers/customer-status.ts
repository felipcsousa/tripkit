export type CustomerStatus = "novo" | "recorrente" | "em-viagem" | "vip"

export type CustomerStatusInput = {
  createdAt: string
  wonCount: number
  lifetimeRevenueCents: number
  activeTrip: { departureDate: string; returnDate: string } | null
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
const VIP_LIFETIME_REVENUE_CENTS = 1_000_000

function isWithinRange(departureDate: string, returnDate: string, now: Date): boolean {
  const start = new Date(`${departureDate}T00:00:00.000Z`).getTime()
  const end = new Date(`${returnDate}T23:59:59.999Z`).getTime()
  const t = now.getTime()
  return start <= t && t <= end
}

export function deriveCustomerStatus(input: CustomerStatusInput, now: Date): CustomerStatus {
  if (input.wonCount >= 2 || input.lifetimeRevenueCents >= VIP_LIFETIME_REVENUE_CENTS) {
    return "vip"
  }
  if (
    input.activeTrip &&
    isWithinRange(input.activeTrip.departureDate, input.activeTrip.returnDate, now)
  ) {
    return "em-viagem"
  }
  if (input.wonCount >= 1) {
    return "recorrente"
  }
  const created = new Date(input.createdAt).getTime()
  if (now.getTime() - created <= THIRTY_DAYS_MS) {
    return "novo"
  }
  return "recorrente"
}
