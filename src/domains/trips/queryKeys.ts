export const tripKeys = {
  all: ["trips"] as const,
  list: (filters?: Record<string, unknown>) =>
    [...tripKeys.all, "list", filters ?? {}] as const,
  detail: (id: string) => [...tripKeys.all, "detail", id] as const,
  fields: (tripId: string) => [...tripKeys.all, "fields", tripId] as const,
  public: (agencySlug: string, tripSlug: string) =>
    [...tripKeys.all, "public", agencySlug, tripSlug] as const,
}
