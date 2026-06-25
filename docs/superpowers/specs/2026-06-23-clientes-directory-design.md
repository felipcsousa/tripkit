# /clientes — Design Notes

Decision summary for the agency-wide customer directory. For execution
detail see `../plans/2026-06-23-clientes-directory.md`.

## Scope (v1)
Agency-wide customer directory at `/clientes` listing every
`travelers` row scoped by `agency_id`, sorted by `updated_at DESC,
id DESC`. Detail page at `/clientes/[id]` showing identity + contact
actions. Search across `full_name`, `email`, `phone`. Offset/range
pagination with default page size 25.

## Picked feature
Three specialist agents (product / design / engineering) converged on
`/clientes` over `/trips` payment badging and over a due-date widget.
Engineering preferred smaller scope but the product gap was too large.

## Locked design decisions
- Mobile-first stacked cards; desktop table. `CustomerSummary` mirrors
  `TripSummary` (list-row + mobile-card variants).
- Authenticated-area IA: `PageHeader`, `EmptyState`, no emoji, 44×44px+
  touch targets, warm palette, Manrope.
- Status derived server-side from `created_at` + `won_count` +
  `lifetime_revenue_cents`. No client-side recomputation.
- Detail page intentionally does NOT show submissions or payment
  breakdowns in v1 (would mislead with placeholder zeros).

## Architecture decisions
- **Offset/range pagination, not cursor.** Drops hand-composed
  PostgREST boolean grammar; acceptable at v1 scale; `revalidatePath`
  keeps the page fresh on writes.
- **Repository queries `trip_submissions` + `payment_installments`
  directly via Promise.all.** Bypasses the `submission_current_state`
  view so the feature does not depend on an unapplied migration.
- **Cache invalidation by path** via `invalidateSubmissionAffectedPaths`
  in `src/domains/_shared/cache-tags.ts`. Revalidates `/clientes`,
  `/dashboard`, and the trip layout when known.
- **Domain boundary:** app/api routes import from
  `@/domains/travelers/server` (documented server surface). Public
  barrel stays client-safe.
- **Search debounce ownership:** `CustomerSearchInput` is fully
  controlled; debounce lives in `src/hooks/use-debounced-value.ts`
  consumed by the list view before the hook.

## Out of scope (deferred)
- Submissions timeline on detail page.
- Payment breakdown on detail page.
- Cursor pagination (offset is enough at v1 scale).
- `'use cache'` + `cacheTag` adoption (would unlock real
  `revalidateTag` semantics).
