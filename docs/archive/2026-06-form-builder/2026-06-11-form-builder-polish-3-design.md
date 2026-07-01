# 2026-06-11-form-builder-polish-3 — Design

**Status:** design approved (brainstorm with design specialist, user-approved scope)
**Branch:** `feat/form-builder-public-refinement` (same as polish 1+2; 1 PR with 3 commits)
**Authors:** Felipe Sousa

## Context

Polish 1 (commits `dd7e882..432162a`) and Polish 2 (commits `9fbae9d..2caae1c`) cleaned up the form-builder's visual slop and extracted design-system patterns. The user opened the mobile editor sheet (the `<Sheet side="bottom">` opened on a 360px-wide viewport) and reported the spacing was "ridiculous":

- The `Concluído` primary CTA is `size="sm"` (h-7, 28px) — shorter than the inputs above it (h-10, 40px). It looks like a chip, not an action.
- The `Arquivar` text-link uses `text-xs` (12px) and a `size-3` (12px) trash icon — barely legible next to the yellow Concluído button.
- The action row sits 12px (`pt-3`) below a divider that's flush against the screen edge with no horizontal padding.
- The checkbox + type-select row sits 4px (`pt-1`) below the previous input — glued to it.
- The select dropdown is `h-9` (36px) — 4px shorter than the inputs above it.

Polish 1+2 never touched the editor's action row padding, the `Arquivar` button size, the `Concluído` size, or the sheet body padding. A design specialist review (with line-numbered audit of every form-builder file) confirmed the complaint and recommended 5 critical + 2 nice-to-have fixes + 2 design tokens.

This is polish 3: **7 atomic changes in 1 PR, 3 commits, all low-risk.**

## Goal

Eliminate the cramped/mismatched action row in the mobile editor sheet, restore control-height consistency, and add mobile touch-target compliance in the sidebar — without changing the dials.

## Scope

### Commit 1 — Editor sheet action row + control height (5 changes)

All changes are in `src/components/trips/form-builder-field-editor.tsx`.

- **3.1: Checkbox/select row top padding** — `pt-1` → `pt-4` (line 173). Restores the `space-y-4` (16px) rhythm; the row no longer glues to the input above.
- **3.2: Tipo de resposta `<select>` height** — `h-9` → `h-10` (line 190). Aligns the select with the inputs above. Mismatched control heights look amateur.
- **3.3: Action row top padding** — `pt-3` → `pt-4` (line 198). Matches the editor's outer `pt-4` (line 138). With 3.1's 4px bump above, the cumulative breathing room between the checkbox row and the Concluído button is 24px.
- **3.4: `Arquivar` link size** — `text-xs` → `text-sm` (line 202). Trash icon `size-3` → `size-3.5` (line 204). Brings the destructive link's visual weight up to match Concluído's label. Hover behavior (`text-muted-foreground` → `text-destructive`) is preserved.
- **3.5: `Concluído` button size** — `size="sm"` → `size="default"` (line 207). The primary CTA goes from h-7 (28px) to h-11 (44px), which is also the mobile touch-target minimum. Visually matches the 40px input height with breathing room.

### Commit 2 — Sheet body padding (1 change)

In `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx`.

- **3.6: Sheet body wrapper** — `<div className="pt-4">` → `<div className="px-4 pt-2 pb-6">` (line 32). Adds `px-4` (16px) horizontal breathing room from the screen edge; `pt-2` (8px) tightens the gap to the `SheetHeader`'s existing `p-4`; `pb-6` (24px) prevents the action row from scraping the bottom safe area on notched phones. The 16px horizontal inset also prevents the editor's `border-t` divider from sitting flush against the screen edge.

### Commit 3 — Design tokens + sidebar mobile touch (3 changes)

- **3.7: Sidebar search input height** — in `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx:91`. Change `h-8` → `h-10 md:h-8` and `text-xs` → `text-sm md:text-xs`. Mobile (Drawer) uses 40px touch target; desktop sidebar stays compact at 32px. AGENTS.md mobile-touch rule applied.
- **3.8: SidebarButton mobile touch target** — in `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx:55`. Add `min-h-11 md:min-h-0` to the className. Same rule: 44px on mobile, content-sized on desktop.
- **3.9: Add `--space-section` and `--space-block` tokens** — in `src/app/globals.css`. Add to both `:root` and `.dark` blocks (numeric, theme-independent):
  ```css
  --space-section: 1rem;     /* 16px - intra-section divider padding */
  --space-block: 1.5rem;     /* 24px - inter-region breathing room */
  ```
  No `@theme inline` registration needed (numeric tokens, not color/font). The tokens are reference values; no code consumes them as utilities yet. Polish 4+ can promote them to `@theme inline` if Tailwind utility classes are needed.

## Tone of voice

Same as polish 1+2: calm, direct, professional, PT-BR.

## Dials (locked from polish 1)

- VARIANCE: 5
- MOTION: 3
- DENSITY: 4 (unchanged — DENSITY 5 would mask the action row's specific bug without addressing the root cause; DENSITY 3 would make the 5-fixed-cards canvas feel empty)

## Radius lock (existing)

- `rounded-xl` for cards
- `rounded-md` for inputs/buttons
- `rounded-full` for chips/dots only

## Decisions made with the design specialist

1. **Keep DENSITY 4** — the screenshot's cramped feeling is from local rhythm violations, not global density. Shifting the dial would either mask the real problem (DENSITY 5) or affect unrelated screens (DENSITY 3).
2. **Concluído `size="default"` (h-11)** — the previous `size="sm"` (h-7) was a primary CTA rendered as a chip. `size="default"` is also the mobile touch-target minimum, so the change fixes the visual and the a11y issue at once.
3. **Arquivar `text-sm` + `size-3.5` icon** — `text-sm` matches Concluído's label weight. `size-3.5` matches the icon weight of `Concluído`'s implicit glyph. The destructive action keeps its lower visual hierarchy via color (muted → destructive on hover) and positioning (left side), not via size.
4. **Sheet body `px-4 pt-2 pb-6`** — `px-4` for horizontal breathing; `pt-2` because the `SheetHeader` already provides 16px bottom padding (so 16+8 = 24px header-to-divider, the same as the inter-section gap on the canvas); `pb-6` for the bottom safe area.
5. **Two tokens, not five** — `--space-section` (1rem) and `--space-block` (1.5rem) are the only recurring values that escape `space-y-4` / `space-y-3` / Tailwind's built-in scale. A third token (`--space-control-y`) is deferred to Polish 4 — it's a refactor, not a fix.
6. **Sidebar mobile touch targets are nice-to-have, not critical** — the user complained about the sheet, not the sidebar. Polish 3 includes them as low-risk wins; defer is also valid.

## Cross-cutting rules applied

- All 7 changes preserve `data-testid`s.
- All copy rewritten (no AI tells). No copy changes in this polish.
- All radius values respect the existing scale.
- No new animations.
- All tests cover behavior, not implementation.
- Dark mode parity — `--space-section` and `--space-block` are numeric, not color, so parity is automatic.
- No new dependencies.
- AGENTS.md mobile touch-target rule (`min-h-11 min-w-11` on mobile) applied in 3.7 and 3.8.

## Rollback

Each commit is independently revertable. Reverting any commit restores the pre-polish-3 state for the affected files.

## Out of scope (explicit)

- `FormBuilderEditSheet.tsx:25` `max-h-[85vh]` → `max-h-[90vh]` + `pb-[env(safe-area-inset-bottom)]` — Polish 4.
- `FormBuilderAddZone.tsx:11` `min-h-11 … py-5` contradiction — Polish 4.
- Unify "leading icon chip" scale (fixed-card `size-7`, add-zone `size-9`, empty `size-9`) — Polish 4. Recommend `size-8` (32px) across the board.
- `form-builder-empty.tsx:11` `text-xs` → `text-sm` for empty state helper — Polish 4.
- `FormBuilderSidebar.tsx:78` drop redundant `pb-4` after `p-4` — Polish 4.
- `<select>` chevron icon — Polish 4.
- Polish 4 candidate: extract `--space-control-y` token and refactor compact controls to use it.
- New design system (palette, typography) — out of scope.
- New icons — out of scope.
- New animations — out of scope.
- Anti-spam (issue #22) — out of scope.
- i18n / multi-language — out of scope.
- A11y audit beyond existing tests — out of scope.

## Screenshot evidence

- `.dogfood/screenshots/ws-a-02-mobile-sheet-aberto.png` — the "ridiculous" mobile sheet state. Captured before Polish 1+2, but the cramped action row remains because Polish 1+2 didn't touch those values.
- `.dogfood/screenshots/ws-a-01-desktop-builder-vazio.png` — desktop builder empty state, used to confirm DENSITY 4 is correct.
- `.dogfood/screenshots/demo-02-desktop-inline-edit.png` — desktop inline edit, used to confirm desktop rhythm is fine.
- Polish 3 verification screenshots will be captured in the dogfood session after each commit.

---

# Polish 3.5 — Desktop sheet should not mount

**Status:** design approved (added after Polish 3 commits landed)
**Branch:** `feat/form-builder-public-refinement` (continuation of PR #12)
**Authors:** Felipe Sousa

## Context (Polish 3.5)

After Polish 3 landed, the user asked: "Sinceramente, vc acha que o bottom sheet em desktop funciona bem?" — the answer is no. `FormBuilderEditSheet` is rendered unconditionally in `FormBuilderTab.tsx:272-279`, on every viewport. On desktop (≥768px) this means:

1. The user clicks a card → `FormBuilderFieldCard` expands **inline** (the existing `expanded` prop, `form-builder-field-card.tsx:57-81`).
2. **AND** `FormBuilderEditSheet` opens a bottom sheet at the same time, with the **same** `FormBuilderFieldEditor` instance mounted twice.
3. Result: two Concluído buttons, two focus traps, double patch handlers, an `aria-hidden` inert wrapper on the inline editor (because base-ui sheet traps focus on the sheet content).

`FormBuilderTab` already has an `isMobile` branch at lines `223-269` that splits the canvas + sidebar. The `FormBuilderEditSheet` lives **outside** that branch, which is the bug.

## Goal (Polish 3.5)

Make the edit sheet **mobile-only**. On desktop, the inline `FormBuilderFieldCard.expanded` is the single editing surface. On mobile, the bottom sheet is the single editing surface. No double rendering, no phantom desktop sheet.

## Scope (Polish 3.5)

### Commit 4 — Move `FormBuilderEditSheet` into the `isMobile` branch (1 production change + 2 test changes)

- **3.10: Move sheet inside `isMobile` branch** — In `src/views/trips/manage/form-builder/FormBuilderTab.tsx`, cut the `<FormBuilderEditSheet … />` block from its current location at lines `272-279` (outside the branch) and paste it inside the `isMobile` branch at line `247` (after the sticky "Adicionar campo" button). The `!isMobile` branch at `248-269` keeps the inline-expansion canvas with no sheet.
- **3.11: Rewrite `FormBuilderTab.state.test.tsx:35-59` for mobile viewport** — The existing test "clears editing state when the mobile edit sheet is dismissed via onOpenChange(false)" runs in jsdom (default desktop). After 3.10, the sheet is no longer in the desktop DOM, so the test's `if (sheetContent)` block silently no-ops. Rewrite the test to use a mobile viewport (`renderWithViewport(..., { isMobile: true })`) so the sheet actually mounts and the X-button contract is preserved.
- **3.12: Add new desktop test** — In `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`, add a test:
  > "on desktop, clicking a card expands the inline card and does NOT mount the edit sheet"
  >
  > Assertions:
  > 1. `screen.getByTestId("field-card-expanded")` is in the document.
  > 2. `document.querySelector("[data-slot=sheet-content]")` is `null`.
  > 3. `screen.queryByRole("dialog", { name: /Editar:/i })` is `null`.
  >
  > This is the direct assertion of the user's requirement. It fails on the current code (sheet is mounted) and passes after the fix.

## Tone of voice

Same as Polish 1+2+3: calm, direct, professional, PT-BR.

## Dials (locked)

- VARIANCE: 5
- MOTION: 3
- DENSITY: 4

## Decisions made with the design specialist

1. **Option B (gate on `isMobile` branch), not Option A (drop sheet) or Option C (CSS `md:hidden`)** — Option A would break the mobile sheet UX (the locked Tally-style IA). Option C violates AGENTS.md:131 (avoiding hidden DOM bloat from `md:hidden` and the nullable-hook hydration contract). Option B is the smallest, safest change that matches the existing branch at `FormBuilderTab.tsx:223-269`.
2. **Rewrite the state test to mobile, don't delete it** — The X-button contract ("onOpenChange(false) clears editing state") is a real contract; it just needs to be exercised on a viewport where the sheet actually exists.
3. **Add a new desktop test, not modify an existing one** — The new test is a separate, named assertion of the user's exact requirement. Keeping it separate from the existing tests makes the regression-catcher obvious.
4. **No follow-up for the resize desktop→mobile edge case** — When the user resizes from desktop to mobile with the inline editor open, the inline editor collapses (mobile canvas passes `expandedFieldId={null}` at `FormBuilderTab.tsx:228`). `editingFieldId` is still truthy but unused. This is **pre-existing behavior** and out of scope for this PR. Resize mobile→desktop with sheet open works correctly: the sheet unmounts, the inline editor renders, and the user keeps editing. **No regression risk.**
5. **`FormBuilderAddDrawer` is unchanged** — It has the same mobile-only reality as the edit sheet, but the user's brief is the edit sheet specifically. Drive-by changes are forbidden.

## Cross-cutting rules applied

- All `data-testid`s preserved.
- No copy changes.
- No new components.
- No new dependencies.
- AGENTS.md responsive-rendering rule preserved: the `useMediaQuery` hook is nullable during SSR; the skeleton at `FormBuilderTab.tsx:211-218` gates everything; the sheet now lives inside the resolved branch.
- TDD-first: state test rewrite RED → GREEN; new desktop test RED → GREEN.
- No dark mode impact (rendering-only change).

## Rollback

Commit 4 is independently revertable. Reverting restores the pre-Polish-3.5 state (sheet mounted on every viewport).

## Out of scope (Polish 3.5 explicit)

- Edge case: resize desktop→mobile with inline editor open (loses the visible editor on the mobile canvas). Pre-existing, follow-up candidate.
- `FormBuilderAddDrawer` mobile-only enforcement. Same pattern as the edit sheet but out of scope per the brief.
- Polish 4 candidates deferred: `max-h-[85vh]` → `max-h-[90vh]` + env(safe-area), `min-h-11`+`py-5` contradiction, leading-icon-chip scale, empty state `text-xs`→`text-sm`, sidebar `pb-4` redundancy, `<select>` chevron, `--space-control-y` token.

## Screenshot evidence (Polish 3.5)

- `.dogfood/screenshots/polish-3-mobile-sheet-open.png` (Polish 3 capture, mobile sheet) — confirms mobile still works.
- Polish 3.5 desktop screenshot will be captured after the commit lands; saved as `.dogfood/screenshots/polish-3.5-desktop-inline-edit.png`.
