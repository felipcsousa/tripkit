# Form Builder Editorial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the `/trips/[tripId]/form` form-builder from card-grid AI-slop into the Editorial Concierge system established by `editorial-redesign` — hairline rows, single Panel for the expanded editor, mono numerics, no glassmorphism, working keyboard reorder, bottom-sheet mobile drawers, ghost-placeholder labels, and archive confirmation for fields with responses.

**Architecture:** Layout-first migration. Collapse the cardwall to hairline rows + one Panel-when-expanded (Task A1); remove the redundant AddZone entry point (Task A2); flatten the sticky bar (Task A3). Extract a shared `<FieldPalette>` so the desktop rail and the mobile bottom sheet consume the same content (Task B1). Fix keyboard reorder with a dedicated grip handle + `sortableKeyboardCoordinates` (Task C1). Swap destructive auto-label for a ghost placeholder (Task D1) and add archive confirmation when a field has responses (Task D2). Land the four system-level fixes first: extend DESIGN.md §2 with success/info Named Rules (Task E3), enforce mono on archived counts (Task E1), drop Fraunces from SheetTitle globally (Task E2), and swap SheetContent's `shadow-lg` for `shadow-md` (Task E4).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, shadcn/ui (base-nova), @dnd-kit/core ^6.3.1 + @dnd-kit/sortable ^10.0.0, Vitest + Testing Library.

**Branch:** `feat/form-builder-editorial`, branched from `feat/editorial-redesign` (consumes its tokens: `--border-hairline`, dark Button variant, Fraunces/Manrope/Mono wiring).

**Spec / critique:** `.impeccable/critique/<latest>_src-app-app-trips-tripid-form-page-tsx.md` (score 20/40, 2×P0, 2×P1).

**Depends on:** `editorial-redesign` cycle having shipped its token + primitive layer (`--border-hairline`, `Button.dark`, `font-mono` utility). Tasks E2/E4 touch the same `sheet.tsx` primitive but are independent of editorial-redesign's scope.

---

## File Map

### Modify

- `docs/design.md` — §2 Named Rules: add `success` and `info` rows; §4 Shadow Vocabulary: confirm `shadow-md` is the modal/sheet shadow (no `shadow-lg`). (Task E3, E4 doc)
- `src/components/ui/sheet.tsx:56` — `shadow-lg` → `shadow-md`. (Task E4)
- `src/components/ui/sheet.tsx:108` — remove `font-heading` from SheetTitle (inherit Manrope). (Task E2)
- `src/components/trips/form-builder-archived-section.tsx:30,40` — add `font-mono` to both counts. (Task E1)
- `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx` — split: extract palette content to `<FieldPalette>`, keep `<aside>` wrapper as `<DesktopFieldRail>` with cream surface + hairline left border (per A1). (Task A1, B1)
- `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx:58,67` — canvas padding `py-8 md:py-10`; remove `FormBuilderAddZone` import + render. (Task A2)
- `src/views/trips/manage/form-builder/FormBuilderTab.tsx` — remove `mobileAddOpen` state + `FormBuilderAddDrawer` direct render (B1 replaces it); sticky bar `bg-card` flat (A3); keyboard sensor `sortableKeyboardCoordinates` (C1). (Tasks A3, B1, C1)
- `src/components/trips/form-builder-field-card.tsx` — collapsed: hairline row (drop `rounded-xl border bg-card`); expanded: keep single Panel; add grip handle `<button>` with scoped listeners; remove `role="button"`/`onKeyDown`/`{...listeners}` from card body. (Tasks A1, C1)
- `src/components/trips/form-builder-empty.tsx` — drop dashed card; hairline section + inline CTA. (Task A2)
- `src/components/trips/form-builder-add-zone.tsx` — DELETE (replaced by sidebar + sticky mobile). (Task A2)
- `src/components/trips/form-builder-field-editor.tsx:115-157,199-206` — remove `autoLabeled` lock-out + onBlur write; `placeholder={suggestedLabel}`; add confirm gate before `onArchive`. (Tasks D1, D2)
- `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx` — already `side="bottom"`; no change beyond SheetTitle inheritance. (Task E2 covers it)

### Create

- `src/views/trips/manage/form-builder/FieldPalette.tsx` — presentational content (header + search + 4 categories + 8 buttons). Agnostic to surface. (Task B1)
- `src/views/trips/manage/form-builder/DesktopFieldRail.tsx` — `<aside>` wrapper: cream `bg-background`, hairline `border-l border-border-hairline`, sticky, renders `<FieldPalette>`. (Task B1)
- `src/views/trips/manage/form-builder/FieldAddDrawer.tsx` — bottom-sheet wrapper (`side="bottom"`, snap, max-h) that renders `<FieldPalette>`. Replaces `FormBuilderAddDrawer`. (Task B1)
- `src/components/trips/form-builder-archive-confirm.tsx` — confirm dialog (Sheet `side="bottom"` + desktop center overrides, mirroring `RevenueExitConfirmDialog`). Shows field label + mono response count. (Task D2)
- `src/components/ui/grip-handle.tsx` — 24×24 `<button>` with `GripVertical` icon, accepts `{...listeners} {...attributes}` props. (Task C1)

### Delete

- `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx` — after `DesktopFieldRail` + `FieldPalette` exist (shim during migration). (Task B1)
- `src/views/trips/manage/form-builder/FormBuilderAddDrawer.tsx` — after `FieldAddDrawer` exists (shim during migration). (Task B1)
- `src/components/trips/form-builder-add-zone.tsx` — once canvas no longer references it. (Task A2)

### Tests (modify/create)

- `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx` — rename → `FieldPalette.test.tsx`; assert content renders without `hidden md:block`.
- `src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx` — rename → `FieldAddDrawer.test.tsx`; assert `side="bottom"`, content visible.
- `src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx` — assert no AddZone rendered; empty state is hairline section.
- `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx` — assert keyboard sensor uses `sortableKeyboardCoordinates`; grip handle is the only drag target.
- `src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx` — update: drag originates from grip handle, not card body.
- `src/components/trips/__tests__/form-builder-archive-confirm.test.tsx` — new; assert dialog renders when `responseCount > 0`, not when 0.
- `src/components/trips/__tests__/form-builder-field-editor.test.tsx` — new; assert onBlur does NOT write label; placeholder is the suggested label.

---

## Task E3: Extend DESIGN.md §2 Named Rules (doc, unblocks E3 code acceptance)

**Files:**
- Modify: `docs/design.md` (§2 Named Rules)
- Test: none (doc change)

**Why first:** The AutoSaveIndicator already ships green/blue. This task endorses them in the design system so the code is correct-by-doc before any code task touches status colors. Pure doc, zero code risk, builds the foundation.

- [ ] **Step 1: Read current §2 Named Rules** in `docs/design.md`. Confirm it lists only: Yellow = create, Dark = react, Terracota = problem, Destructive red = delete.

- [ ] **Step 2: Add two Named Rules** after the existing four, same voice/format:

```markdown
**The Success Rule.** Success green (`#16A34A`) marks an asynchronous
operation that completed as expected — the "Salvo" pill in
AutoSaveIndicator, a confirmed payment. Reserved for confirming an action
the user just took landed. Never on idle surfaces, never on CTAs, never
decorative. Success is a moment, not a state.

**The Info Rule.** Info blue (`#2563EB`) marks an asynchronous operation
in progress — the "Salvando…" pill with spinner in AutoSaveIndicator, a
sync running. Reserved for transient "something is happening" feedback.
Never on idle surfaces, never on CTAs. Info ends when the operation ends;
an info indicator that never disappears is a bug.
```

- [ ] **Step 3: Update the "One Voice Rule" summary line** to reference six roles, not four:

```markdown
**The One Voice Rule.** Status colors carry semantic load, not visual
decoration. Yellow = create. Dark = react. Terracota = problem to
investigate. Destructive red = delete. Success green = operation
confirmed. Info blue = operation in progress. Each color does one thing;
a color doing two things is a color that does nothing well.
```

- [ ] **Step 4: Verify AutoSaveIndicator is now spec-compliant** — read `src/components/trips/auto-save-indicator.tsx:28-30`, confirm `success` and `info` map to the new Named Rules. No code change here; this task only endorses existing code.

- [ ] **Step 5: Commit**

```bash
git add docs/design.md
git commit -m "docs: extend DESIGN.md §2 with success/info Named Rules"
```

---

## Task E1: Enforce mono on archived section counts

**Files:**
- Modify: `src/components/trips/form-builder-archived-section.tsx:30,40`
- Test: `src/components/trips/__tests__/form-builder-archived-section.test.tsx` (create)

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-archived-section.test.tsx
import { render, screen } from "@testing-library/react"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field = (overrides: Partial<FormFieldRow & { responseCount: number }> = {}):
  FormFieldRow & { responseCount: number } => ({
  id: "f1", trip_id: "t1", label: "Restrição", type: "short_text",
  sort_order: 0, is_required: false, help_text: null, options: null,
  created_at: "", updated_at: "", deleted_at: null, responseCount: 3,
  ...overrides,
})

describe("FormBuilderArchivedSection mono rule", () => {
  it("renders header count in mono", () => {
    render(<FormBuilderArchivedSection fields={[field()]} onReinstate={() => {}} />)
    const header = screen.getByText(/Arquivados/)
    const count = header.parentElement?.querySelector(".font-mono")
    expect(count).toHaveTextContent("1")
  })

  it("renders per-field response count in mono", () => {
    render(<FormBuilderArchivedSection fields={[field({ responseCount: 3 })]} onReinstate={() => {}} />)
    const counts = document.querySelectorAll(".font-mono")
    expect(counts.length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/3 respostas/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archived-section.test.tsx`
Expected: FAIL — `.font-mono` not found on count spans.

- [ ] **Step 3: Apply mono to both counts** in `form-builder-archived-section.tsx`:

Line 30 (header):
```tsx
<Archive className="size-3.5" aria-hidden="true" /> Arquivados <span className="font-mono">({fields.length})</span>
```

Line 39-41 (body):
```tsx
<span className="ml-2 font-mono text-xs text-muted-foreground">
  {f.responseCount} resposta{f.responseCount === 1 ? "" : "s"}
</span>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archived-section.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/trips/form-builder-archived-section.tsx src/components/trips/__tests__/form-builder-archived-section.test.tsx
git commit -m "fix(form-builder): enforce mono on archived counts per DESIGN.md §3"
```

---

## Task E2: Drop Fraunces from SheetTitle (global)

**Files:**
- Modify: `src/components/ui/sheet.tsx:103-114`
- Test: `src/components/ui/__tests__/sheet.test.tsx` (create)

**Scope:** Global — affects ~9 Sheets (lead-drawer, template-picker, receivables filtros, mark-as-paid, submissions bulk, revenue-exit, lead-status-change, + 2 form-builder). All are modal chrome (Title-role = Manrope per DESIGN.md §3), none editorial.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/ui/__tests__/sheet.test.tsx
import { render, screen } from "@testing-library/react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

describe("SheetTitle typography", () => {
  it("does not apply the display (Fraunces) font", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Título do modal</SheetTitle>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    )
    const title = screen.getByText("Título do modal")
    // font-heading = Fraunces; must NOT be present
    expect(title.className).not.toMatch(/font-heading/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/ui/__tests__/sheet.test.tsx`
Expected: FAIL — className still contains `font-heading`.

- [ ] **Step 3: Remove `font-heading`** from `sheet.tsx:108`:

```tsx
// before
className={cn("font-heading text-base font-medium text-foreground", className)}
// after
className={cn("text-base font-medium text-foreground", className)}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/ui/__tests__/sheet.test.tsx`
Expected: PASS.

- [ ] **Step 5: Run full Sheet-consuming test suite** to catch regressions:

Run: `npx vitest run src/components/trips/__tests__/revenue-exit-confirm-dialog.test.tsx src/components/leads/__tests__/manual-lead-drawer.test.tsx 2>/dev/null || npx vitest run src/components`
Expected: PASS (no behavioral change — only the typeface).

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/sheet.tsx src/components/ui/__tests__/sheet.test.tsx
git commit -m "fix(ui): drop Fraunces from SheetTitle per DESIGN.md §3 (Title=Manrope)"
```

---

## Task E4: Swap SheetContent `shadow-lg` → `shadow-md` (global)

**Files:**
- Modify: `src/components/ui/sheet.tsx:56`
- Modify: `docs/design.md` (§4 Shadow Vocabulary — confirm `shadow-md` is the sheet/modal shadow)
- Test: extend `src/components/ui/__tests__/sheet.test.tsx` from Task E2

**Scope:** Same global blast radius as E2. DESIGN.md §4 lists only `shadow-sm` (menus/popovers) and `shadow-md` (drag affordances, modal backdrops). `shadow-lg` is not approved; SheetContent is modal-class.

- [ ] **Step 1: Extend the E2 test** with a shadow assertion:

```tsx
it("uses shadow-md (not shadow-lg) on content", () => {
  render(
    <Sheet open>
      <SheetContent data-testid="sheet-content" />
    </Sheet>
  )
  const content = screen.getByTestId("sheet-content")
  expect(content.className).toMatch(/shadow-md/)
  expect(content.className).not.toMatch(/shadow-lg/)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/ui/__tests__/sheet.test.tsx`
Expected: FAIL — className contains `shadow-lg`, not `shadow-md`.

- [ ] **Step 3: Edit `sheet.tsx:56`** — replace `shadow-lg` with `shadow-md`:

```tsx
// before
"... text-sm text-popover-foreground shadow-lg transition duration-200 ..."
// after
"... text-sm text-popover-foreground shadow-md transition duration-200 ..."
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/ui/__tests__/sheet.test.tsx`
Expected: PASS.

- [ ] **Step 5: Doc confirmation** — in `docs/design.md` §4, add a line under `shadow-md`:

```markdown
- **`shadow-md`** (`0 4px 12px rgba(0,0,0,0.06)`): reserved for drag
  affordances, modal backdrops, and Sheet/Dialog content (the modal-class
  overlays).
```

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/sheet.tsx src/components/ui/__tests__/sheet.test.tsx docs/design.md
git commit -m "fix(ui): use shadow-md on SheetContent per DESIGN.md §4"
```

---

## Task A1: Collapse cardwall to hairline rows + Panel-when-expanded

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`
- Modify: `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx:74` (wrap spacing)
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx:78` (sidebar surface — full cream/hairline in Task B1; here just drop `bg-card` to stop competing)
- Modify: `src/components/trips/form-builder-archived-section.tsx` (outer → hairline section, inner items → hairline rows)
- Modify: `src/components/trips/form-builder-empty.tsx` (defer to A2)
- Test: `src/components/trips/__tests__/form-builder-field-card.test.tsx` (rewrite the styling assertions)

**Decision (A1 grill):** Collapsed field = hairline row (`border-t border-border-hairline py-3`, no `bg-card`, no `rounded-xl`). Expanded field = ONE Panel (`bg-card border rounded-xl p-5`) — the editor with 5+ inputs is a genuinely contained unit per DESIGN.md §5. Archived section = hairline section with hairline rows inside (no nested cards). Sidebar loses `bg-card` here; full cream treatment lands in B1.

- [ ] **Step 1: Write the failing test for the collapsed card styling**

```tsx
// src/components/trips/__tests__/form-builder-field-card.test.tsx
import { render, screen } from "@testing-library/react"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow & { responseCount: number } = {
  id: "f1", trip_id: "t1", label: "Restrição", type: "short_text",
  sort_order: 0, is_required: false, help_text: null, options: null,
  created_at: "", updated_at: "", deleted_at: null, responseCount: 0,
}

describe("FormBuilderFieldCard hairline row", () => {
  it("collapsed: uses hairline border, not a rounded card", () => {
    const { container } = render(
      <FormBuilderFieldCard field={field} expanded={false}
        onClick={() => {}} onPatch={() => {}} onDone={() => {}} onArchive={() => {}} />
    )
    const card = container.querySelector("[data-testid='field-card-collapsed']")
    expect(card?.className).toMatch(/border-border-hairline/)
    expect(card?.className).not.toMatch(/rounded-xl/)
    expect(card?.className).not.toMatch(/bg-card/)
  })

  it("expanded: uses a single Panel (rounded card)", () => {
    const { container } = render(
      <FormBuilderFieldCard field={field} expanded
        onClick={() => {}} onPatch={() => {}} onDone={() => {}} onArchive={() => {}} />
    )
    const card = container.querySelector("[data-testid='field-card-expanded']")
    expect(card?.className).toMatch(/rounded-xl/)
    expect(card?.className).toMatch(/bg-card/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-card.test.tsx`
Expected: FAIL — collapsed card still has `rounded-xl bg-card`.

- [ ] **Step 3: Rewrite `form-builder-field-card.tsx` collapsed branch** (lines 55-108). Keep the data attributes, drop the card chrome:

```tsx
return (
  <div
    ref={sortable.setNodeRef}
    style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}
    data-testid="field-card-collapsed"
    data-field-id={field.id}
    data-sort-order={field.sort_order}
    data-sortable-id={field.id}
    data-dragging={sortable.isDragging || undefined}
    aria-expanded={expanded}
    aria-controls={editorId}
    className={cn(
      "group border-t border-border-hairline py-3 transition-colors hover:bg-muted/30 cursor-pointer",
      sortable.isDragging && "opacity-60"
    )}
    onClick={onClick}
    {...sortable.attributes}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onClick()
      }
    }}
    // NOTE: sortable.listeners are scoped to the grip handle (Task C1),
    // NOT spread on the card body — this is what prevents Space from
    // double-firing (expand + drag-start).
  >
    <div className="flex items-center gap-2">
      {/* Grip handle slot — wired in Task C1 */}
      {field.label && field.label !== "Sem rótulo" ? (
        <span className="truncate text-sm font-medium">{field.label}</span>
      ) : (
        <>
          <span className="truncate text-sm font-medium italic text-muted-foreground">
            Sem rótulo
          </span>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            clique para renomear
          </span>
        </>
      )}
      {field.is_required && <RequiredIndicator />}
      {field.responseCount !== undefined && field.responseCount > 0 && (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
        </span>
      )}
      <span className="ml-auto shrink-0 rounded-md bg-foreground/5 px-2 py-0.5 text-xs text-foreground/80">
        {TYPE_LABEL[field.type as FormFieldType] ?? field.type}
      </span>
    </div>
    {field.help_text && (
      <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
    )}
  </div>
)
```

The expanded branch (lines 30-49) stays a Panel: `rounded-xl border border-border bg-card p-5` — no change.

- [ ] **Step 4: Drop the first-child hairline** — the first collapsed row would otherwise get a double hairline (canvas hairline at FormBuilderCanvas.tsx:67 + the row's own `border-t`). Add `first:border-t-0`-equivalent OR ensure the canvas's `border-t border-border-hairline my-6` divider is the section break and rows sit beneath it without their own top border on the first. Simplest: keep row `border-t` and remove the canvas divider's redundant line, OR use `-mt-px` on the first row. Recommended: change canvas divider to `my-6` margin only (drop its `border-t`) since the first row's `border-t` now serves as the section break:

```tsx
// FormBuilderCanvas.tsx:67
<div className="my-6" aria-hidden="true" />
```

- [ ] **Step 5: Rewrite archived section** — outer becomes a hairline section, inner items become hairline rows:

```tsx
// form-builder-archived-section.tsx
return (
  <section className="mt-8 border-t border-border-hairline pt-6">
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={open}
      aria-controls={listId}
    >
      <span className="flex items-center gap-2">
        <Archive className="size-3.5" aria-hidden="true" /> Arquivados <span className="font-mono">({fields.length})</span>
      </span>
      <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
    </button>
    <ul id={listId} className="divide-y divide-border-hairline" hidden={!open}>
      {fields.map((f) => (
        <li key={f.id} className="flex items-center justify-between py-2.5 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-medium">{f.label}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {f.responseCount} resposta{f.responseCount === 1 ? "" : "s"}
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onReinstate(f.id)}>
            <RotateCcw className="size-3.5" /> Restaurar
          </Button>
        </li>
      ))}
    </ul>
  </section>
)
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-card.test.tsx src/components/trips/__tests__/form-builder-archived-section.test.tsx`
Expected: PASS.

- [ ] **Step 7: Run the full form-builder suite + snapshot** to catch the canvas spacing regression:

Run: `npx vitest run src/views/trips/manage/form-builder/ src/components/trips/__tests__/form-builder-`
Expected: PASS (update any snapshot that asserted the old card chrome).

- [ ] **Step 8: Commit**

```bash
git add src/components/trips/form-builder-field-card.tsx src/components/trips/form-builder-archived-section.tsx src/views/trips/manage/form-builder/FormBuilderCanvas.tsx src/components/trips/__tests__/
git commit -m "refactor(form-builder): collapse cardwall to hairline rows per DESIGN.md §1"
```

---

## Task A2: Remove AddZone; empty state becomes hairline section

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx` (remove AddZone import + render)
- Modify: `src/components/trips/form-builder-empty.tsx` (hairline section + inline CTA)
- Delete: `src/components/trips/form-builder-add-zone.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`

**Decision (A2 grill):** Sidebar (desktop) + sticky mobile (B1) are the only add entry points. AddZone ghost card removed. Empty state becomes a hairline section with the existing copy + an inline "Adicionar campo" link that calls `onAddClick` (which opens the mobile drawer / focuses desktop sidebar).

- [ ] **Step 1: Write the failing test**

```tsx
// in FormBuilderCanvas.test.tsx
it("does not render the AddZone card", () => {
  const { container } = render(
    <FormBuilderCanvas
      active={[/* one field */]} archived={[]}
      expandedFieldId={null} onCardClick={() => {}} onPatch={() => {}}
      onDone={() => {}} onArchive={() => {}} onReinstate={() => {}}
      onAddClick={() => {}}
    />
  )
  expect(container.querySelector("[data-testid='add-zone']")).toBeNull()
})

it("empty state is a hairline section, not a dashed card", () => {
  const { container } = render(
    <FormBuilderCanvas
      active={[]} archived={[]}
      expandedFieldId={null} onCardClick={() => {}} onPatch={() => {}}
      onDone={() => {}} onArchive={() => {}} onReinstate={() => {}}
      onAddClick={() => {}}
    />
  )
  const empty = container.querySelector("[data-testid='form-builder-empty']")
  expect(empty?.className).toMatch(/border-border-hairline/)
  expect(empty?.className).not.toMatch(/rounded-xl/)
  expect(empty?.className).not.toMatch(/border-dashed/)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Remove AddZone from canvas** — in `FormBuilderCanvas.tsx`, delete the import (line 7) and the `<FormBuilderAddZone onClick={onAddClick} />` render (line 93). The `onAddClick` prop stays on the canvas only if the empty state uses it (Step 4).

- [ ] **Step 4: Rewrite empty state** in `form-builder-empty.tsx`:

```tsx
"use client"

import { Plus } from "lucide-react"

export function FormBuilderEmpty({ onAddClick }: { onAddClick?: () => void }) {
  return (
    <div
      data-testid="form-builder-empty"
      className="border-t border-border-hairline py-6"
    >
      <p className="text-sm font-medium">Sem campos personalizados</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Os campos fixos (nome, email, telefone) já cobrem o básico. Use a barra
        lateral à direita para adicionar perguntas específicas desta viagem.
      </p>
      {onAddClick && (
        <button
          type="button"
          onClick={onAddClick}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline md:hidden"
        >
          <Plus className="size-3.5" /> Adicionar campo
        </button>
      )}
    </div>
  )
}
```

Wire `onAddClick` from canvas → empty state in the `active.length === 0` branch:

```tsx
{active.length === 0 ? (
  <FormBuilderEmpty onAddClick={onAddClick} />
) : ( /* ...existing SortableContext... */ )}
```

The inline CTA is `md:hidden` (mobile-only) because desktop has the always-visible sidebar.

- [ ] **Step 5: Delete `form-builder-add-zone.tsx`** — confirm no remaining imports:

Run: `rg "form-builder-add-zone" src/ app/`
Expected: no matches. Then `git rm src/components/trips/form-builder-add-zone.tsx`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add -A src/views/trips/manage/form-builder/FormBuilderCanvas.tsx src/components/trips/form-builder-empty.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx
git rm src/components/trips/form-builder-add-zone.tsx
git commit -m "refactor(form-builder): remove redundant AddZone, empty state to hairline"
```

---

## Task A3: Flatten mobile sticky bar (`bg-card` + hairline, no blur)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx:241-249`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`

**Decision (A3 grill):** `bg-card` (paper, advances from cream) + `border-t border-border-hairline`. No `backdrop-blur`, no `bg-background/80`, no opacity. DESIGN.md §4: depth via tonal layering, not blur. The sticky bar survives (it's the mobile reveal of the sidebar per A2).

- [ ] **Step 1: Write the failing test**

```tsx
it("mobile sticky add bar is flat (no backdrop-blur, no opacity)", () => {
  // mock useMediaQuery to return isMobile=true
  const { container } = render(<FormBuilderTab tripId="t1" active={[]} archived={[]} />)
  const sticky = container.querySelector("[data-testid='add-field-mobile-bar']")
  expect(sticky?.className).not.toMatch(/backdrop-blur/)
  expect(sticky?.className).not.toMatch(/bg-background\/[0-9]/)
  expect(sticky?.className).toMatch(/bg-card/)
  expect(sticky?.className).toMatch(/border-border-hairline/)
})
```

Add `data-testid="add-field-mobile-bar"` to the sticky wrapper in Step 3.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Rewrite the sticky bar** at `FormBuilderTab.tsx:241`:

```tsx
<div
  data-testid="add-field-mobile-bar"
  className="sticky bottom-16 -mx-4 border-t border-border-hairline bg-card px-4 py-3"
>
  <Button
    onClick={() => setMobileAddOpen(true)}
    className="w-full min-h-11 gap-2"
    data-testid="add-field-mobile"
  >
    <Plus className="size-4" strokeWidth={2} /> Adicionar campo
  </Button>
</div>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderTab.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx
git commit -m "fix(form-builder): flatten mobile sticky bar (no glassmorphism) per DESIGN.md §4"
```

---

## Task B1: Extract `<FieldPalette>`; rail + bottom-sheet wrappers

**Files:**
- Create: `src/views/trips/manage/form-builder/FieldPalette.tsx`
- Create: `src/views/trips/manage/form-builder/DesktopFieldRail.tsx`
- Create: `src/views/trips/manage/form-builder/FieldAddDrawer.tsx`
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx` (swap imports; render `<DesktopFieldRail>` on desktop, `<FieldAddDrawer>` on mobile)
- Delete (after shim): `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`, `FormBuilderAddDrawer.tsx`
- Test: rename/rewrite `FormBuilderSidebar.test.tsx` → `FieldPalette.test.tsx`; rename `FormBuilderAddDrawer.test.tsx` → `FieldAddDrawer.test.tsx`

**Decision (B1 grill):** `FieldPalette` is the presentational content (header + search + 4 categories + 8 buttons), agnostic to surface. `DesktopFieldRail` is the `<aside>` wrapper: cream `bg-background`, hairline `border-l border-border-hairline`, sticky. `FieldAddDrawer` is the bottom-sheet wrapper: `side="bottom"`, snap, max-h, renders `<FieldPalette>`. This kills the empty-drawer bug (sidebar's `hidden md:block` no longer wraps the palette) and lands `side="bottom"`.

- [ ] **Step 1: Write the failing test for FieldPalette rendering without `hidden`**

```tsx
// src/views/trips/manage/form-builder/__tests__/FieldPalette.test.tsx
import { render, screen } from "@testing-library/react"
import { FieldPalette } from "@/views/trips/manage/form-builder/FieldPalette"

describe("FieldPalette", () => {
  it("renders all 8 field types visible on any viewport", () => {
    render(<FieldPalette onAdd={() => {}} />)
    // The 8 types
    for (const label of ["Resposta curta", "Parágrafo", "Escolha única",
                         "Múltipla escolha", "Número", "Data", "Email", "Telefone"]) {
      expect(screen.getByText(label)).toBeVisible()
    }
  })

  it("does not hide itself on mobile (no hidden class on root)", () => {
    const { container } = render(<FieldPalette onAdd={() => {}} />)
    expect(container.firstChild).not.toHaveClass("hidden")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FieldPalette.test.tsx`
Expected: FAIL — `FieldPalette` does not exist.

- [ ] **Step 3: Create `FieldPalette.tsx`** — extract the presentational content from `FormBuilderSidebar.tsx` lines 67-107 (the `CATEGORIES` constant, `SidebarButton`, the search + filtered list). No `hidden`, no `bg-card`, no `<aside>` wrapper — just the content:

```tsx
// src/views/trips/manage/form-builder/FieldPalette.tsx
"use client"

import { useMemo, useState } from "react"
import { TextCursor, AlignLong, CircleDot, CheckSquare, Hash, Calendar, Mail, Phone, Search, Plus } from "lucide-react"
import { useDraggable } from "@dnd-kit/core"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { FormFieldType } from "@/domains/trips"

const CATEGORIES = [ /* ...identical to FormBuilderSidebar.tsx:12-29... */ ]

function PaletteButton({ type, label, Icon, onAdd }: {
  type: FormFieldType; label: string; Icon: typeof TextCursor; onAdd: (t: FormFieldType) => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `sidebar:${type}` })
  return (
    <Button
      ref={setNodeRef}
      variant="ghost"
      data-testid="field-type-button"
      data-draggable-id={`sidebar:${type}`}
      aria-label={`Adicionar campo ${label}`}
      {...attributes} {...listeners}
      onClick={() => onAdd(type)}
      className={cn(
        "group w-full min-h-11 justify-start gap-2.5 rounded-md px-2 py-1.5 text-foreground focus-visible:bg-muted md:min-h-0",
        isDragging && "opacity-50 cursor-grabbing"
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
      <span className="truncate">{label}</span>
      <Plus className="ml-auto size-3.5 shrink-0 text-transparent transition-colors group-hover:text-muted-foreground" strokeWidth={1.75} />
    </Button>
  )
}

export function FieldPalette({ onAdd }: { onAdd: (type: FormFieldType) => void }) {
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => { /* ...identical to FormBuilderSidebar.tsx:69-75... */ }, [query])
  return (
    <div className="space-y-1 px-2 py-3">
      <div className="relative px-2 pb-2 md:px-0 md:pb-0 md:pt-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar" aria-label="Buscar tipo de campo"
          className="h-10 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:text-sm"
        />
      </div>
      {filtered.map((cat, i) => (
        <div key={cat.label} className={cn(i > 0 && "pt-3 mt-3 border-t border-border-hairline")}>
          <p className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">{cat.label}</p>
          <div className="grid grid-cols-1 gap-0.5">
            {cat.items.map(({ type, label, Icon }) => (
              <PaletteButton key={type} type={type} label={label} Icon={Icon} onAdd={onAdd} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Create `DesktopFieldRail.tsx`** — the `<aside>` wrapper with cream + hairline per A1:

```tsx
// src/views/trips/manage/form-builder/DesktopFieldRail.tsx
import { FieldPalette } from "./FieldPalette"
import type { FormFieldType } from "@/domains/trips"

export function DesktopFieldRail({ onAdd }: { onAdd: (type: FormFieldType) => void }) {
  return (
    <aside
      data-testid="form-builder-sidebar"
      className="hidden md:sticky md:top-16 md:z-20 md:max-h-[100dvh] md:self-start md:block md:w-[300px] md:shrink-0 md:overflow-y-auto md:border-l md:border-border-hairline md:bg-background"
    >
      <div className="border-b border-border-hairline p-4">
        <p className="text-sm font-semibold">Adicionar campo</p>
        <p className="text-xs text-muted-foreground">Toque ou arraste para o canvas.</p>
      </div>
      <FieldPalette onAdd={onAdd} />
    </aside>
  )
}
```

- [ ] **Step 5: Create `FieldAddDrawer.tsx`** — bottom-sheet wrapper:

```tsx
// src/views/trips/manage/form-builder/FieldAddDrawer.tsx
"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FieldPalette } from "./FieldPalette"
import type { FormFieldType } from "@/domains/trips"

export function FieldAddDrawer({ open, onOpenChange, onAdd }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (type: FormFieldType) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto p-0 gap-0">
        <SheetHeader className="border-b border-border-hairline">
          <SheetTitle>Adicionar campo</SheetTitle>
        </SheetHeader>
        <FieldPalette onAdd={(type) => { onAdd(type); onOpenChange(false) }} />
      </SheetContent>
    </Sheet>
  )
}
```

- [ ] **Step 6: Wire into `FormBuilderTab.tsx`** — replace imports and renders:

```tsx
// imports (replace FormBuilderSidebar + FormBuilderAddDrawer)
import { DesktopFieldRail } from "./DesktopFieldRail"
import { FieldAddDrawer } from "./FieldAddDrawer"

// desktop branch (was: <FormBuilderSidebar onAdd={onAdd} />)
<DesktopFieldRail onAdd={onAdd} />

// bottom-level render (was: <FormBuilderAddDrawer ...>)
<FieldAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
```

- [ ] **Step 7: Write the FieldAddDrawer test** asserting `side="bottom"` and content visible:

```tsx
// src/views/trips/manage/form-builder/__tests__/FieldAddDrawer.test.tsx
it("renders as a bottom sheet with palette content", () => {
  render(<FieldAddDrawer open onOpenChange={() => {}} onAdd={() => {}} />)
  const content = document.querySelector("[data-slot='sheet-content']") as HTMLElement
  expect(content?.getAttribute("data-side")).toBe("bottom")
  expect(screen.getByText("Resposta curta")).toBeInTheDocument()
})
```

- [ ] **Step 8: Run all palette + drawer tests**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FieldPalette.test.tsx src/views/trips/manage/form-builder/__tests__/FieldAddDrawer.test.tsx`
Expected: PASS.

- [ ] **Step 9: Delete the old files** (after confirming nothing else imports them):

Run: `rg "FormBuilderSidebar|FormBuilderAddDrawer" src/ app/`
Expected: no matches outside the two files themselves. Then:

```bash
git rm src/views/trips/manage/form-builder/FormBuilderSidebar.tsx
git rm src/views/trips/manage/form-builder/FormBuilderAddDrawer.tsx
git rm src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx
git rm src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx
```

- [ ] **Step 10: Run the full form-builder suite**

Run: `npx vitest run src/views/trips/manage/form-builder/`
Expected: PASS.

- [ ] **Step 11: Commit**

```bash
git add -A src/views/trips/manage/form-builder/
git commit -m "refactor(form-builder): extract FieldPalette, bottom-sheet mobile drawer"
```

---

## Task C1: Grip handle + `sortableKeyboardCoordinates`

**Files:**
- Create: `src/components/ui/grip-handle.tsx`
- Modify: `src/components/trips/form-builder-field-card.tsx` (add grip, scope listeners)
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx:6,72-75` (import + wire sensor)
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx`, `FormBuilderCanvas.dnd.test.tsx`

**Decision (C1 grill):** Dedicated `<GripHandle>` (GripVertical 24×24 `<button>`) à esquerda da row colapsada. `{...listeners}` scoped ao handle, não ao card body. Body mantém `role=button` + `onKeyDown(expand)`. Sensor ganha `coordinateGetter: sortableKeyboardCoordinates`. Resolve: double-activation no Space, keyboard reorder, discoverability.

- [ ] **Step 1: Create `grip-handle.tsx`**

```tsx
// src/components/ui/grip-handle.tsx
import { GripVertical } from "lucide-react"
import { cn } from "@/lib/utils"
import type { KeyboardCoordinatesGetter } from "@dnd-kit/core"
import type { DraggableAttributes, SyntheticListenerMap } from "@dnd-kit/core"

/**
 * Dedicated drag handle. Listeners and attributes from dnd-kit are
 * scoped HERE, not spread on the card body — this is what lets the
 * card body keep its own onClick/onKeyDown (expand) without Space
 * double-firing (expand + drag-start).
 *
 * Visually muted at rest, foreground on hover/focus. Meets 24×24 hit
 * target; mobile bumps to 44×44 via min-h-11.
 */
export function GripHandle({
  listeners,
  attributes,
  className,
}: {
  listeners?: SyntheticListenerMap
  attributes?: DraggableAttributes
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label="Arrastar para reordenar"
      {...attributes}
      {...listeners}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground/50 transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:size-6",
        className
      )}
    >
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  )
}
```

- [ ] **Step 2: Write the failing test for keyboard reorder**

```tsx
// FormBuilderTab.a11y.test.tsx (extend)
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"

it("wires sortableKeyboardCoordinates on the KeyboardSensor", () => {
  // The sensor config object passed to useSensor(KeyboardSensor, ...)
  // must include coordinateGetter: sortableKeyboardCoordinates.
  // Assert via the rendered behavior: Tab to grip, Space, ArrowDown
  // should trigger a reorder (call reorderFormFieldsAction).
  // (Full integration test — see existing FormBuilderTab.dnd.test.tsx
  // for the reorder mock pattern.)
  // This test fails today because the sensor lacks the coordinate getter.
})
```

(Implement the assertion to match the project's existing dnd test pattern — typically mocking `reorderFormFieldsAction` and asserting it fires after keyboard activation. See `FormBuilderCanvas.dnd.test.tsx` for the mock setup.)

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx`
Expected: FAIL — keyboard reorder does not fire.

- [ ] **Step 4: Wire `sortableKeyboardCoordinates`** in `FormBuilderTab.tsx`:

```tsx
// line 6-7 — add the import
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable"

// lines 72-75 — add the coordinate getter
const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
)
```

- [ ] **Step 5: Mount the grip handle in the collapsed card** and remove `{...sortable.listeners}` from the card body (line 80):

```tsx
// form-builder-field-card.tsx — inside the collapsed return, at the top of the flex row:
<div className="flex items-center gap-2">
  <GripHandle listeners={sortable.listeners} attributes={sortable.attributes} />
  {/* ...existing label / required / count / type chip... */}
</div>
```

Remove `{...sortable.listeners}` from the card body `<div>` (line 80). Keep `{...sortable.attributes}` on the body if dnd-kit needs the `role`/`aria` there; otherwise move both to the grip. Recommended: move BOTH to the grip — the grip is now the drag affordance; the body is purely a click target.

- [ ] **Step 6: Update `FormBuilderCanvas.dnd.test.tsx`** — drag now originates from the grip handle, not the card body. Adjust the drag-simulation to fire `pointerDown` on `[aria-label="Arrastar para reordenar"]`.

- [ ] **Step 7: Run the full dnd + a11y suite**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/components/ui/grip-handle.tsx src/components/trips/form-builder-field-card.tsx src/views/trips/manage/form-builder/FormBuilderTab.tsx src/views/trips/manage/form-builder/__tests__/
git commit -m "fix(form-builder): working keyboard reorder via grip handle + coordinateGetter"
```

---

## Task D1: Ghost-placeholder label (remove destructive onBlur write)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx:111-159`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx` (create)

**Decision (D1 grill):** `placeholder={suggestedLabel}` on the input. `onBlur` does nothing. `autoLabeled` state + `setAutoLabeled` removed entirely. Canvas "Sem rótulo" + badge preserved. Preserves user intent (empty = explicit draft), scaffold via placeholder.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-field-editor.test.tsx
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderFieldEditor } from "@/components/trips/form-builder-field-editor"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f1", trip_id: "t1", label: "", type: "short_text",
  sort_order: 0, is_required: false, help_text: null, options: null,
  created_at: "", updated_at: "", deleted_at: null,
}

describe("FormBuilderFieldEditor ghost placeholder", () => {
  it("shows the suggested label as placeholder, not as value", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={() => {}} onDone={() => {}} onArchive={() => {}} />)
    const input = screen.getByLabelText("Rótulo") as HTMLInputElement
    expect(input.value).toBe("")
    expect(input.placeholder).toBe("Resposta curta 1")
  })

  it("does NOT patch the label on blur when empty", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={() => {}} onArchive={() => {}} />)
    const input = screen.getByLabelText("Rótulo")
    fireEvent.blur(input)
    expect(onPatch).not.toHaveBeenCalledWith(expect.objectContaining({ label: expect.any(String) }))
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: FAIL — onBlur writes the label.

- [ ] **Step 3: Rewrite the label field** in `form-builder-field-editor.tsx`:

Remove `autoLabeled` state (line 123), the reset effect (lines 124-127), and the entire `onBlur` handler (lines 152-156). Replace the input with:

```tsx
<div>
  <label htmlFor={`label-${field.id}`} className="text-sm font-medium">Rótulo</label>
  <input
    id={`label-${field.id}`}
    ref={labelRef}
    defaultValue={field.label}
    maxLength={200}
    placeholder={suggestedLabel}
    onChange={(e) => onPatch({ label: e.target.value })}
    className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
  />
</div>
```

Note: `labelRef.current?.select()` on mount (line 117) stays — pre-selecting existing text on focus is fine; it only matters when there IS text. With an empty default value + placeholder, select() is a no-op.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/trips/form-builder-field-editor.tsx src/components/trips/__tests__/form-builder-field-editor.test.tsx
git commit -m "fix(form-builder): ghost-placeholder label, remove destructive onBlur write"
```

---

## Task D2: Archive confirmation when `responseCount > 0`

**Files:**
- Create: `src/components/trips/form-builder-archive-confirm.tsx`
- Create: `src/components/trips/__tests__/form-builder-archive-confirm.test.tsx`
- Modify: `src/components/trips/form-builder-field-editor.tsx:195-208` (accept `responseCount`, gate `onArchive`)
- Modify: `src/components/trips/form-builder-field-card.tsx` (pass `responseCount` into editor)

**Decision (D2 grill):** Confirm dialog (Sheet `side="bottom"` + desktop center overrides, mirroring `RevenueExitConfirmDialog`) only when `responseCount > 0`. Number in mono (DESIGN.md §3). Empty field (`responseCount === 0`) archives directly — reversible, no cost.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-archive-confirm.test.tsx
import { render, screen, fireEvent } from "@testing-library/react"
import { ArchiveConfirm } from "@/components/trips/form-builder-archive-confirm"

describe("ArchiveConfirm", () => {
  it("renders the field label and mono response count", () => {
    render(<ArchiveConfirm label="Restrição alimentar" responseCount={2} onCancel={() => {}} onConfirm={() => {}} />)
    expect(screen.getByText(/Restrição alimentar/)).toBeInTheDocument()
    const count = screen.getByText(/2 respostas/)
    expect(count.className).toMatch(/font-mono/)
  })

  it("calls onConfirm when the destructive button is clicked", () => {
    const onConfirm = vi.fn()
    render(<ArchiveConfirm label="X" responseCount={1} onCancel={() => {}} onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole("button", { name: /Arquivar/ }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })
})
```

Also, in `form-builder-field-editor.test.tsx`, add:

```tsx
it("opens ArchiveConfirm when responseCount > 0 and Arquivar is clicked", () => {
  const onArchive = vi.fn()
  render(<FormBuilderFieldEditor field={{ ...field, responseCount: 5 }} onPatch={() => {}} onDone={() => {}} onArchive={onArchive} />)
  fireEvent.click(screen.getByText("Arquivar"))
  // Confirm dialog appears, onArchive NOT yet called
  expect(screen.getByText(/5 respostas/)).toBeInTheDocument()
  expect(onArchive).not.toHaveBeenCalled()
})

it("archives directly when responseCount === 0", () => {
  const onArchive = vi.fn()
  render(<FormBuilderFieldEditor field={{ ...field, responseCount: 0 }} onPatch={() => {}} onDone={() => {}} onArchive={onArchive} />)
  fireEvent.click(screen.getByText("Arquivar"))
  expect(onArchive).toHaveBeenCalledOnce()
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archive-confirm.test.tsx src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Create the confirm component** — mirror `RevenueExitConfirmDialog`:

```tsx
// src/components/trips/form-builder-archive-confirm.tsx
"use client"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"

export function ArchiveConfirm({ label, responseCount, onCancel, onConfirm }: {
  label: string
  responseCount: number
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onCancel() }}>
      <SheetContent
        side="bottom"
        className="gap-0 md:max-w-md md:!start-1/2 md:!end-auto md:!bottom-auto md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl border border-destructive/30 bg-background"
      >
        <SheetHeader className="p-5 pb-0">
          <SheetTitle>Arquivar “{label}”?</SheetTitle>
          <SheetDescription>
            Este campo tem <span className="font-mono">{responseCount}</span> resposta{responseCount === 1 ? "" : "s"}. Ele deixa de aparecer no formulário público, mas os dados existentes ficam. Você pode restaurar a qualquer momento.
          </SheetDescription>
        </SheetHeader>
        <SheetFooter className="mt-0 md:flex-row gap-2 px-5 pb-5 pt-4">
          <Button variant="ghost" onClick={onCancel} className="flex-1">Cancelar</Button>
          <Button variant="destructive" onClick={onConfirm} className="flex-1">Arquivar</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
```

- [ ] **Step 4: Thread `responseCount` into the editor** and gate the archive click:

```tsx
// form-builder-field-editor.tsx — props
export function FormBuilderFieldEditor({
  field,
  editorId,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow & { responseCount?: number }
  // ...rest unchanged
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const count = field.responseCount ?? 0
  // ...
  // Arquivar button onClick (was: onClick={onArchive}):
  onClick={() => {
    if (count > 0) setConfirmOpen(true)
    else onArchive()
  }}
  // ...at the end of the component:
  {confirmOpen && (
    <ArchiveConfirm
      label={field.label?.trim() || suggestedLabel}
      responseCount={count}
      onCancel={() => setConfirmOpen(false)}
      onConfirm={() => { setConfirmOpen(false); onArchive() }}
    />
  )}
```

- [ ] **Step 5: Pass `responseCount` from the card** in `form-builder-field-card.tsx` — the expanded branch renders `<FormBuilderFieldEditor field={field} .../>` where `field` already carries `responseCount` (the card's prop type includes it). Confirm the type flows through.

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archive-confirm.test.tsx src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/components/trips/form-builder-archive-confirm.tsx src/components/trips/form-builder-field-editor.tsx src/components/trips/form-builder-field-card.tsx src/components/trips/__tests__/
git commit -m "feat(form-builder): confirm before archiving fields with responses"
```

---

## Final Verification (before merge)

- [ ] **Run the full form-builder suite:** `npx vitest run src/views/trips/manage/form-builder/ src/components/trips/__tests__/form-builder-`
- [ ] **Run the full project test suite with coverage:** `npm run test:coverage` (thresholds: lines/statements/functions ≥75%, branches ≥70%)
- [ ] **Lint:** `npm run lint`
- [ ] **Type-check + build:** `npm run build`
- [ ] **Visual diff (browser):** open `/trips/<tripId>/form` on desktop + mobile viewport; screenshot before/after; confirm: no cardwall, hairline rows, grip handles visible, sticky bar flat, mobile drawer is bottom sheet, Fraunces gone from modal titles.
- [ ] **A11y manual pass:** Tab through the canvas; confirm grip handle is reachable; Space on grip starts drag; Space on body expands; arrow keys reorder.
- [ ] **Update CURRENT.md** — if `editorial-redesign` has shipped by merge time, point CURRENT.md at `form-builder-editorial`; otherwise leave it pointing at `editorial-redesign` and note this cycle ran in parallel.

---

## Execution Order (dependency-resolved)

```
E3 (doc)        — independent, no code risk
E1 (mono)       — independent, trivial
E2 (SheetTitle) — independent, global
E4 (shadow)     — independent, global (after E2 for combined sheet.tsx commit hygiene; or standalone)
A1 (cardwall)   — foundational; A2, A3, B1, C1 all build on the hairline row
A2 (AddZone)    — depends on A1 (empty state is a hairline section)
A3 (sticky)     — depends on A2 (sticky survives as the mobile reveal)
B1 (palette)    — depends on A1 (rail is cream + hairline); standalone architecturally
C1 (grip)       — depends on A1 (grip mounts on the hairline row)
D1 (placeholder) — independent of layout
D2 (confirm)    — independent of layout
```

Recommended batching for subagent-driven execution:
- **Batch 1 (system fixes, parallel-safe):** E3, E1, E2, E4
- **Batch 2 (layout rewrite, sequential):** A1 → A2 → A3
- **Batch 3 (independent features, parallel-safe after A1):** B1, C1, D1, D2
