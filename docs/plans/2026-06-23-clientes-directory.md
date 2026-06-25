# /clientes — Implementation Summary

## Scope (v1)
- Agency-wide customer directory at `/clientes` listing every `travelers` row
  scoped by `agency_id`, sorted by `updated_at DESC, id DESC`.
- Detail page at `/clientes/[id]` showing identity + contact actions (email,
  call, WhatsApp deep link).
- Search across `full_name`, `email`, `phone` via PostgREST `.or()` with
  LIKE-special escaping (`%`, `_`, `,`).
- Offset/range pagination with a default page size of 25, max 100.

## Key decisions

1. **Offset/range pagination (not cursor).** Drops the hand-composed
   PostgREST boolean grammar that would have been needed to AND search with
   a `(updated_at, id)` cursor. Acceptable trade-off for an agency-scoped
   directory; `revalidatePath` keeps the page fresh on writes.
2. **Server-side aggregates only.** Submission count, won count, lifetime
   revenue, and last activity are computed in `selectTravelerAggregatesByAgency`
   via two parallel PostgREST queries (`trip_submissions` + `payment_installments`).
   The detail page intentionally does **not** show submissions or payment
   breakdowns in v1 — those would mislead with placeholder zeros.
3. **Status derived server-side** from `created_at` + `won_count` +
   `lifetime_revenue_cents`. No client-side recomputation.
4. **Cache invalidation by path, not by tag.** Submission writes call
   `invalidateSubmissionAffectedPaths({ tripId? })` which revalidates
   `/clientes` and `/dashboard` layouts (plus the trip layout when known).
   Tag-based invalidation was deferred because no `'use cache'` directive
   currently emits the metric/dashboard tags — adding tags would be a
   no-op until the loaders are tagged too.
5. **Domain boundary.** App/API routes import from
   `@/domains/travelers/server` (the documented server surface). The barrel
   stays client-safe.
6. **Search input owns raw state.** The input is uncontrolled with respect
   to the debounced query value; debounce is applied inside the component
   before calling `onDebouncedChange`. The hook consumes the debounced
   value.

## Touch points
- `src/domains/travelers/{schemas,services,repositories,queryKeys,customer-status,server}.ts`
- `src/domains/_shared/cache-tags.ts` (consolidated `invalidateAgencyCaches`)
- `src/components/customers/*` (`CustomerSummary` with list-row + mobile-card
  variants, mirrors `TripSummary`)
- `src/views/clientes/{list,detail}/*`
- `src/app/(app)/clientes/{page.tsx,[id]/page.tsx,loading.tsx}`
- `src/app/api/clientes/route.ts`
- `src/components/layouts/{bottom-navigation,sidebar}.tsx` (5th nav item)
- `src/domains/{leads,payments}/actions.ts` (cache invalidation wiring)
- `supabase/migrations/20260623120000_add_traveler_id_to_submission_current_state.sql`
  (forward-compatible view extension; runtime does not depend on it)

## Out of scope (deferred)
- Submissions timeline on the detail page (requires a typed query the
  service does not yet produce).
- Payment breakdown on the detail page.
- Cursor pagination (offset is enough at v1 scale).
- `'use cache'` + `cacheTag` adoption (would unlock real
  `revalidateTag(customersTagForAgency(...))` semantics).
