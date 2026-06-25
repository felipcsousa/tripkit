import { vi } from "vitest"
import type { CustomersPageResult } from "@/domains/travelers"

export const basePage: CustomersPageResult = {
  rows: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Maria Silva",
      email: "maria@example.com",
      phone: "+",
      agencyId: "a-1",
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-10T00:00:00.000Z",
      submissionsCount: 3,
      wonCount: 1,
      lifetimeRevenueCents: 150_000,
      lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "recorrente" as const,
    },
  ],
  totalCount: 1,
  nextOffset: null,
}

export function makeFetchMock(
  perQuery: (search: string, offset: number) => CustomersPageResult,
) {
  return vi.fn(async (url: string) => {
    const u = new URL(url, "http://x")
    const search = u.searchParams.get("search") ?? ""
    const offset = Number(u.searchParams.get("offset") ?? "0")
    return new Response(JSON.stringify(perQuery(search, offset)), { status: 200 })
  })
}
