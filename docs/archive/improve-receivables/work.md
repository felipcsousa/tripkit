# improve-receivables — execution journal

## Scope
Fix functional bugs BUG-001..004 and clarify UX copy confusions on `/receivables`.
Using impeccable (clarify + harden + product register) + TDD.

## Decisions
- BUG-002: won-without-plan alert is independent of table search (product intent from dogfood).
- BUG-001: harden Dialog centering (`inset-0 m-auto h-fit`) so transform/left conflicts cannot reintroduce the off-screen modal; MarkAsPaid stays on ResponsiveConfirm.
- Point 7: promote Agência into desktop sidebar nav so mobile bottom-nav is not a surprise entry.
- Header "Criar plano" was already `hidePrimaryAction` — no change needed.
- Payment dialog keeps Pix/full/today fixed but labels them explicitly as fixed for this version.

## Done
- Dialog centering fix + regression tests
- Won-without-plan: no search filter; plain-language copy
- Search clear button + empty-state "Limpar busca e filtros"
- Client/trip links + plan context on desktop table
- Hero/overdue microcopy
- Sidebar Agência nav item
- Spec locked (grill-me): docs/superpowers/specs/2026-07-10-receivables-high-impact-gaps-design.md
- Implementation plan: feature-work/improve-receivables/plan.md (Tasks 1–7)

## Thermonuclear follow-up (post-OpenCode review)
Resolved before PR:
- C1: `civilMonthBoundsInTimeZone` with noon-UTC month end
- C2/I3: `hasReceivablesWork` ignores paid-only; simplified work state
- C3: RPC `list_won_submissions_without_active_plan` (migration committed; apply via `supabase db push`)
- I1: archived_at gate + idempotent already-paid
- I2: overdue list limit 50 + light full totals query
- I4/I5: trim empty kinds; drop panel `query?`
- Hero copy extracted + tests
- Dialog blast radius: only consumer is `ResponsiveConfirm` (no other DialogContent call sites)

## Uncommitted (prior polish, outside high-impact plan)
- (shipped in 2aab887)

## Task 3 (A1-cobrança data) — 2026-07-09
- Parallel load: global overdue + pending month + paid_at month + L1 panel
- `selectPaidInstallmentsForAgencyInMonth` with SP fixed -03:00 bounds
- Collection = merge(overdue ∪ pendingMonth) sorted overdue-first then due_date ASC
- KPIs from merge(collection, paidMonth); workState uses real paidThisMonthCount
- List props: `collection` + `paidThisMonth` (paid unused until Task 4 chips)
- Commit: ea0d3ff

