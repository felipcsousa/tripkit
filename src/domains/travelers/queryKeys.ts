export const travelerKeys = {
  all: ["travelers"] as const,
  lists: () => [...travelerKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) => [...travelerKeys.all, "list", filters ?? {}] as const,
  details: () => [...travelerKeys.all, "detail"] as const,
  detail: (id: string) => [...travelerKeys.details(), id] as const,
  byEmail: (agencyId: string, email: string) =>
    [...travelerKeys.details(), "byEmail", agencyId, email] as const,
}

export const customerKeys = {
  all: ["customers"] as const,
  lists: () => [...customerKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) =>
    [...customerKeys.all, "list", filters ?? {}] as const,
  details: () => [...customerKeys.all, "detail"] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
}
