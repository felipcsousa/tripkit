# 2026-06-11-form-builder-polish-3 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Fix the cramped/mismatched action row in the mobile editor sheet, restore control-height consistency, and add mobile touch-target compliance in the sidebar — without changing the design dials.

**Architecture:** 7 atomic visual fixes across 3 files + 2 design tokens in `globals.css`. All changes are Tailwind class-name swaps and CSS variable additions — no logic changes, no new components, no new dependencies. Each commit is independently revertable.

**Tech Stack:** Next.js, React, TypeScript, Tailwind, shadcn/ui (`Button`), Vitest + Testing Library.

---

## Task 1: Editor — checkbox/select row top padding (3.1)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:173`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx`

**Context:** Line 173 currently has `flex flex-wrap items-center gap-x-6 gap-y-3 pt-1` — the `pt-1` (4px) above the checkbox row glues it to the input above. Polish 3 changes it to `pt-4` (16px) to restore the `space-y-4` (16px) vertical cadence the rest of the editor uses.

**Step 1: Verify existing test does not assert the `pt-1` value**

Read `src/components/trips/__tests__/form-builder-field-editor.test.tsx` lines 16-49. None of the existing tests inspect the `pt-*` class on the checkbox row container. Skip writing a new test — this is a pure visual class swap with no behavioral change.

**Step 2: Apply the class swap**

In `src/components/trips/form-builder-field-editor.tsx`, line 173, change:

```tsx
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
```

to:

```tsx
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4">
```

**Step 3: Run the editor test suite**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: all 19 tests pass (no behavioral change).

**Step 4: Commit (defer — bundle with Task 2)**

Do NOT commit yet. This task is bundled with Task 2 in Commit 1.

---

## Task 2: Editor — select control height (3.2)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:190`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx`

**Context:** Line 190 currently has `className="h-9 rounded-md border border-input bg-card px-2 text-sm"` on the `Tipo de resposta` `<select>`. The `h-9` (36px) is 4px shorter than the inputs above (h-10, 40px). Polish 3 changes it to `h-10` to align control heights.

**Step 1: Apply the class swap**

In `src/components/trips/form-builder-field-editor.tsx`, line 190, change:

```tsx
            className="h-9 rounded-md border border-input bg-card px-2 text-sm"
```

to:

```tsx
            className="h-10 rounded-md border border-input bg-card px-2 text-sm"
```

**Step 2: Run the editor test suite**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: all 19 tests pass.

**Step 3: Commit (defer — bundle with Task 3)**

Do NOT commit yet.

---

## Task 3: Editor — action row top padding (3.3)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:198`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx`

**Context:** Line 198 currently has `className="flex items-center justify-between border-t border-border pt-3"`. The `pt-3` (12px) is the most-criticized value — it makes the action row stick to the divider above. Polish 3 changes it to `pt-4` to match the editor's outer `pt-4` (line 138).

**Step 1: Apply the class swap**

In `src/components/trips/form-builder-field-editor.tsx`, line 198, change:

```tsx
      <div className="flex items-center justify-between border-t border-border pt-3">
```

to:

```tsx
      <div className="flex items-center justify-between border-t border-border pt-4">
```

**Step 2: Run the editor test suite**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: all 19 tests pass.

**Step 3: Commit (defer — bundle with Task 4)**

Do NOT commit yet.

---

## Task 4: Editor — Arquivar link size (3.4)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:202-204`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx` (add a regression test)

**Context:** Lines 202-204 define the `Arquivar` text-link with `text-xs` (12px label), `gap-1.5` (6px), and a `<Trash2 className="size-3" />` (12px icon). Polish 3 changes the label to `text-sm` and the icon to `size-3.5` to match Concluído's visual weight (set in Task 5). The `gap-1.5` stays. Hover behavior (`text-muted-foreground` → `text-destructive`) stays.

**Step 1: Add a regression test for the new class names**

Append to `src/components/trips/__tests__/form-builder-field-editor.test.tsx`, after the last test in the file:

```tsx
  // --- Polish 3: action row button sizing ---
  it("renders Arquivar link with text-sm and a size-3.5 trash icon", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const arquivar = screen.getByRole("button", { name: "Arquivar" })
    expect(arquivar.className).toMatch(/text-sm/)
    expect(arquivar.className).not.toMatch(/text-xs/)
    const icon = arquivar.querySelector("svg")
    expect(icon?.classList.contains("size-3.5")).toBe(true)
  })
```

**Step 2: Run the new test to verify it fails**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx -t "renders Arquivar link with text-sm"`
Expected: FAIL — the current `text-xs` and `size-3` do not match the new expectations.

**Step 3: Apply the class swaps**

In `src/components/trips/form-builder-field-editor.tsx`, line 202, change:

```tsx
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-destructive"
```

to:

```tsx
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
```

Line 204, change:

```tsx
          <Trash2 className="size-3" />
```

to:

```tsx
          <Trash2 className="size-3.5" />
```

**Step 4: Run the editor test suite**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: all 20 tests pass (19 existing + 1 new).

**Step 5: Commit (defer — bundle with Task 5)**

Do NOT commit yet.

---

## Task 5: Editor — Concluído button size (3.5)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:207`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx` (add a regression test)

**Context:** Line 207 has `<Button onClick={onDone} size="sm">Concluído</Button>`. The `size="sm"` variant is h-7 (28px) per `src/components/ui/button.tsx:26`. The primary CTA should be `size="default"` (h-11, 44px) — also the mobile touch-target minimum.

**Step 1: Add a regression test for the new size**

Append to `src/components/trips/__tests__/form-builder-field-editor.test.tsx`, after the Arquivar test from Task 4:

```tsx
  it("renders Concluído button with the default size (h-11 touch target)", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const concluido = screen.getByRole("button", { name: "Concluído" })
    // size="default" maps to h-11 in src/components/ui/button.tsx:24
    expect(concluido.className).toMatch(/h-11/)
    expect(concluido.className).not.toMatch(/h-7/)
  })
```

**Step 2: Run the new test to verify it fails**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx -t "renders Concluído button with the default size"`
Expected: FAIL — the current `size="sm"` produces `h-7`, not `h-11`.

**Step 3: Apply the prop change**

In `src/components/trips/form-builder-field-editor.tsx`, line 207, change:

```tsx
        <Button onClick={onDone} size="sm">Concluído</Button>
```

to:

```tsx
        <Button onClick={onDone}>Concluído</Button>
```

(`size` defaults to `"default"` per `src/components/ui/button.tsx:37-39`.)

**Step 4: Run the editor test suite**

Run: `npm run test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: all 21 tests pass (19 existing + 2 new).

**Step 5: Commit — Commit 1 of 3**

```bash
git add src/components/trips/form-builder-field-editor.tsx src/components/trips/__tests__/form-builder-field-editor.test.tsx
git commit -m "polish(form-builder): editor sheet — restore control height rhythm, primary CTA to default size

3.1 checkbox/select row pt-1 → pt-4
3.2 Tipo de resposta select h-9 → h-10
3.3 action row pt-3 → pt-4
3.4 Arquivar link text-xs → text-sm, trash icon size-3 → size-3.5
3.5 Concluído button size=\"sm\" → size=\"default\" (h-7 → h-11)

DENSITY 4 unchanged. Resolves the cramped/mismatched action row
documented in .dogfood/screenshots/ws-a-02-mobile-sheet-aberto.png."
```

**Step 6: Run full lint + typecheck + tests + build**

Run: `npm run lint && npm run test:coverage && npm run build`
Expected: 0 lint errors, ≥75% coverage, build OK.

---

## Task 6: EditSheet — body wrapper padding (3.6)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx:32`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx` (add a regression test)

**Context:** Line 32 has `<div className="pt-4">` — the body wrapper for the editor. Polish 3 changes it to `<div className="px-4 pt-2 pb-6">` to add horizontal breathing (px-4 = 16px), tighten the gap to the `SheetHeader`'s existing `p-4` (pt-2 = 8px), and protect the bottom safe area (pb-6 = 24px).

**Step 1: Add a regression test for the new wrapper classes**

Append to `src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`, after the last test in the file:

```tsx
  it("wraps the field editor with px-4 pt-2 pb-6 padding", () => {
    render(<FormBuilderEditSheet field={field} open onOpenChange={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const editor = screen.getByTestId("field-editor")
    const wrapper = editor.parentElement
    expect(wrapper?.className).toMatch(/px-4/)
    expect(wrapper?.className).toMatch(/pt-2/)
    expect(wrapper?.className).toMatch(/pb-6/)
  })
```

**Step 2: Run the new test to verify it fails**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx -t "wraps the field editor with px-4"`
Expected: FAIL — the current wrapper has only `pt-4`.

**Step 3: Apply the class change**

In `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx`, line 32, change:

```tsx
          <div className="pt-4">
```

to:

```tsx
          <div className="px-4 pt-2 pb-6">
```

**Step 4: Run the EditSheet test suite**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`
Expected: all 4 tests pass (3 existing + 1 new).

**Step 5: Commit — Commit 2 of 3**

```bash
git add src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx
git commit -m "polish(form-builder): edit sheet — add horizontal/body safe-area padding to editor wrapper

3.6 pt-4 → px-4 pt-2 pb-6

The previous pt-4-only wrapper left the editor's border-t divider
flush against the screen edge on a 360px viewport. The new wrapper
adds 16px horizontal inset, tightens the gap to the SheetHeader
(which already provides 16px bottom padding), and adds 24px bottom
padding to protect the action row from scraping the phone's
home-indicator safe area."
```

**Step 6: Run full lint + typecheck + tests + build**

Run: `npm run lint && npm run test:coverage && npm run build`
Expected: 0 lint errors, ≥75% coverage, build OK.

---

## Task 7: Sidebar — search input mobile touch target (3.7)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx:91`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx` (add a regression test)

**Context:** Line 91 has `className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"` on the search `<input>`. The `h-8` (32px) is below the mobile touch-target minimum (44px). Polish 3 changes it to `h-10 md:h-8` (40px mobile / 32px desktop) and the text to `text-sm md:text-xs`. **Note:** Tailwind v4 requires `min-h-11` for full 44px touch compliance on mobile; the search input is a single-line text input at h-10 (40px) which matches the field-editor inputs (also h-10). This is intentionally consistent with the editor input height, not bumped to 44px, because 40px is the established editor rhythm.

**Step 1: Add a regression test for the new responsive classes**

Append to `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`, after the last test in the file:

```tsx
  it("search input uses mobile-friendly h-10 / desktop h-8", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    const search = screen.getByPlaceholderText("Buscar")
    expect(search.className).toMatch(/h-10/)
    expect(search.className).toMatch(/md:h-8/)
    expect(search.className).toMatch(/text-sm/)
    expect(search.className).toMatch(/md:text-xs/)
  })
```

**Step 2: Run the new test to verify it fails**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx -t "search input uses mobile-friendly"`
Expected: FAIL — the current input is `h-8 text-xs` only.

**Step 3: Apply the class changes**

In `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`, line 91, change:

```tsx
            className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
```

to:

```tsx
            className="h-10 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:text-xs"
```

**Step 4: Run the Sidebar test suite**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`
Expected: all 5 tests pass (4 existing + 1 new).

**Step 5: Commit (defer — bundle with Task 8)**

Do NOT commit yet.

---

## Task 8: Sidebar — SidebarButton mobile touch target (3.8)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx:55`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx` (add a regression test)

**Context:** Line 55 has the `SidebarButton` className. The button has no explicit height — it inherits from `py-1.5` + `text-sm` line-height ≈ 30px, below the mobile touch-target minimum. Polish 3 adds `min-h-11 md:min-h-0` so the button is 44px on mobile (Drawer) and content-sized on desktop.

**Step 1: Add a regression test for the new min-h classes**

Append to `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`, after the search input test from Task 7:

```tsx
  it("field-type buttons have min-h-11 on mobile and content-sized on desktop", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    const buttons = screen.getAllByTestId("field-type-button")
    buttons.forEach((btn) => {
      expect(btn.className).toMatch(/min-h-11/)
      expect(btn.className).toMatch(/md:min-h-0/)
    })
  })
```

**Step 2: Run the new test to verify it fails**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx -t "field-type buttons have min-h-11"`
Expected: FAIL — the current buttons have no `min-h-*` classes.

**Step 3: Apply the class change**

In `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`, line 55, change:

```tsx
        "group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
```

to:

```tsx
        "group flex w-full min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0",
```

**Step 4: Run the Sidebar test suite**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`
Expected: all 6 tests pass (4 existing + 2 new).

**Step 5: Commit (defer — bundle with Task 9)**

Do NOT commit yet.

---

## Task 9: globals.css — add --space-section and --space-block tokens (3.9)

**Files:**
- Modify: `src/app/globals.css:120` (light `:root` block) and `src/app/globals.css:176` (dark `.dark` block)
- Test: no test — CSS variable values are not directly tested. The new tokens are reference values; no code consumes them as utility classes in this PR.

**Context:** Polish 1+2 added `--surface-secondary` to both `:root` and `.dark` blocks. Polish 3 adds two numeric spacing tokens (theme-independent) to both blocks at the same line position.

**Step 1: Apply the token additions**

In `src/app/globals.css`, line 120, after `--surface-secondary: #F4F1EA;`, add:

```css
  --surface-secondary: #F4F1EA;
  --space-section: 1rem;
  --space-block: 1.5rem;
```

In `src/app/globals.css`, line 176, after `--surface-secondary: #252218;`, add:

```css
  --surface-secondary: #252218;
  --space-section: 1rem;
  --space-block: 1.5rem;
```

**Step 2: Verify no other file consumes these tokens yet**

Run: `grep -r "var(--space-section)\|var(--space-block)" src/`
Expected: no results (the tokens are reference values for Polish 4+ utility promotion).

**Step 3: Run full lint + typecheck + tests + build**

Run: `npm run lint && npm run test:coverage && npm run build`
Expected: 0 lint errors, ≥75% coverage, build OK.

**Step 4: Commit — Commit 3 of 3**

```bash
git add src/views/trips/manage/form-builder/FormBuilderSidebar.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx src/app/globals.css
git commit -m "polish(form-builder): sidebar mobile touch targets + spacing tokens

3.7 search input h-8 text-xs → h-10 text-sm (mobile) md:h-8 md:text-xs (desktop)
3.8 SidebarButton add min-h-11 (mobile) md:min-h-0 (desktop)
3.9 add --space-section (1rem) and --space-block (1.5rem) to :root and .dark in globals.css

AGENTS.md mobile touch-target rule applied to the sidebar Drawer.
The new spacing tokens are reference values; no code consumes
them as utility classes in this PR. Polish 4+ can promote them
to @theme inline when utility classes are needed."
```

**Step 5: Run final full pipeline**

Run: `npm run lint && npm run test:coverage && npm run build`
Expected: 0 lint errors, ≥75% coverage, build OK.

---

## Task 10: Visual verification (dogfood screenshot)

**Context:** The user's complaint is visual. After the 3 commits land, capture a fresh mobile-sheet screenshot to confirm the action row is no longer cramped.

**Step 1: Spin up the dogfood session**

Use the agent-browser skill (or the existing dogfood capture script) to:
1. Open the trip form builder at mobile viewport (375x812).
2. Tap the first custom-field card to expand the editor.
3. Screenshot the bottom sheet.
4. Save to `.dogfood/screenshots/polish-3-mobile-sheet-open.png`.

**Step 2: Compare against the original**

Compare `.dogfood/screenshots/polish-3-mobile-sheet-open.png` against `.dogfood/screenshots/ws-a-02-mobile-sheet-aberto.png`:
- The action row should have visible breathing room above the divider.
- `Concluído` should be a 44px yellow button, not a 28px chip.
- `Arquivar` should be 14px text, not 12px.
- The sheet body should have horizontal padding (the divider should NOT be flush with the screen edge).

**Step 3: If the screenshot still looks cramped, iterate**

If the user still finds the result cramped, the most likely culprit is that the Concluído button's `h-11` plus the action row's `flex items-center` alignment still leaves the button visually shorter than the inputs above (the inputs are 40px; the button is 44px but contains an internal gap of 2px). Options:
- Add `py-1` to the action row to add 8px of vertical breathing.
- Or add `mt-1` to push the entire action row down.
- Discuss with the user before applying.

**Step 4: No code commit for this task**

This task is verification only. If the screenshot looks good, the PR is done. If not, follow Step 3 and commit a follow-up fix.

---

## Task 11: PR housekeeping

**Step 1: Push the branch**

```bash
git push origin feat/form-builder-public-refinement
```

**Step 2: Update PR #12 description**

Add a Polish 3 section to the PR body listing the 7 atomic changes + 2 tokens. Reference this design doc and implementation plan.

**Step 3: Comment on PR #12 with a summary**

```bash
gh pr comment 12 --body "Polish 3 ready: editor sheet action row fixes, sheet body padding, sidebar mobile touch targets, and 2 spacing tokens. See docs/plans/2026-06-11-form-builder-polish-3-design.md."
```

---

## Definition of Done

- All 7 atomic changes (3.1-3.8) committed across 3 commits.
- 2 spacing tokens (3.9) added to globals.css.
- 4 new tests added (3.4, 3.5, 3.7, 3.8 regression tests). All tests pass.
- `npm run lint` clean, `npm run test:coverage` ≥75%, `npm run build` OK.
- Mobile-sheet dogfood screenshot captured and visually verified by the user.
- PR #12 updated with Polish 3 summary.
