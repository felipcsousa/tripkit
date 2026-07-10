**Status:** Locked (post-grill-me)

# Receivables — high-impact gaps (mesa de cobrança)

**Date:** 2026-07-10  
**Branch / cycle:** `felipcsousa/improve-receivables`  
**Surface:** `/receivables`  
**Related analysis:** corner-case exploration (domain KPIs, UI composition, pay action, won-without-plan pipeline)

## Problem

`/receivables` mixes three operator intents under one month-scoped installment query:

1. Cash this month (“a receber / recebido”)
2. Collection (“who is overdue now”)
3. Close the sale (“won, no payment plan”)

That produces high-impact failures:

| Gap | Symptom |
| --- | --- |
| KPI / list scope | “Em atraso” and table only include installments with `due_date` in the current month — May overdue disappears in July |
| “Recebido este mês” | Paid rows only enter the feed if `due_date` is also this month — wrong vs `paid_at` |
| Empty composition | `if (receivables.length === 0)` renders only empty state and **hides** won-without-plan panel |
| Won-without-plan query | Limit 50 on won submissions **before** subtracting active plans — false negatives at scale |
| Mark as paid | Server updates without `status = pending`; RSC list can stay stale without client refresh |

## Goals

- Operator opens `/receivables` and in &lt;10s sees **what needs action** and can act (register payment / create plan).
- Hero numbers and list are **honest** relative to each other.
- Empty states only mean “no work,” not “no rows in a narrow query.”
- Pay is safe under double-submit / second tab and the list updates after success.

## Non-goals

- Tabs “A cobrar | Recebidos”
- Wiring period selector (`?period=`)
- Partial payments, backdated `paidAt`, method picker
- Count of won-without-plan beyond the 50-cap (L3)
- Accent-insensitive search
- Full agency-wide paid history outside current month

## Locked decisions (grill-me)

| ID | Choice | Meaning |
| --- | --- | --- |
| Purpose | **A** | Operational collection desk, not pure calendar extract |
| List | **A1-cobrança** | Default list = global overdue ∪ pending due this month; **Pagos** only on chip |
| Empty | **E1** | Global empty only when zero overdue, zero pending-this-month, and zero won-without-plan |
| Pay | **P1** | Server guard `status = pending` + `router.refresh()` after success |
| Panel query | **L1** | Anti-join (no active plan) **then** `LIMIT 50` |

**Rejected:** A1-full (paid mixed into default “Todos”), tabs, pay UI-only fix (P2), raise-limit-only (L2).

## Operator mental model

```
Open /receivables
  → Hero: cash this month / open overdue / received this month
  → If won without plan: terracota alert + "Criar plano"
  → Default list: collection queue (who to charge / mark paid)
  → Chip "Pagos": reconcile what already landed this month
  → Empty only when there is truly nothing to do
```

**One editorial weight:** the collection queue. Hero contextualizes; panel is an operational interrupt; paid is a secondary intent.

## Data model (page load)

Timezone for “this month” and `paid_at` month: **`APP_TIME_ZONE` (`America/Sao_Paulo`)**, consistent with existing hero month bounds.

| Slice | Rule |
| --- | --- |
| Pending this month | `effective_status = pending` AND `due_date` ∈ current month |
| Overdue (global) | `effective_status = overdue` — **no** month filter on `due_date` |
| Paid this month | `effective_status = paid` (or status paid) AND `paid_at` local date ∈ current month — **independent** of `due_date` |
| Default list dataset | Overdue ∪ pending this month |
| Chip “Pagos” dataset | Paid this month only |
| Chip “Pendentes” / “Vencidos” | Filters over the **collection** dataset (not paid) |
| Chip default label | Prefer **“A cobrar”** over “Todos” (avoids implying paid are included) |
| Won without plan | Won submissions for agency with **no** plan where `archived_at IS NULL`; order `submitted_at DESC`; limit 50 **after** anti-join |

### KPI mapping

| Hero | Source |
| --- | --- |
| A receber este mês | Sum/count of pending this month |
| Em atraso | Sum/count of global overdue |
| Recebido este mês | Sum of paid amounts for paid-this-month (`paid_amount_cents` / full amount per existing domain rules) |

Hero context line should stay concrete, e.g. `2 previstos · 3 em atraso (R$ …)`. Optional overdue subcopy: make cross-month explicit when any overdue `due_date` is outside current month (e.g. “inclui meses anteriores”) — implement if cheap; not a blocker.

### Repository / query direction

Replace “single select with `due_date` between monthStart and monthEnd” as the sole feed.

Acceptable implementations (pick one in plan phase, same contract):

1. **One query with OR predicates** (overdue any date) ∪ (pending in month) ∪ (paid with paid_at in month when loading pagos/KPIs), or  
2. **Parallel selects** merged in the page/loader (clearer SQL, easy to test).

`computeKpis` must receive sets that match the table above (do not recompute “overdue” from a month-only array).

**Default sort (collection list):** overdue first (`due_date` ASC), then pending (`due_date` ASC).

## UX composition (E1)

### Always (with agency)

- `PageHeader`
- `ReceivablesHero` (honest zeros allowed)

### Conditional

| Condition | UI |
| --- | --- |
| `pendingWonLeads.length > 0` | `WonWithoutPlanPanel` (independent of list emptiness and of search) |
| Collection queue non-empty | Toolbar + list/cards (default **A cobrar**) |
| Collection empty, only won-without-plan | Panel + **list empty** copy: no chargeable installments now; point to panel CTAs |
| Chip Pagos selected, has rows | Paid list for the month |
| No overdue, no pending-this-month, no won-without-plan | **E1 global empty** — “nothing to charge and no clients waiting for a plan” (onboarding tone if agency never had plans; calm tone if system in use) |

### Forbidden pattern

```text
if (monthInstallments.length === 0) return <ReceivablesEmpty />
// ← must not swallow panel or global overdue
```

### Search / filters

- Search continues to filter the **currently loaded list mode** only.
- Won-without-plan panel **never** filters by search (already fixed; keep).
- Empty filtered state keeps “Limpar busca e filtros.”

## Pay (P1)

### Server

- `updateInstallmentAsPaid` (or equivalent) must only update rows that are still **`status = 'pending'`** (DB status; overdue installments remain `pending` in DB with `effective_status = overdue`).
- Prefer also ensuring parent plan is not archived when cheap.
- Zero rows after gated update → domain error mapped to a **static** PT string, e.g.  
  `Não foi possível registrar. A parcela pode já ter sido paga ou cancelada.`  
  Do not leak whether the id exists cross-tenant (keep not-found mapping for true missing/other-agency reads).

### Client

- On `{ ok: true }`: success toast, close dialog, **`router.refresh()`** (in addition to existing `revalidatePath`).
- Keep `isPending` disable on confirm.

### UX outcome

- Success: row leaves **A cobrar** after refresh (now paid).
- Double-tab re-pay: error toast, no silent overwrite of `paid_at`.

## Won-without-plan query (L1)

### Current bug

```text
SELECT won LIMIT 50
MINUS submission_ids that have active plans
→ if the 50 newest won all have plans, older unplanned won never appear
```

### Target

```text
SELECT won submissions for agency
WHERE NOT EXISTS (active plan for submission)
ORDER BY submitted_at DESC
LIMIT 50
```

UI: show 5, “Ver todos” expands within the fetched set. Headline uses `pendingLeads.length` (capped at 50). Do not claim unbounded agency total in copy.

## Implementation plan (phased)

### Phase 1 — Composition (gap: empty hides panel)

- Decouple panel mounting from “has month installments.”
- Implement E1 branching and list-only empty copy when only won-without-plan work exists.
- Tests: panel visible with empty collection queue; E1 empty when no work.

### Phase 2 — Panel query (L1)

- Fix `selectWonSubmissionsWithoutActivePlan` (or SQL/RPC) to filter then limit.
- Test: 50 planned newest + 1 older unplanned → unplanned returned.

### Phase 3 — Dataset / KPIs / list (A + A1-cobrança)

- Loader + KPI + toolbar counts + default chip semantics.
- Rename default chip to **A cobrar** (or equivalent PT).
- Tests: cross-month overdue; paid-this-month with old due_date; default list excludes paid.

### Phase 4 — Pay (P1)

- Repository/action guard + client refresh.
- Tests: reject paid/canceled update; trigger calls refresh on success.

**Suggested order:** 1 → 2 → 3 → 4 (4 can parallelize with 3).

## Testing matrix (minimum)

| Scenario | Expect |
| --- | --- |
| May overdue, viewing July | Hero overdue &gt; 0; row in default list |
| Paid in July, due May | Hero received counts it; only under chip Pagos |
| Pending due July | In a receber + default list |
| Won without plan, no installments in queue | Panel visible; not global empty |
| No work at all | E1 empty |
| Mark paid success | Refresh; row leaves A cobrar |
| Mark paid when already paid | Static error; no metadata overwrite |
| 50 active-plan won + 1 old unplanned | Panel includes the unplanned lead |

## Risks / follow-ups

| Risk | Mitigation |
| --- | --- |
| Larger default query (global overdue) | Index on status/due_date already via view; monitor; archive filter stays |
| Postgres `current_date` vs SP for overdue | Separate hardening; out of scope unless dogfood shows edge bugs |
| Cap 50 on panel | Document; L3 count later if agencies exceed |
| RSC refresh latency | P1 refresh is enough; optimistic remove is non-goal |

## Success criteria

1. Operator with only cross-month overdue still sees money and rows under **Em atraso / A cobrar**.  
2. Operator with only won-without-plan work still sees the panel and a useful list empty.  
3. “Recebido este mês” matches chip **Pagos**, not due-date coincidence.  
4. Re-pay does not silently rewrite payment metadata.  
5. After mark paid, list reflects paid without full page navigation.

## References

- `PRODUCT.md` — operator profile, &lt;10s action, concrete voice  
- `src/app/(app)/receivables/page.tsx` — current month-only load + empty branch  
- `src/domains/payments/services/payments.ts` — `computeKpis`  
- `src/domains/payments/repositories/payment-plans.ts` — won-without-plan select  
- `src/domains/payments/repositories/payment-installments.ts` — pay update  
- `src/app/(app)/receivables/_components/mark-as-paid-trigger.tsx` — client pay UX  
