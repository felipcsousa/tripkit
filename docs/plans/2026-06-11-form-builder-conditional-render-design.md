# 2026-06-11-form-builder-conditional-render — Design

**Status:** design approved
**Branch:** `feat/form-builder-conditional-render`
**Author:** Felipe Sousa

## Context

`FormBuilderTab` currently renders **two** `<FormBuilderCanvas>` instances
(`hidden md:block` desktop, `md:hidden` mobile) that share state. Both
trees mount on the server and in tests, so the user pays for:

- Two React subtrees (dnd-kit's `SortableContext`, every card's
  `useSortable`, every drop zone's `useDroppable`, the `AutoSaveIndicator`,
  the `useDebouncedAutoSave` hook, etc.) when only one is visible.
- A11y leaks: screen readers can announce the hidden tree, especially
  on iOS Safari's responsive mode where CSS visibility differs from
  layout-visibility.
- Test accommodations like `length % 2 === 0` to account for the
  duplicated DOM.

User-visible behavior is identical between the two trees — only the
viewport changes which one we see.

## Goal

Render a single tree, chosen by viewport. The state, auto-save, and
DnD behavior are unchanged. No user-facing API change.

## Approach (chosen)

A new `useMediaQuery` hook drives a render-conditional `FormBuilderTab`.
The hook returns a tuple `[matches, isResolved]` so callers handle the
pre-hydration window structurally, not by checking for `null`.

```
useMediaQuery(query: string) → [boolean | null, boolean]
```

`isResolved` flips to `true` once the effect has run and `matches` is
the live value. `matches` stays `null` while unresolved.

`FormBuilderTab` early-returns a skeleton when `!isResolved` and then
branches on `isMobile` to render either the mobile JSX (canvas +
sticky bottom add button) or the desktop JSX (canvas + sidebar).

The `FormBuilderEditSheet` and `FormBuilderAddDrawer` are still
rendered in both branches. Their visibility is controlled by props
(`open={editingFieldId !== null}`, `open={mobileAddOpen}`) so the
state stays unified and a resize with a sheet open keeps the sheet
open (base-ui centers it on desktop, no migration logic needed).

## Architecture

```
src/
├── hooks/
│   └── use-media-query.ts                ← NEW
└── views/trips/manage/form-builder/
    ├── FormBuilderTab.tsx                ← REFACTOR (render conditional)
    ├── FormBuilderCanvas.tsx             (unchanged)
    ├── FormBuilderSidebar.tsx            (unchanged)
    ├── FormBuilderAddDrawer.tsx          (unchanged)
    └── FormBuilderEditSheet.tsx          (unchanged)
```

Plus a test utility:

```
src/views/trips/manage/form-builder/__tests__/
├── test-utils.tsx                          ← NEW (renderWithViewport)
├── useMediaQuery.test.ts (in hooks/__tests__/)  ← NEW
├── FormBuilderTab.test.tsx                (updated: drop % 2, add 2)
├── FormBuilderTab.a11y.test.tsx           (updated: drop vi.mock for hook)
├── FormBuilderTab.state.test.tsx          (updated: drop % 2, drop vi.mock)
├── FormBuilderTab.dnd.test.tsx            (updated: drop vi.mock)
├── FormBuilderCanvas.test.tsx             (unchanged)
├── FormBuilderCanvas.dnd.test.tsx         (unchanged)
└── FormBuilderCanvas.dnd.workstream-d.test.tsx  (unchanged)
```

`FormBuilderFieldCard`, `FormBuilderFieldEditor`, `FormBuilderFixedCard`
are not affected.

## Data flow

`editingFieldId` remains the single source of truth. `useDebouncedAutoSave`
instantiates once (was twice). `AutoSaveIndicator` stays inside the
canvas (inline, transient, no portal/absolute positioning needed —
see Section "Decisions" below).

`SortableContext` instantiates once. DnD behavior is identical.

## Error handling & edge cases

1. **SSR hydration mismatch.** The skeleton early-return produces
   identical markup on the server and on the first client render.
   After the effect, the re-render is a normal update.
2. **`matchMedia` unsupported.** The hook falls through, `isResolved`
   stays `false` forever, skeleton is permanent. Acceptable (IE11+
   pre-2020 mobile browsers are not in scope).
3. **Resize mid-DnD.** dnd-kit cancels the active drag when the
   sortable context remounts. Acceptable.
4. **Resize with sheet open.** `FormBuilderEditSheet` is always
   rendered; the sheet's CSS handles bottom-vs-center via
   `side="bottom"`. No migration logic.
5. **Resize with `pendingPatches` or in-flight debounce.** Preserved
   (state lives in `FormBuilderTab`, which does not unmount).
6. **Resize with edit active, desktop → mobile.** `editingFieldId`
   persists; canvas mobile renders with `expandedFieldId={null}`
   but the sheet opens automatically (`open={editingFieldId !== null}`).
   The user sees the editor in the sheet, not inline. Documented
   as a non-issue: the sheet is the source of truth, with a clear
   title.
7. **`prefers-reduced-motion`.** The skeleton uses `animate-pulse`,
   which is decorative and short-lived. Acceptable. If the project
   later adds a global reduced-motion override for `animate-pulse`,
   this skeleton will inherit it for free.

## Decisions

- **`useMediaQuery` returns `[matches, isResolved]`**, not a nullable
  boolean. Forces structural handling of the SSR window.
- **AutoSaveIndicator stays inside the canvas.** Specialist review
  confirmed: inline, transient, no portal/absolute needed. Lifting
  to parent would require either a portal or absolute positioning
  and would break the visual relationship to the "Campos fixos" label.
  Render cost is negligible; `aria-live` is context-independent.
- **Test util `renderWithViewport({ isMobile })`** in a sibling
  `test-utils.tsx`. The vitest setup file already polyfills
  `matchMedia.matches = false`, so desktop is the default — the
  util only needs to override `matches` to `true` for mobile tests.
- **No `vi.mock("@/hooks/use-media-query")` in other test files.**
  Mocking would hide bugs in the hook itself. The polyfill already
  gives desktop; the one mobile-specific test mocks `matchMedia`
  directly via the util.
- **Skeleton asserted via `data-testid`, not a separate component.**
  Single-use; the testid is enough.

## Rollback

Revert the merge commit. User-visible behavior is identical to
pre-refactor (modulo the two pre-existing bugs the refactor incidentally
fixes: a11y leaks and dual-tree test noise). Reverting means accepting
the dual-render cost, but it is functionally correct.

## Out of scope

- Breakpoint tuning beyond 768px (locked at `max-width: 767px`).
- Persisting `editingFieldId` across navigation.
- Touch-vs-pointer DnD abstraction.
- Replacing the `animate-pulse` skeleton with a branded loader.
- Any other tab in the manage UI (Overview, Submissions, Settings).
- Bottom-nav / sidebar responsive refactor (separate workstream if
  it ever matters).

## What is tested

- `useMediaQuery`: null without matchMedia; matches with; re-render
  on `change`; cleanup on unmount.
- `FormBuilderTab`:
  - Existing 7 tests still pass with desktop default; no `% 2`.
  - **NEW (TDD-first):** mobile (overridden matchMedia) — clicking
    a card opens the sheet, not an inline expand. This test fails
    before the refactor and passes after.
  - **NEW:** skeleton visible on first render, replaced by canvas
    after the query resolves. Confirms the SSR-safety contract.
- Other FormBuilderTab suites: no mock of `useMediaQuery`; the
  polyfill gives desktop by default.
- Canvas / field-editor / field-card: untouched.

## What is NOT tested

- DnD during resize (manual / E2E concern; dnd-kit handles).
- Screen reader behavior (deferred to a future a11y workstream with
  NVDA/VoiceOver testing).
- Resize mid-edit visual smoothness (visual regression tooling not
  in scope).
