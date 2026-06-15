# 2026-06-11-form-builder-polish-2 — Design

**Status:** design approved (brainstorm with 2 specialists, user-approved scope)
**Branch:** `feat/form-builder-public-refinement` (same as polish 1; 1 PR with 3 commits)
**Authors:** Felipe Sousa

## Context

Polish 1 (commits `dd7e882..432162a`) cleaned up the form-builder + public-form, but a screenshot review revealed 6 issues that slipped through, and a design-system audit revealed 3 additional reusable patterns from polish 1 that should be promoted.

This is polish 2: **9 atomic changes in 1 PR, 3 commits, all low-risk.**

## Goal

Apply 6 visual/UX issues found via screenshot + 3 design-system promotions identified by audit, all in one PR.

## Scope

### Commit 1 — Visual fixes in the field editor (4 changes)

- **2.1: Sheet title** rename `Editar campo` → `Editar: {label}` (fallback to `TYPE_LABEL[field.type] ?? "campo"` when label is empty).
- **2.2: Type select in bottom row** with visible label `Tipo de resposta` to the left of the select, paired with `Obrigatório`. Currently the label is hidden/visual-hierarchy-weak.
- **2.3: Arquivar hierarchy** make it a ghost text-link button (left), keeping `Concluído` as the primary (right). Currently both are at the same visual weight.
- **2.6: Copy audit** on the editor buttons (no test changes, just a final review of strings).

### Commit 2 — Canvas polish + a11y fix (3 changes)

- **2.4: Highlight active card** apply `border-primary/50 shadow-sm` to the field card when `expanded === true`. Currently the active card looks identical to the others.
- **2.5: Auto-suggest label on blur** (client-side). When the user blurs the `Rótulo` input and it's empty, the editor patches the label with `${TYPE_LABEL[type]} ${sortOrder + 1}` (e.g. "Resposta curta 1"). One-shot: a flag `autoLabeled` in component state prevents re-suggesting. The flag resets when `field.id` changes (new field) or the user types a manual value. The autosuggest does NOT persist to the server if the user doesn't `Concluído` — it lives in the optimistic state.
- **Audit C3: drop `role="img"` from the required dot.** The dot is presentational, not content. `aria-label="Obrigatório"` is enough. A span with `aria-label` and no role is correct. The 2-line fix in `form-builder-field-card.tsx:80, :128`.

### Commit 3 — Design system extraction (3 changes)

- **A6: use `@/lib/format` everywhere.** Migrate 6 inline `fmt`/`brl` helpers to use the existing `formatDate`, `formatCurrency`, plus a new `formatDateTime`. Add `formatMonthYear` for the dashboard's "junho de 2026" string. Sites:
  - `src/views/trips/list/TripsList.tsx:9-15`
  - `src/views/trips/manage/overview/OverviewTab.tsx:10-14`
  - `src/components/trips/submissions-drawer.tsx:32-34`
  - `src/components/trips/trip-card.tsx:7`
  - `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx:6` (the polish-1 inline `Intl.DateTimeFormat`)
  - `src/views/trips/new/CreateTripForm.tsx:108` (inline currency)

- **A1: extract `<RequiredIndicator />` primitive** to `src/components/ui/required-indicator.tsx`. Variants: `tone="destructive" | "primary"` (default destructive). The 3 polish-1 sites (`form-builder-field-card.tsx:80, :128`, `form-builder-fixed-card.tsx:30-32`) migrate to the primitive. Additionally, **apply the primitive to 4 missing sites** that today have no visual required indicator: `CreateTripForm.tsx`, `trip-settings-form.tsx`, and the public form's required fields (replacing the `*` glyph at `public-interest-form.tsx:246`).

- **A2: add `--surface-secondary` token** to `src/app/globals.css` in the `:root` and `.dark` blocks. Add `.bg-surface-secondary` utility in the `@layer utilities` block. Replace 7 sites of `bg-muted/{20,30,40}`:
  - `form-builder-fixed-card.tsx:14` (currently `bg-muted/20`)
  - `form-builder-empty.tsx:5` (`bg-muted/20`)
  - `form-builder-archived-section.tsx:18` (`bg-muted/30`)
  - `dashboard/pipeline.tsx:13` (`bg-muted/30`)
  - `dashboard/payments-table.tsx:22` (`bg-muted/30`)
  - `dashboard/groups-table.tsx:33` (`bg-muted/30`)
  - `form-builder-add-zone.tsx:11` (`bg-card/40` — slight semantic difference but in spirit the same)

  Note: dark-mode contrast must be verified after the swap. The current `bg-muted/20` on a `#1A1814` dark bg is `#3D3A32` at 20% over `#1A1814`, which is barely visible. The token must be carefully tuned for dark mode.

## Tone of voice

Same as polish 1: calm, direct, professional, PT-BR.

## Dials (locked from polish 1)

- VARIANCE: 5
- MOTION: 3
- DENSITY: 4

## Radius lock (existing)

- `rounded-xl` for cards
- `rounded-md` for inputs/buttons
- `rounded-full` for chips/dots only

## Decisions made with specialists (recap)

1. **Sheet title "Editar: {label}"** — the previous "Editar campo" was noise; the new title names the field being edited.
2. **Type select with visible label** — the previous hidden-label pattern made the select look like an afterthought.
3. **Arquivar as ghost text-link** — destructive action at lower visual weight, paired with primary Concluído.
4. **Highlight active card** — visual feedback for the user that "this is what I'm editing right now".
5. **Auto-suggest label on blur (client-side)** — one-shot, no server round-trip, helps users with 5 empty "Sem rótulo" fields.
6. **Drop `role="img"` from the dot** — presentational indicator, not content.
7. **`<RequiredIndicator />` primitive** — unifies 3 polish-1 sites + 4 missing sites (CreateTripForm, trip-settings-form, public-interest-form).
8. **Use existing `formatDate`/`formatCurrency` from `@/lib/format`** — 6 sites reimplemented what was already there.
9. **`--surface-secondary` token** — 7 sites of `bg-muted/{20,30,40}` collapse to one token. The `border-foreground/10` vs `--border-subtle` decision is deferred.

## Cross-cutting rules applied

- All 9 changes preserve `data-testid`s.
- All copy rewritten (no AI tells).
- All radius values respect the existing scale.
- No new animations.
- All tests cover behavior, not implementation.
- Dark mode parity — verified post-token for `--surface-secondary`.
- No new dependencies.

## Rollback

Each commit is independently revertable. Reverting any commit restores the pre-polish-2 state for the affected files.

## Out of scope (explicit)

- A3 (status chip token) — only 2 sites; defer.
- A5 (merge empty states) — different ergonomics, not a duplication.
- C1, C2 (a11y Sheet cross-cutting) — requires own workstream.
- Suriving uppercase-eyebrows in `FormBuilderCanvas.tsx:61,68` and `submissions-drawer.tsx:79,92` — out of scope for this PR (will be a follow-up).
- `border-foreground/10` vs `--border-subtle` reconciliation — defer.
- New design system (palette, typography) — out of scope.
- New icons — out of scope.
- New animations — out of scope.
- Anti-spam (issue #22) — out of scope.
- i18n / multi-language — out of scope.
- A11y audit beyond existing tests — out of scope.
