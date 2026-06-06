export const tripKeys = {
  all: ["trips"] as const,
  lists: () => [...tripKeys.all, "list"] as const,
  list: (filters?: Record<string, unknown>) =>
    [...tripKeys.all, "list", filters ?? {}] as const,
  details: () => [...tripKeys.all, "detail"] as const,
  detail: (id: string) => [...tripKeys.all, "detail", id] as const,
  fieldsAll: (tripId: string) => [...tripKeys.all, "fields", tripId] as const,
  fields: (tripId: string) => [...tripKeys.all, "fields", tripId] as const,
  publicAll: (agencySlug: string) =>
    [...tripKeys.all, "public", agencySlug] as const,
  public: (agencySlug: string, tripSlug: string) =>
    [...tripKeys.all, "public", agencySlug, tripSlug] as const,
}
