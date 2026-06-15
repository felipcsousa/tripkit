# 2026-06-11-form-builder-polish-3.5 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Make the edit sheet mobile-only. On desktop (≥768px), the inline `FormBuilderFieldCard.expanded` is the single editing surface. On mobile, the bottom sheet is the single editing surface. No double rendering.

**Architecture:** Move the `<FormBuilderEditSheet />` block from outside the `isMobile` branch (`FormBuilderTab.tsx:272-279`) to inside the `isMobile` branch (`FormBuilderTab.tsx:247`). One production change (~8 lines moved) + 2 test changes. No new components, no new dependencies, no logic changes.

**Tech Stack:** Next.js, React, TypeScript, Tailwind, shadcn/ui (`Sheet`), Vitest + Testing Library.

---

## Task 1: Rewrite the `FormBuilderTab.state.test.tsx:35-59` test for mobile viewport (3.11)

**Files:**
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx:35-59`

**Context:** The existing test "clears editing state when the mobile edit sheet is dismissed via onOpenChange(false)" runs in jsdom (default desktop). After the fix, the sheet is no longer in the desktop DOM, so the `if (sheetContent)` block at `49-54` silently no-ops. The test passes-by-skipping.

**Step 1: Replace the existing test with a mobile-viewport version**

Replace the existing test (lines `35-59`) with:

```tsx
  it("clears editing state when the mobile edit sheet is dismissed via onOpenChange(false)", () => {
    // Polish 3.5: after the desktop sheet fix, the sheet is only mounted
    // on mobile. Switch the viewport to mobile so the sheet actually
    // exists in the DOM and the X-button contract is preserved.
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
      matches: true,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }))

    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...fields[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    // On mobile, clicking a card opens the sheet (not inline expansion).
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    expect(screen.getByRole("dialog", { name: /Editar: Inicial/i })).toBeInTheDocument()
    // The new contract: pressing the sheet's X button must clear editing state.
    const sheetContent = document.querySelector("[data-slot=sheet-content]")
    expect(sheetContent).toBeInTheDocument()
    const closeBtn = sheetContent!.querySelector("[data-slot=sheet-close]") as HTMLElement
    expect(closeBtn).toBeInTheDocument()
    fireEvent.click(closeBtn)
    // No dialog should remain.
    expect(screen.queryByRole("dialog", { name: /Editar: Inicial/i })).not.toBeInTheDocument()
    // And no card should be in expanded state on the canvas.
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
    // With one canvas (chosen by viewport), both collapsed cards remain.
    expect(screen.getAllByTestId("field-card-collapsed")).toHaveLength(fields.length)
  })
```

**Step 2: Run the test to verify it fails (RED)**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx -t "clears editing state when the mobile edit sheet is dismissed"`
Expected: FAIL — the test now asserts `expect(sheetContent).toBeInTheDocument()` (no silent skip), and on the current code the sheet is mounted on desktop too, so the dialog query at the top fails because the viewport is desktop. **The test must fail in a way that drives the fix.** Adjust the assertion to be RED on the current state but GREEN after the code change in Task 3.

**The simplest path:** revert the `vi.spyOn` and keep the test as it was, but add a new Task 2 test for desktop. Then in Task 3, apply the code change, and in Task 4, mark both tests as GREEN.

Actually — **follow the simpler path**: keep the existing test's structure mostly intact (with the `if (sheetContent)` guard so it doesn't fail on desktop). The fix is the code change. The state test still serves as a desktop-mode regression catcher. Then add Task 2 (new desktop test) as the explicit assertion of the user's requirement. The state test gets a smaller update: change the comment to acknowledge the fix and update the assertion to verify the desktop-mode behavior (no sheet in DOM).

**Replacement for the test (revised):**

```tsx
  it("clears editing state when the desktop inline editor is dismissed via onDone", () => {
    // Polish 3.5: the edit sheet is mobile-only now. On desktop, clicking
    // a card expands the inline editor; the X button is no longer in the
    // DOM. This test now exercises the desktop contract: clicking Concluído
    // (onDone) inside the inline editor clears the editing state.
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
    // The edit sheet must NOT be mounted on desktop.
    expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()
    // Concluído in the inline editor clears editing state.
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
    expect(screen.getAllByTestId("field-card-collapsed")).toHaveLength(fields.length)
  })
```

**Step 2 (revised): Run the test to verify it fails (RED)**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx -t "clears editing state when the desktop inline editor is dismissed"`
Expected: FAIL — on the current code, the sheet IS mounted on desktop, so `expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()` fails. After Task 3, the sheet is not mounted, and the assertion passes.

**Step 3: Commit (defer — bundle with Task 2 and Task 3)**

Do NOT commit yet. This task is part of Commit 4 with Tasks 2 and 3.

---

## Task 2: Add new desktop test for the "no sheet on desktop" contract (3.12)

**Files:**
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx` (append a new test in the existing `describe("FormBuilderTab", …)` block, just before the closing `})` at the end)

**Context:** The user's requirement is "Sheet só mobile, inline só desktop." The new test directly asserts this contract: clicking a card on desktop expands the inline editor AND does NOT mount the edit sheet. This is the regression-catcher for the fix.

**Step 1: Append a new test to `FormBuilderTab.test.tsx`**

Find the end of the `describe("FormBuilderTab", …)` block (the last test ends at line 132 with `})` followed by the closing `})` of the describe). Insert a new test just before the closing `})`:

```tsx
  // Polish 3.5: on desktop, the edit sheet is mobile-only. Clicking a
  // card expands the inline editor; the sheet must NOT mount.
  it("desktop: clicking a card expands the inline editor and does NOT mount the edit sheet", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])

    // The inline editor is the single editing surface on desktop.
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()

    // The bottom sheet must not be in the DOM on desktop.
    expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()
    expect(screen.queryByRole("dialog", { name: /Editar:/i })).toBeNull()
  })
```

**Step 2: Run the test to verify it fails (RED)**

Run: `npm run test -- src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx -t "desktop: clicking a card expands the inline editor"`
Expected: FAIL — on the current code, the sheet IS mounted on desktop, so the second `expect` (`expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()`) fails.

**Step 3: Commit (defer — bundle with Task 3)**

Do NOT commit yet.

---

## Task 3: Move `<FormBuilderEditSheet>` inside the `isMobile` branch (3.10)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx:247-279`

**Context:** Lines `272-279` render the `<FormBuilderEditSheet>` block outside the `isMobile` branch, on every viewport. The fix moves it inside the `isMobile` branch at line `247` (after the sticky "Adicionar campo" button, before the closing `</div>` of the mobile branch).

**Step 1: Cut the `<FormBuilderEditSheet>` block from lines 272-279**

In `src/views/trips/manage/form-builder/FormBuilderTab.tsx`, delete these lines:

```tsx
        <FormBuilderEditSheet
          field={expandedFieldWithPending}
          open={editingFieldId !== null}
          onOpenChange={(open) => { if (!open) setEditingFieldId(null) }}
          onPatch={(p) => editingFieldId && onPatch(editingFieldId, p)}
          onDone={onDone}
          onArchive={() => editingFieldId && onArchive(editingFieldId)}
        />
```

**Step 2: Paste the block inside the `isMobile` branch, after the sticky "Adicionar campo" button**

In `src/views/trips/manage/form-builder/FormBuilderTab.tsx`, after the sticky "Adicionar campo" button (which ends with `</div>` at line 246, before the closing `</div>` of the mobile branch at line 247), insert the `<FormBuilderEditSheet>` block.

The mobile branch becomes:

```tsx
        {isMobile ? (
          <div className="md:hidden">
            <FormBuilderCanvas
              active={displayActive}
              archived={archived}
              expandedFieldId={null}
              autoSaveStatus={autoSaveStatus}
              autoSaveError={autoSaveError}
              onCardClick={onCardClick}
              onPatch={onPatch}
              onDone={onDone}
              onArchive={onArchive}
              onReinstate={onReinstate}
              onAddClick={() => setMobileAddOpen(true)}
            />
            <div className="sticky bottom-16 -mx-4 border-t border-foreground/10 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
              <Button
                onClick={() => setMobileAddOpen(true)}
                className="w-full min-h-11 gap-2"
                data-testid="add-field-mobile"
              >
                <Plus className="size-4" strokeWidth={2} /> Adicionar campo
              </Button>
            </div>
            <FormBuilderEditSheet
              field={expandedFieldWithPending}
              open={editingFieldId !== null}
              onOpenChange={(open) => { if (!open) setEditingFieldId(null) }}
              onPatch={(p) => editingFieldId && onPatch(editingFieldId, p)}
              onDone={onDone}
              onArchive={() => editingFieldId && onArchive(editingFieldId)}
            />
          </div>
        ) : (
```

**Step 3: Run all form-builder tests to verify GREEN**

Run: `npm run test -- src/views/trips/manage/form-builder`
Expected: all tests pass, including:
- `FormBuilderTab.test.tsx` (the existing mobile test + the new desktop test)
- `FormBuilderTab.state.test.tsx` (the rewritten state test)
- `FormBuilderTab.a11y.test.tsx` (focus moves to Rótulo — unchanged behavior, both editors share `FormBuilderFieldEditor` and its `labelRef`)
- `FormBuilderTab.dnd.test.tsx` (sidebar add — unchanged)
- `FormBuilderCanvas.test.tsx`, `FormBuilderCanvas.dnd.test.tsx`, `FormBuilderCanvas.dnd.workstream-d.test.tsx`
- `FormBuilderEditSheet.test.tsx` (4 isolated tests, unchanged)
- `FormBuilderSidebar.test.tsx`, `FormBuilderAddDrawer.test.tsx`
- `test-utils.test.tsx`

**Step 4: Commit — Commit 4 of Polish 3 (the Polish 3.5 commit)**

```bash
git add src/views/trips/manage/form-builder/FormBuilderTab.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx
git commit -m "polish(form-builder): edit sheet is mobile-only — desktop uses inline editor exclusively

3.10 move <FormBuilderEditSheet> from line 272 (outside the isMobile
     branch) to line 247 (inside the isMobile branch, after the
     sticky Adicionar campo button)
3.11 rewrite FormBuilderTab.state.test.tsx:35-59 to assert the
     desktop-mode contract (no sheet in DOM, Concluído clears the
     inline editor's expanded state) instead of the now-obsolete
     X-button contract on a desktop-mounted sheet
3.12 add FormBuilderTab.test.tsx regression test that asserts:
     on desktop, clicking a card expands the inline editor AND the
     bottom sheet is NOT in the DOM

Before this change, FormBuilderEditSheet mounted on every viewport.
On desktop, this caused double rendering: clicking a card expanded
the inline FormBuilderFieldCard AND opened a bottom sheet, both
mounting the same FormBuilderFieldEditor. Result: two Concluído
buttons, two focus traps, an aria-hidden inert wrapper on the
inline editor (base-ui sheet focus trap).

After this change, the sheet lives only inside the isMobile branch
(FormBuilderTab.tsx:223-247). The useMediaQuery hook's
isResolved-gated skeleton (line 211) ensures the sheet never appears
in the SSR HTML. AGENTS.md responsive-rendering rule preserved.

The existing mobile test in FormBuilderTab.test.tsx:111-132
(\"mobile: clicking a card opens the sheet instead of expanding
inline\") continues to pass — the mobile canvas still passes
expandedFieldId={null} and the sheet still opens on click."
```

**Step 5: Run full lint + typecheck + tests + build**

Run: `npm run lint && npm run test:coverage && npm run build`
Expected: 0 lint errors, ≥75% coverage, build OK.

---

## Task 4: Visual verification (desktop screenshot)

**Context:** The user's complaint is visual. After Commit 4 lands, capture a fresh desktop-viewport screenshot to confirm the inline editor is the only editing surface.

**Step 1: Spin up a desktop-viewport dogfood session**

Use agent-browser (or the existing dogfood capture script) to:
1. Set viewport to 1280×800 (desktop).
2. Open the trip form builder at `/trips/{TRIP_ID}/form`.
3. Click the first custom-field card to expand the editor.
4. Screenshot the page.
5. Save to `.dogfood/screenshots/polish-3.5-desktop-inline-edit.png`.

**Step 2: Verify the screenshot**

Open the screenshot and confirm:
- The inline editor is expanded (Rótulo/Texto de ajuda/Obrigatório/Tipo de resposta/Arquivar/Concluído are visible inside the card, in the canvas).
- The bottom sheet is **not** visible at the bottom of the screen.
- The sidebar is visible on the right (Adicionar campo, search, 4 categories).
- The canvas is otherwise unchanged (5 fixed cards + custom cards).

**Step 3: If the screenshot still shows the sheet, debug**

The most likely culprit is that the dev server cached the old JS. Hard-reload and re-capture. If the issue persists, the sheet render path may need investigation.

**Step 4: No code commit for this task**

This task is verification only.

---

## Task 5: PR housekeeping

**Step 1: Push the branch**

```bash
git push origin feat/form-builder-public-refinement
```

**Step 2: Comment on PR #12 with the Polish 3.5 summary**

```bash
gh pr comment 12 --body "Polish 3.5 ready: edit sheet is now mobile-only. On desktop, the inline FormBuilderFieldCard.expanded is the single editing surface; the bottom sheet is not mounted. See docs/plans/2026-06-11-form-builder-polish-3-design.md (Polish 3.5 section)."
```

---

## Definition of Done

- Commit 4 lands: 1 production change (move sheet inside `isMobile` branch) + 2 test changes (state test rewrite + new desktop test).
- All form-builder tests pass: `FormBuilderTab.test.tsx`, `FormBuilderTab.state.test.tsx`, `FormBuilderTab.a11y.test.tsx`, `FormBuilderTab.dnd.test.tsx`, `FormBuilderCanvas*`, `FormBuilderEditSheet.test.tsx`, `FormBuilderSidebar.test.tsx`, `FormBuilderAddDrawer.test.tsx`, `test-utils.test.tsx`.
- `npm run lint` clean, `npm run test:coverage` ≥75%, `npm run build` OK.
- Desktop-viewport dogfood screenshot captured at `.dogfood/screenshots/polish-3.5-desktop-inline-edit.png` confirms the inline editor is the only editing surface.
- PR #12 updated with Polish 3.5 summary.
