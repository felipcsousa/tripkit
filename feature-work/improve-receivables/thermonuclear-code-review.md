# Thermonuclear Code Review — `improve-receivables`

**Branch:** `felipcsousa/improve-receivables` vs `origin/main`
**Range:** `git log origin/main..HEAD` — commits `7d703b7` through `84ad908`
**Diff stat:** `32 files changed, +2309 / -331`
**Reviewer:** thermonuclear code quality review (abstraction, blast radius, dead code, spec fidelity)

---

## 1. Executive Summary

**Verdict: BLOCK.**

The branch delivers most of the spec surfaces (`A1` chips, global overdue, month pending, paid-this-month, mark-as-paid refresh, dialog centering, plan polish) but ships three semantic defects that break spec behavior on realistic input:

1. A timezone off-by-one drops month-end due/paid rows in `America/Sao_Paulo` — silent data loss for the default "A cobrar" view.
2. The global empty state `(E1)` is gated on `paidThisMonthCount`, so an agency that only has paid-this-month rows sees the list shell with no rows instead of the global empty — violates the spec's "global empty depends only on overdue / pending-this-month / won-without-plan" rule and buries the primary CTA.
3. `L1` filters active plans with a client-built `.not("id","in", ...)` URL list. The code itself documents this as a hard ceiling; the spec calls for a server-side anti-join before `LIMIT`. Functionally fine today, structurally wrong.

Plus one race-condition risk (archive vs. mark-paid) and three meaningful dead-code/abstraction issues that should be removed in the same PR rather than carried forward.

Decision: **ship-with-fixes** is unreachable without addressing at least findings **C1**, **C2**, and the L1 architectural note (**C3**). Therefore this branch must not merge to `main` in its current form.

---

## 2. Critical Findings (must fix)

### C1 — Month-end date calculation excludes the last local day in `America/Sao_Paulo`

- **Where:** `src/app/(app)/receivables/page.tsx` lines 60–79.
- **What:** `monthEnd` is computed as `formatLocalDate(new Date(Date.UTC(year, month, 0)), APP_TIME_ZONE)`. `Date.UTC(year, month, 0)` is UTC midnight on the last day of `month-1`; in `America/Sao_Paulo` (UTC−03:00), that instant formats to the previous local date. Any installment due on the **last day of the month** is excluded from both `pendingThisMonth` and from the `paid_at` slice.
- **Impact:** Default "A cobrar" chip on the last day of the month is empty; rows must wait until the next day. Silent data loss.
- **Spec:** violates data model lines 71–79 and the testing matrix (lines 208–210) covering month-end and leap-February.
- **Fix:**
  - Compute `monthEnd` as a date-only string directly (e.g., last day of `(month - 1)` formatted in `APP_TIME_ZONE`), or
  - Anchor at noon UTC before formatting: `new Date(Date.UTC(year, month, 0, 12))`.
- **Tests:** add regression for last day of São Paulo month and `2024-02-29`.

### C2 — Global empty state `(E1)` treats "paid this month" as work

- **Where:** `src/app/(app)/receivables/_components/receivables-work-state.ts` lines 6–16 in conjunction with `src/app/(app)/receivables/page.tsx` lines 113–168.
- **What:** `hasWork` consumes `paidThisMonthCount` alongside overdue / pending-this-month / won-without-plan. When the default "A cobrar" chip is selected and the agency has only paid rows this month, the renderer mounts `ReceivablesList` (an empty list shell with filter UI) instead of the global empty CTA.
- **Spec lines 49–52, 116–122:** the global empty depends only on `overdue == 0 && pendingThisMonth == 0 && won-without-plan == 0` (i.e., `pendingWonLeads.length === 0`); `paidThisMonthCount` is part of the **secondary history** section, not the empty-gate.
- **Fix:** drop `paidThisMonthCount` from `hasWork`. If "paid this month" is desired in the no-work state, render a secondary `Pagos deste mês: N` strip below the CTA, not as a work signal.

### C3 — `L1` anti-join is a client-built `IN` list, not a server-side anti-join

- **Where:** `src/domains/payments/repositories/payment-plans.ts` lines 82–128.
- **What:** fetches **all** active plan `submission_id`s agency-wide, inlines them into `not("id","in", (...))`, and applies `LIMIT`. The comment at lines 89–90 explicitly notes the ceiling.
- **Risk:** URL length, PostgREST parsing failure, every call full-scans plans and rebuilds the same string. Fails open differently as the agency grows.
- **Spec lines 167–174:** "SQL anti-join before `LIMIT`" — a server-side `NOT EXISTS` (RPC or view) scoped by `agency_id`, with a parameterized limit.
- **Fix:** create `public.rpc_won_without_plan_ids(agency_id uuid, max_rows int)` (or a view) returning `submission_id`. Repository calls it, then hydrates from the existing select; the heavy work happens in Postgres.

---

## 3. Important Findings (should fix)

### I1 — Mark-as-paid does not verify the parent plan is still active

- **Where:** `src/domains/payments/repositories/payment-installments.ts` lines 117–172; `src/domains/payments/actions.ts` lines 62–64.
- **What:** the read gate verifies `agency_id` ownership and `status = pending` but does not verify the parent plan's `archived_at IS NULL`. Read-then-update semantics.
- **Risk:** an archived plan's pending installment can still be marked paid; concurrent archive+pay interleavings can lose updates silently.
- **Spec line 142:** "prefer ensuring the parent plan is not archived when cheap" — i.e., on the same update path.
- **Fix (in order of strength):**
  1. RPC that locks the installment + parent plan and refuses update if the plan is archived.
  2. Minimum bar: add `archived_at IS NULL` to the read gate; on zero-row update, distinguish `archived` from `not_pending` in the returned error so the UI surfaces a real reason instead of a generic conflict.
- **Side note:** zero-row updates currently become `PaymentConflictError` and the action maps that to a static conflict string; there is no idempotent already-paid success path. If desired, put the re-read in the repository so the action remains a thin mapper.

### I2 — Global overdue slice is unbounded

- **Where:** `src/app/(app)/receivables/page.tsx` lines 71–83 → `src/domains/payments/repositories/payment-installments.ts` lines 15–50.
- **What:** `selectInstallmentsForAgency({ status: "overdue" })` returns every overdue row for the agency with no date window or limit. `router.refresh()` (post mark-as-paid) re-runs it on every RSC navigation.
- **Spec compliance:** matches current spec.
- **Why it matters:** RSC payload size + N+1 risk on mature agencies; the global overdue list is the most likely place for payload bloat.
- **Recommendation:** bound the overdue list (e.g., top 50 by due date, "View all overdue" CTA below the list). Separate `count_overdue` for the chip / header badge.

### I3 — `resolveReceivablesWorkState` is an over-modeled dead abstraction

- **Where:** `src/app/(app)/receivables/_components/receivables-work-state.ts` (whole file); `src/app/(app)/receivables/page.tsx` lines 155–168.
- **What:** the module returns `{ showPanel, noWork, panelOnly, list }`, but the renderer only branches on `noWork`. The `showPanel` ternary passes `[]` exactly when `pendingWonLeads.length === 0`, so `panelOnly` is dead. The `list` branch is the fall-through of `else`.
- **Fix:** delete the module. After fixing **C2**, replace the call site with a direct `hasWork: boolean` (or a small inline derivation). Remove its test file too — there is only one consumer.

### I4 — `ReceivablesEmpty` exposes dead variants

- **Where:** `src/app/(app)/receivables/_components/receivables-empty.tsx` lines 6–17 and 48–65.
- **What:** the component still types `variant: "no-data" | "no-results" | "no-work"` and a now-unused `onClearFilters` prop. Active call sites use only `no-work` and `queue-empty-with-panel`; the filtered empty is rendered inline in `receivables-list.tsx`, not as a `ReceivablesEmpty` variant.
- **Fix:** trim to the variants actually rendered. If a filtered-empty exists separately, consolidate it intentionally (single variant, optional `action` slot) or keep it inline. Do not keep prop surface for callers that no longer exist.

### I5 — `WonWithoutPlanPanel` carries a deprecated `query?` prop

- **Where:** `src/app/(app)/receivables/_components/won-without-plan-panel.tsx` lines 10–17.
- **What:** the panel types a `query` prop. The only call site passing `query` is in the test file — real call sites pass hydrated data directly.
- **Fix:** delete the prop, remove the test field, drop any dead typing in `index.ts` re-exports.

---

## 4. Nits / Suggestions

- **Dialog global primitive blast radius.** `src/components/ui/dialog.tsx` lines 53–64 changes every `DialogContent` to `inset-0 m-auto max-h-… overflow-y-auto`. Tests assert Tailwind class strings, not viewport geometry — meaning the assertions will silently absorb future drift. Audit every `<DialogContent>` consumer for layout regressions (receivables flow at minimum) and replace class-string tests with geometry- or computed-style assertions.
- **Hero copy / pluralization inline.** `src/app/(app)/receivables/page.tsx` lines 90–111 build the title and subtitle with inline ternaries on three counts. Extract to `receivables/hero-copy.ts` (or a `view-model`) so plural rules and "A cobrar" default language are testable in isolation.
- **Mark-as-paid idempotency.** `payment-installments.ts` lines 155–172 currently treats any zero-row update as a conflict and `actions.ts` lines 62–64 does not re-read on conflict — so a double-click after success surfaces a generic conflict to the user. Make this single-source: the repository alone re-reads after a zero-row update and returns success if the final state is already `paid`, while keeping `conflict` reserved for `canceled` / archived-plan / missing rows. The action layer then just maps `already_paid` to a localized success. Avoids divergent idempotency rules.

---

## 5. Spec Compliance Checklist

| Spec area | Status | Evidence / Note |
|---|---|---|
| `E1` global empty state | **Partial / failing** — paid-only no-work bug | C2 |
| Panel with empty collection | **Pass** | `won-without-plan-panel.tsx` mounts when `collection === 0 && hasWonWithoutPlan` |
| `L1` won-without-plan filter | **Partial / failing** at scale | C3 — semantics OK at small N, structural target is server-side anti-join |
| Collection desk slices (overdue / pending / paid) | **Partial** — month-end bug | C1 — `pendingThisMonth` and `paid_at` slice drop last day in `America/Sao_Paulo` |
| Global overdue | **Pass** but unbounded | I2 |
| `A1` cobrança chips (A cobrar default, Pagos separate) | **Pass** | `receivables-list.tsx` lines 55–83, plus toolbar labels |
| Pay guard + conflict error sanitization | **Pass** on the surface | I1 — needs archived-plan hardening to fully meet spec line 142 |
| `router.refresh()` after mark-as-paid | **Pass** | `mark-as-paid-trigger.tsx` lines 42–52 |
| Dialog global centering | **Pass with risk** | dialog.tsx 53–64 — wide blast radius, tests rely on classes (Nits) |
| Row links / search independence / copy / sidebar Agência | **Pass** | per design polish commit `2aab887` |

---

## 6. Test Gaps

1. **Last-day-of-month (São Paulo) regression.** Add a test where a due row has `due_date` equal to the last local day of the current month in `America/Sao_Paulo`. Verify it appears in `pendingThisMonth` and in `selectPaidInstallmentsForAgencyInMonth`. Add a `2024-02-29` leap-February variant.
2. **`E1` paid-only scenario.** With `overdue = 0`, `pendingThisMonth = 0`, `hasWonWithoutPlan = false`, `paidThisMonthCount > 0`: expect the global empty state, not `ReceivablesList`. Cover both with-chip-selected and without.
3. **Server-side anti-join.** Mock-mode test that calls `selectWonSubmissionsWithoutActivePlan` (or its replacement RPC, e.g. `rpc_won_without_plan_ids`) and asserts the repository does **not** build a `.not("id","in", …)` URL when the active-plan list exceeds the documented ceiling — i.e., asserts the RPC is invoked instead of the inlined `IN` list.
4. **Archived-plan vs mark-as-paid race.** With a plan marked `archived_at` between read and update, expect `payment_installments.updatePaid` to return a distinct "archived" error, not a generic conflict, and not to flip the row.
5. **Geometry-based dialog centering.** At least one rendered-Dialog test asserting that `DialogContent` is vertically centered in the viewport (or at least that `top + height/2` is near the viewport midpoint), not a `class`-string match.

---

## 7. Recommended Next Actions

1. **Fix `C1` and `C2` first.** Both are spec-defined semantic regressions with low blast radius. Land in the same PR, each with its regression test.
2. **Replace `L1` with a server-side anti-join (C3).** New RPC `rpc_won_without_plan_ids(agency_id uuid, max_rows int)` (or a parameterized view); repository delegates. Add a regression test that proves the active-plans list is no longer shipped via query string.
3. **Harden mark-as-paid archived-plan race (I1).** Either tighten inside the existing update path with `archived_at IS NULL` and a re-read branch, or wrap in a transactional RPC. Prefer the RPC; minimum bar is the read-gate tightening.
4. **Delete dead abstractions (I3, I4, I5).** `receivables-work-state.ts`, its test, unused `ReceivablesEmpty` variants/props, `WonWithoutPlanPanel.query?`. Do **after** semantic fixes so we know the surviving surface.
5. **Add missing tests (Section 6) and run the full gate.** `npm run lint`, `npm run test`, `npm run build`. After merge to `main`, run `npm run test:coverage` to confirm the new branches don't pull coverage under threshold.

---

**Reviewer artifacts:** no code changed by review. Source artifacts referenced are at the paths/line ranges shown above against `felipcsousa/improve-receivables` `@ 7d703b7`.
