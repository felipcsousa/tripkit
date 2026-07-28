# Security Audit Correction — H2 WITH CHECK default

**Date:** 2026-07-27  
**Status:** Immutable audit (addendum)  
**Supersedes:** finding **H2** only in `docs/audits/2026-07-27-security-audit.md`  
**Does not edit:** the original audit (AGENTS.md: audits are immutable)

---

## Purpose

Correct a technical error in the 2026-07-27 security audit without mutating that document.

---

## Superseded finding

**Original (incorrect) H2** in `docs/audits/2026-07-27-security-audit.md`:

> ### H2 — UPDATE policies sem `WITH CHECK` em tabelas tenant
>
> - Evidence: travelers / trip_groups / form_fields / trip_submissions, lead_notes, agencies update
> - Impact: PostgREST UPDATE pode reassignar `agency_id` / `trip_group_id` / `submission_id` se a row antiga passa no `USING`
> - Severity in top-risks table: **High**

Also treat as superseded any roadmap / threat-model text in that audit that treats “missing WITH CHECK on tenant UPDATEs” as a cross-tenant isolation hole or P1 isolation fix.

**Not superseded:** C1, C2, C3, H1, H3–H9, Medium/Low, or the overall veredito driven by C1.

---

## Correction

### PostgreSQL behavior

For an `UPDATE` RLS policy, if `WITH CHECK` is omitted, PostgreSQL **applies the `USING` expression as `WITH CHECK`**.

Repo-local documentation of the same rule:

- `supabase/migrations/20260615215214_add_agencies_public_branding_and_storage_bucket.sql` (comments on logo UPDATE policies: “PG defaults WITH CHECK to USING”).

### Consequence for TripKit tenant UPDATEs

Policies that only declare `USING (tenant_predicate)` on:

- `travelers`, `trip_groups`, `form_fields`, `trip_submissions` (`20260605194722_create_trip_groups_ecosystem.sql`)
- `lead_notes` UPDATE (`20260707161712_create_lead_notes.sql`)
- `agencies` owner/admin UPDATE (`20260606115730_fix_agency_members_rls_recursion.sql`)

**do not** allow a caller to reassign `agency_id` / `trip_group_id` / `submission_id` to a tenant they are **not** a member of. The new row must still satisfy the same tenant predicate.

Therefore the original H2 **impact statement is false** as a standalone cross-tenant bypass.

### Reclassification

| Field | Corrected value |
| --- | --- |
| Severity | **Low / Info** (clarity & convention), **not High** |
| Category | rls hygiene / defense-in-depth documentation |
| Cross-tenant isolation hole? | **No** (absent a PostgREST test proving otherwise) |

### What remains real nearby

1. **C3 still stands:** `payment_plans` already has explicit `WITH CHECK`, but it only checks `agency_id IN get_my_agency_ids()` and does **not** bind `submission_id` (and related FKs) to that agency. That is a real ownership gap on INSERT/UPDATE — not “missing WITH CHECK”.
2. **Multi-membership residual:** if a user is legitimately (or via **C1**) a member of two agencies, moving a row between *those* agencies can still satisfy a membership-scoped predicate. That is C1 / multi-agency membership design, not the omitted-WITH-CHECK myth.
3. **Explicit WITH CHECK** (payments/storage style) remains a **good convention**: readability + prevents a future author from adding a *weaker* explicit `WITH CHECK` that would override the USING-default behavior. Track as P2 hygiene, not P0/P1 isolation.

---

## Corrected remediation guidance

| Priority | Action |
| --- | --- |
| **Do not** | Treat “add WITH CHECK mirroring USING on all tenant UPDATEs” as a P0/P1 fix for cross-tenant data leakage. |
| **Do** | Keep P0 focused on C1 (drop open `agency_members` INSERT), C2 (public traveler overwrite), C3 (`payment_plans` submission ownership). |
| **Optional P2** | Prefer explicit `USING` + `WITH CHECK` on new/changed policies for clarity (as storage logo policies already do). |
| **Verify** | If anyone re-raises H2 as High, require a failing/passing PostgREST test: member of A only cannot `UPDATE travelers SET agency_id = B`. Expected: **deny** under current defaults. |

---

## How to read the pair of docs

1. Read `docs/audits/2026-07-27-security-audit.md` as the full audit snapshot.
2. When evaluating **H2** or any “UPDATE without WITH CHECK ⇒ reassign tenant keys” claim from that doc, **this addendum wins**.
3. Do not edit the original audit file to inline this correction.

---

## Residual risk statement (unchanged from parent audit)

C1 still fully breaks tenant isolation. Closing C1/C2/C3 remains the critical path. H2’s original High rating must not dilute or reorder that path.
