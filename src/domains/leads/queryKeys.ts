export const leadKeys = {
  all: ["leads"] as const,
  lists: () => [...leadKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) => [...leadKeys.all, "list", filters ?? {}] as const,
  byTrip: (tripId: string) => [...leadKeys.all, "byTrip", tripId] as const,
  details: () => [...leadKeys.all, "detail"] as const,
  detail: (submissionId: string) => [...leadKeys.details(), submissionId] as const,
  history: (submissionId: string) => [...leadKeys.all, "history", submissionId] as const,
  travelerSubs: (travelerId: string) => [...leadKeys.all, "travelerSubs", travelerId] as const,
  stats: (tripId: string) => [...leadKeys.all, "stats", tripId] as const,
}
