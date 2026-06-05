export const travelerKeys = {
  all: ["travelers"] as const,
  lists: () => [...travelerKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) => [...travelerKeys.all, "list", filters ?? {}] as const,
  details: () => [...travelerKeys.all, "detail"] as const,
  byId: (id: string) => [...travelerKeys.all, "byId", id] as const,
  byEmail: (agencyId: string, email: string) =>
    [...travelerKeys.all, "byEmail", agencyId, email] as const,
}
