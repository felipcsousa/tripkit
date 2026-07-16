# Customer next-action loop — execution journal

## What shipped (task 1 → 6)

- **2026-07-16 — Task 1** — `feat(travelers): derive customer next action` (`122e630`)
  - New pure `src/domains/travelers/services/customer-next-action.ts` exports `deriveCustomerNextAction`, `pickNewestWonWithoutActivePlan`, `pickFollowUpSubmission`, `CustomerNextActionKind`, `CustomerNextAction`, `CustomerNextActionInput`.
  - Priority `collect > create_plan > follow_up > null` is locked inside the function; amounts formatted with `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })`; hrefs URL-encoded via template literals.
  - 14-day staleness boundary is strict (`> 14`); `vip` never triggers follow-up for staleness; missing/invalid activity dates are treated as non-stale.
  - 9-test unit spec pins every priority, label, href, date-boundary, and no-target case.

- **2026-07-16 — Task 2** — `feat(travelers): load next-action targets on customer detail` (`91cc78a`)
  - `loadCustomerFullDetail` now calls `selectSubmissionIdsWithActivePlan(wonIds, agencyId)` (existing payments repo, **no new RPC/migration**) and selects `wonWithoutPlan` and `followUp` targets before the `FETCH_LIMIT + 1` slice so the latest routable target is never lost.
  - `CustomerDetail360` extended with `wonWithoutPlan` and `followUp: { submissionId, tripGroupId } | null`. Targets are intentionally narrow — full submission rows are not passed to the client view model.
  - 5 new test fixtures assert: newest-won ID in active-plan set falls back to older won; no-won rows still call the repo with `[]`; latest fallback picks the latest submission when no non-terminal exists.

- **2026-07-16 — Task 3** — `feat(customers): next-action block on customer 360` (`24eaf85`)
  - New `CustomerNextActionBlock` reads only `model.nextAction`; one primary CTA rendered via `Button render={<Link href={...} />}`.
  - For `kind === "collect"` the desktop `PageHeader` WhatsApp is **omitted** from `primaryAction`; the existing sticky mobile secondary WhatsApp remains.
  - `CustomerInsightBanner` and its test deleted in the same commit; no parallel banner ships.

- **2026-07-16 — Task 4** — `feat(receivables): honor traveler query filter` (`7a28ffa`)
  - `selectInstallmentsForAgency({ travelerId })` filters via embedded `payment_plans!inner(traveler_id)`; same for `selectPaidInstallmentsForAgencyInMonth`.
  - Server page parses `searchParams.traveler` (case-insensitive UUID guard) and loads the chip name via `selectCustomerDetailById(travelerId, agencyId)`. Invalid/repeated/empty values fall back to global behavior.
  - When `travelerId` is active, `overdueTotals` is computed by single-pass count + sum on the **filtered** overdue rows (the global `selectOverdueTotalsForAgency` RPC is intentionally bypassed — it cannot scope to a traveler without a new RPC/migration).
  - `selectWonSubmissionsWithoutActivePlan` results are post-filtered by `traveler_id` when active.
  - New `TravelerFilterChip` preserves `period` on clear; honest `filtered-empty` copy in `ReceivablesEmpty`.
  - 17 new page-integration tests cover valid/invalid traveler, filtered totals, panel scoping, and chip clear href.

- **2026-07-16 — Task 4 followup** — `fix(receivables): resolve traveler name via domain server surface` (`f4aae3c`)
  - Chip name lookup uses the domain's `@/domains/travelers/server` rather than the page importing a payments-side helper. Server boundary stays clean.

- **2026-07-16 — Task 5** — `fix(customers): clarify interest labels and map copy` (`50319e4`)
  - Directory columns `Inscrições` / `Última atividade`; mobile card `N inscrição(ões)` with singular; trips panel `Viagens de interesse` (unique trip groups derived from submission records, not bare `Viagens`).
  - `/travelers` PageHeader teaches the map: `{N} pessoas · Histórico e pendências por pessoa. Cobrança do dia em Recebíveis.`

- **2026-07-16 — Task 6** — Verification (`1c7cf91` + this journal)
  - `1c7cf91` `chore(receivables): drop unused vi import from empty tests` (only fix shipped during verification).

## Verification (Task 6)

| Command | Result |
|---|---|
| `npm run test` | 2525/2525 tests pass (291 files, 22.28s) |
| `npx tsc --noEmit` | exit 0, no output |
| `npx eslint` on touched areas | 0 errors, 0 new warnings this cycle |
| `npm run build` | Compiled successfully in 2.5s; 30 static pages; `/receivables` (dynamic `searchParams`), `/travelers`, `/travelers/[id]` all build |

Pre-existing warnings not introduced by this cycle (out of scope for fix):
- `src/components/customers/__tests__/customer-list-skeleton.test.tsx` — unused `screen` import (from PR #20).

## Scope cuts deliberately not made

- No new RPC or migration.
- No payment action, plan action, lead-status action, notes editor, bulk operations, or WhatsApp composer on Customer 360. The fiche remains read-only operational context.
- "Voltar para Clientes" link on 360 — **out of scope per plan decision §7 (YAGNI)**.
- `selectOverdueTotalsForAgency` was not changed; the page derives filtered totals on the JS side (the only honest way without a new RPC).

## Remaining manual dogfood (not done in this session — agent-browser/.dogfood credentials not supplied)

Must be exercised on the merged PR with the normal `.dogfood/auth-state.json` and `.dogfood/credentials.env`:

- [ ] `/travelers` shows the new PageHeader description pointing to `Recebíveis`.
- [ ] Customer 360 overdue: exactly one terracota `collect` block, `Cobrar R$ X` (or `Cobrar no Recebíveis` when amount is zero), no competing desktop WhatsApp primary, mobile sticky WhatsApp remains.
- [ ] Collect CTA lands on `/receivables?traveler=<uuid>` showing only that traveler's installments, filtered hero numbers, and the `Filtrando por ...` chip with a clear link preserving `period`.
- [ ] Clearing the chip returns to `/receivables` and the global queue.
- [ ] Customer with newest won submission lacking a plan → `Criar plano de pagamento` opens the trip submissions drawer with `?submission=<uuid>`; no plan mutation appears on Customer 360.
- [ ] New/stale customer → `Continuar atendimento` opens the latest non-terminal submission; latest-submission fallback fires when only terminal rows exist.
- [ ] Customer with no signal: no operational next-action CTA, read-only panels still render.
- [ ] Directory shows `Inscrições` / `Última atividade`; mobile uses `1 inscrição` / `N inscrições`; the trip-group detail panel reads `Viagens de interesse` with `1 viagem` / `N viagens`; no surface mislabels a submission count as bare `Viagens` or unqualified `Interesses`.
- [ ] Customer 360 introduces zero mutations (no pay, plan, status, notes, bulk, WhatsApp composer).

Dogfood report (Tier 2) goes to `feature-work/customer-next-action-loop/dogfood-<YYYY-MM-DD>.md` after the run.

## Critique polish pass (2026-07-16)

9 follow-up commits tighten the surface area shipped in Tasks 1–6:

- `197b791` fix(ui): drop side-stripe from InsightCallout — callout stripe
- `3b03192` fix(customers): distill payments KPIs during collect next-action — distill KPIs
- `b8bd006` fix(customers): rename submissions panel to Inscrições — Inscrições
- `e37dbb7` fix(customers): add clear control to client search — search clear
- `ad40e50` feat(travelers): derive em-viagem from active won trip dates — em-viagem
- `c3c4aba` fix(customers): complete three-door map copy on clientes — map copy
- `2e53bc8` fix(receivables): format zero hero amounts via formatBRLFromCents — format zero
- `20f8eb4` fix(customers): rebalance soft next-action inline with body copy — soft CTA
- `95d5b5b` test: align remaining border assertions with stripe-less callout — test alignment
