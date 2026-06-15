# Polish 2 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Apply 9 atomic polish-2 changes to the form-builder and the public form: 4 editor visual fixes, 3 canvas polish changes, 3 design-system promotions.

**Architecture:** Same `feat/form-builder-public-refinement` branch (1 PR with 3 commits). Each commit is independently revertable. TDD-first per commit.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, shadcn/ui primitives, lucide-react, Manrope font.

**Reference:** `docs/plans/2026-06-11-form-builder-polish-2-design.md`

---

# Commit 1 — Visual fixes in the field editor (4 changes)

## Task 1.1: Sheet title (rename to "Editar: {label}")

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx`
- Modify (if assertions break): `src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`

### Step 1: Update the Sheet title

In `FormBuilderEditSheet.tsx`, the `<SheetTitle>Editar campo</SheetTitle>` is at line 26. Replace with:

```tsx
<SheetTitle>
  {field ? `Editar: ${field.label?.trim() || TYPE_LABEL[field.type] || "campo"}` : "Editar campo"}
</SheetTitle>
```

Add the import at the top of the file:
```tsx
import { TYPE_LABEL } from "@/domains/trips/schemas/form-field"
```

(Verify the import path — `TYPE_LABEL` is the local map in `form-builder-field-editor.tsx` and `form-builder-field-card.tsx`. If it's not exported from the schema, you may need to redefine it locally in the sheet, or export it. The simplest: re-define a minimal `TYPE_LABEL` map in the sheet file, or import it from `form-builder-field-card` if exported. Look at how `form-builder-field-card.tsx` does it and mirror.)

### Step 2: Update test assertions

`FormBuilderEditSheet.test.tsx` likely has a test that asserts `getByText("Editar campo")` or `getByRole("heading", { name: "Editar campo" })`. Update to expect `Editar: ${field.label}` (or the fallback for empty labels). Write a new test for the empty-label fallback if not present.

```tsx
it("uses the field label in the sheet title when present", () => {
  render(<FormBuilderEditSheet field={field} open onOpenChange={...} onPatch={...} onDone={...} onArchive={...} />)
  expect(screen.getByRole("heading", { name: /Editar: Email/ })).toBeInTheDocument()
})

it("falls back to the type label when the field label is empty", () => {
  const emptyLabelField = { ...field, label: "" }
  render(<FormBuilderEditSheet field={emptyLabelField} open ... />)
  expect(screen.getByRole("heading", { name: /Editar: Resposta curta/ })).toBeInTheDocument()
})
```

### Step 3: Run tests

```bash
npm test -- src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx
```

Expected: green.

### Step 4: Commit

```bash
git add src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx \
        src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx
git commit -m "polish(form-builder): sheet title becomes 'Editar: {label}'

The previous 'Editar campo' was pure noise — the user already
knows they're editing. Now the title names the field being edited
(e.g. 'Editar: Como soube da viagem?') with a fallback to the type
label (e.g. 'Editar: Resposta curta') when the label is empty."
```

## Task 1.2: Type select with visible label

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx`

### Step 1: Restructure the bottom row

In `form-builder-field-editor.tsx`, the current bottom row has Obrigatório + Type select inline. Find it (around line 165-177) and make the Type label visible:

```tsx
<div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" className="size-4 rounded border-input" />
    <span>Obrigatório</span>
  </label>
  <div className="flex items-center gap-2">
    <label htmlFor={`type-${field.id}`} className="text-sm text-muted-foreground">Tipo de resposta</label>
    <select
      id={`type-${field.id}`}
      defaultValue={field.type}
      onChange={(e) => onPatch({ type: e.target.value as FormFieldType })}
      className="h-9 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {TYPE_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  </div>
</div>
```

(`field.id` is available in the editor's `field` prop. The label's `htmlFor` connects to the select's `id`.)

### Step 2: Run tests

```bash
npm test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx
```

Expected: green. If the test asserts on `getByLabelText("Tipo")` (the old hidden label), update to `getByLabelText("Tipo de resposta")`.

### Step 3: Commit

```bash
git add src/components/trips/form-builder-field-editor.tsx
git commit -m "polish(form-builder): Type select gets visible 'Tipo de resposta' label

The select was sitting in the bottom row without a visible label,
making it look like an afterthought. Now it has 'Tipo de resposta'
to the left, pairing visually with the 'Obrigatório' checkbox.

htmlFor connects the label to the select for screen readers and
click-to-focus."
```

## Task 1.3: Arquivar as ghost text-link

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx`

### Step 1: Update the bottom action row

Find the Arquivar/Concluído row (around line 178-188). Change Arquivar from `<Button variant="ghost" size="sm">` to a `button` element with text-link styling:

```tsx
<div className="flex items-center justify-between border-t border-border pt-3">
  <button
    type="button"
    onClick={onArchive}
    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors"
  >
    <Trash2 className="size-3" />
    Arquivar
  </button>
  <Button onClick={onDone} size="sm">Concluído</Button>
</div>
```

The Arquivar becomes a styled `<button>` (not a `Button` component) with the trash icon + small text, muted by default, destructive on hover. The Concluído stays as the primary `Button` (right). The hierarchy is now clear: secondary action on the left, primary action on the right.

### Step 2: Update test

The test in `form-builder-field-editor.test.tsx` likely does `screen.getByRole("button", { name: /Arquivar/i }).click()`. That still works (the new element is a `<button>` with accessible name "Arquivar"). Verify, no test change needed.

### Step 3: Run + commit

```bash
npm test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx
```

```bash
git add src/components/trips/form-builder-field-editor.tsx
git commit -m "polish(form-builder): Arquivar becomes a ghost text-link

Destructive action at lower visual weight. Trash icon + small text,
muted by default, destructive on hover. Concluído stays as the
primary button on the right. Hierarchy clear: secondary on left,
primary on right."
```

## Task 1.4: Copy audit on editor buttons

**Files:**
- (no code change if strings are already calm)

### Step 1: Audit

Check the current strings:
- "Rótulo" ✓ (functional)
- "Texto de ajuda" ✓
- "Adicionar texto de ajuda" (placeholder) ✓
- "Obrigatório" ✓
- "Tipo de resposta" (new) ✓
- "Concluído" ✓
- "Arquivar" ✓

No rewrites needed — all functional, no AI tells. (If you spot something during this audit, fix it. Otherwise just confirm.)

### Step 2: Commit (only if changes)

If no changes: no commit.

If a small change: include it in Task 1.3's commit (don't make a separate commit for a single string change).

---

# Commit 2 — Canvas polish + a11y fix (3 changes)

## Task 2.1: Highlight active card (TDD)

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`

### Step 1: Add the test

In `form-builder-field-card.test.tsx`, add:

```tsx
it("highlights the card with border-primary/50 and shadow when expanded", () => {
  render(<FormBuilderFieldCard field={fields[0]} expanded onClick={...} onPatch={...} onDone={...} onArchive={...} />)
  const card = screen.getByTestId("field-card-expanded")
  expect(card.className).toMatch(/\bborder-primary\/50\b/)
  expect(card.className).toMatch(/\bshadow-sm\b/)
})
```

(Adjust the props to match the existing test's render signature.)

### Step 2: Run the test (red)

```bash
npm test -- src/components/trips/__tests__/form-builder-field-card.test.tsx
```

Expected: FAIL — the card doesn't have those classes yet.

### Step 3: Apply the change

In `form-builder-field-card.tsx`, the expanded card has `className="animate-in fade-in-0 slide-in-from-top-2 duration-200 rounded-xl border-2 border-primary bg-card p-5 shadow-sm"`. It already has `border-2 border-primary shadow-sm`. The highlight is for the COLLAPSED card when it's the active one (so the user sees a visual feedback that THIS card is being edited, not the others).

Wait — the collapsed card represents the "not yet being edited" state, and the expanded card IS the "being edited" state (with its own styling). The "highlight" is to differentiate the active card from inactive cards when there are multiple cards in the list AND the user is currently editing one.

So the change is: when `expanded === true`, the **collapsed** version is no longer rendered (only expanded), so the highlight applies to nothing... unless the user is using the mobile Sheet (where the canvas doesn't expand at all). In that case, the user clicked a card, the Sheet opens, and the canvas card should show the highlight.

So: when `expanded === true` (whether it's a desktop inline expansion or a mobile selection indicator), the card gets `border-primary/50 shadow-sm`. But in the desktop case, the card IS the expanded editor (the `if (expanded)` branch renders the editor inline). So the highlight only matters in the mobile case where the card stays collapsed but is selected.

Apply the change to the collapsed card (the non-expanded branch) AND to the expanded card:

For the collapsed card (the else branch, starting around line 107):
```tsx
<div
  className={cn(
    "group rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/40 cursor-pointer",
    expanded && "border-primary/50 shadow-sm"  // <-- new
    ...
  )}
>
```

For the expanded card, the existing styling already conveys the "active" state, no change needed.

### Step 4: Run test (green)

```bash
npm test -- src/components/trips/__tests__/form-builder-field-card.test.tsx
```

Expected: green.

### Step 5: Commit

```bash
git add src/components/trips/form-builder-field-card.tsx
git commit -m "polish(form-builder): highlight active card with border-primary/50

The collapsed card gets a subtle border-primary/50 + shadow-sm when
it's the active card (i.e. on mobile, where the editor opens in a
Sheet rather than inline). On desktop the expanded card already has
its own active styling, so no change there."
```

## Task 2.2: Auto-suggest label on blur (TDD-first)

**Files:**
- Modify: `src/components/trips/form-builder-field-editor.tsx`

### Step 1: Write the tests FIRST (red)

In `form-builder-field-editor.test.tsx`, add:

```tsx
const emptyLabelField: FormFieldRow = { ...field, label: "" }

it("auto-suggests a label on blur when the input is empty", () => {
  const onPatch = vi.fn()
  render(<FormBuilderFieldEditor field={emptyLabelField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
  const input = screen.getByLabelText("Rótulo") as HTMLInputElement
  fireEvent.blur(input)
  expect(onPatch).toHaveBeenCalledWith({ label: "Resposta curta 1" })
})

it("does not re-suggest if the user clears and blurs again", () => {
  const onPatch = vi.fn()
  render(<FormBuilderFieldEditor field={emptyLabelField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
  const input = screen.getByLabelText("Rótulo") as HTMLInputElement
  fireEvent.blur(input)  // first blur → suggests
  fireEvent.blur(input)  // second blur → does NOT suggest again
  expect(onPatch).toHaveBeenCalledTimes(1)
})

it("does not suggest if the user typed something", () => {
  const onPatch = vi.fn()
  render(<FormBuilderFieldEditor field={emptyLabelField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
  const input = screen.getByLabelText("Rótulo") as HTMLInputElement
  fireEvent.change(input, { target: { value: "Como soube" } })
  fireEvent.blur(input)
  expect(onPatch).not.toHaveBeenCalledWith(expect.objectContaining({ label: expect.anything() }))
})
```

### Step 2: Run the tests (red)

```bash
npm test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx
```

Expected: FAIL (the current code doesn't have the auto-suggest logic).

### Step 3: Apply the change

In `form-builder-field-editor.tsx`, add a state for `autoLabeled` (default false), and a `useEffect` that resets it when `field.id` changes. Then update the label input's `onBlur` handler:

```tsx
const [autoLabeled, setAutoLabeled] = useState(false)
useEffect(() => { setAutoLabeled(false) }, [field.id])

const suggestedLabel = useMemo(() => {
  return `${TYPE_LABEL[field.type] ?? field.type} ${field.sort_order + 1}`
}, [field.type, field.sort_order])
```

In the label input JSX:
```tsx
<input
  id={`label-${field.id}`}
  ref={labelRef}
  defaultValue={field.label}
  maxLength={200}
  onChange={(e) => {
    onPatch({ label: e.target.value })
    if (autoLabeled) setAutoLabeled(false)
  }}
  onBlur={(e) => {
    if (e.target.value === "" && !autoLabeled) {
      onPatch({ label: suggestedLabel })
      setAutoLabeled(true)
    }
  }}
  className="..."
/>
```

Add the necessary imports: `useState`, `useEffect`, `useMemo` from "react". (`useState` is already imported; add `useEffect, useMemo`.)

### Step 4: Run tests (green)

```bash
npm test -- src/components/trips/__tests__/form-builder-field-editor.test.tsx
```

Expected: green.

### Step 5: Commit

```bash
git add src/components/trips/form-builder-field-editor.tsx
git commit -m "polish(form-builder): auto-suggest label on blur when empty

When the user blurs the 'Rótulo' input and it's empty, the editor
patches the label with a generated name like 'Resposta curta 1'
(based on type + sort_order). One-shot: a flag prevents re-suggesting
after the user clears and blurs again. The flag resets when field.id
changes (new field) or when the user types a manual value.

Client-side only — the suggestion lives in the optimistic state, not
the server. If the user doesn't Concluído, it never persists."
```

## Task 2.3: Drop `role="img"` from the required dot

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`

### Step 1: Remove the role

In `form-builder-field-card.tsx`, find the two `<span className="size-1.5 ... rounded-full bg-destructive" role="img" aria-label="Obrigatório" />` (at line 80 and line 128). Remove `role="img"` from both.

### Step 2: Update test

In `form-builder-field-card.test.tsx`, find any assertion that uses `getByRole("img", { name: "Obrigatório" })` (likely from polish 1). Change to `getByLabelText("Obrigatório")` (which queries by accessible name, doesn't care about role).

### Step 3: Run + commit

```bash
npm test -- src/components/trips/__tests__/form-builder-field-card.test.tsx
```

```bash
git add src/components/trips/form-builder-field-card.tsx \
        src/components/trips/__tests__/form-builder-field-card.test.tsx
git commit -m "polish(form-builder): drop role='img' from required dot

The dot is presentational, not content. The 'aria-label' alone is
enough for screen readers. Removes an a11y false-positive flagged in
the polish 1 audit (C3)."
```

---

# Commit 3 — Design system extraction (3 changes)

## Task 3.1: Use `@/lib/format` everywhere (delete 6 inline helpers)

**Files:**
- Modify: `src/lib/format.ts` (add new functions)
- Modify: 6 files with inline `fmt`/`brl` helpers

### Step 1: Add new functions to `lib/format.ts`

Read the current `lib/format.ts`. It already has `formatCurrency`, `formatDate`, `formatDateRange`. Add:

```ts
export function formatDateTime(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatMonthYear(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(d)
}
```

### Step 2: Migrate each site

For each of the 6 files:
1. Remove the local `fmt`/`brl` helper.
2. Add `import { formatDate, formatDateTime, formatMonthYear, formatCurrency } from "@/lib/format"`.
3. Replace inline formatting with the imported function.

**Sites:**
- `src/views/trips/list/TripsList.tsx:9-15` — drop `fmt`/`brl` local helpers, use `formatCurrency` and `formatDate`.
- `src/views/trips/manage/overview/OverviewTab.tsx:10-14` — same.
- `src/components/trips/submissions-drawer.tsx:32-34` — drop local `fmt`, use `formatDateTime`.
- `src/components/trips/trip-card.tsx:7` — same.
- `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx:6` — drop `const dateFmt` and inline `Intl.DateTimeFormat`, use `formatDate` from `@/lib/format`.
- `src/views/trips/new/CreateTripForm.tsx:108` — drop the inline `(cents/100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })`, use `formatCurrency(cents)`.

### Step 3: Run tests

```bash
npm test
npm run typecheck
```

Expected: green. (Some tests might break if they assert on a specific format string — adjust as needed.)

### Step 4: Commit

```bash
git add src/lib/format.ts \
        src/views/trips/list/TripsList.tsx \
        src/views/trips/manage/overview/OverviewTab.tsx \
        src/components/trips/submissions-drawer.tsx \
        src/components/trips/trip-card.tsx \
        src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/page.tsx \
        src/views/trips/new/CreateTripForm.tsx
git commit -m "refactor: use @/lib/format everywhere — delete 6 inline helpers

The lib/format.ts utilities (formatCurrency, formatDate, formatDateRange)
existed but were reimplemented inline in 6 places. Adds formatDateTime
and formatMonthYear, then migrates all 6 sites to the centralized
helpers. Purely mechanical, no behavior change. High value: any
future i18n is now a one-file change."
```

## Task 3.2: Extract `<RequiredIndicator />` primitive + apply to 7 sites

**Files:**
- Create: `src/components/ui/required-indicator.tsx`
- Modify: 7 files (3 polish-1 sites + 4 missing sites)

### Step 1: Create the primitive

`src/components/ui/required-indicator.tsx`:

```tsx
import { cn } from "@/lib/utils"

export function RequiredIndicator({
  tone = "destructive",
  ariaLabel = "Obrigatório",
  className,
}: {
  tone?: "destructive" | "primary"
  ariaLabel?: string
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={ariaLabel}
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        tone === "destructive" ? "bg-destructive" : "bg-primary",
        className
      )}
    />
  )
}
```

### Step 2: Write the primitive's tests

`src/components/ui/__tests__/required-indicator.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { RequiredIndicator } from "@/components/ui/required-indicator"

describe("RequiredIndicator", () => {
  afterEach(cleanup)

  it("renders a destructive dot by default", () => {
    render(<RequiredIndicator />)
    const dot = screen.getByLabelText("Obrigatório")
    expect(dot.className).toMatch(/\bbg-destructive\b/)
  })

  it("renders a primary dot when tone is 'primary'", () => {
    render(<RequiredIndicator tone="primary" />)
    const dot = screen.getByLabelText("Obrigatório")
    expect(dot.className).toMatch(/\bbg-primary\b/)
  })

  it("uses a custom ariaLabel when provided", () => {
    render(<RequiredIndicator ariaLabel="Required" />)
    expect(screen.getByLabelText("Required")).toBeInTheDocument()
  })
})
```

Run the tests (green).

### Step 3: Migrate the 3 polish-1 sites

In `form-builder-field-card.tsx` and `form-builder-fixed-card.tsx`, replace the inline `<span>` dot with `<RequiredIndicator />`. Remove the `aria-label` and `className` from the inline span (the primitive bakes them in). Update the test files to import and use `getByLabelText("Obrigatório")` (already the case from polish 1).

### Step 4: Apply to the 4 missing sites

For each of the 4 sites that currently have NO visual required indicator, add `<RequiredIndicator />` after the label text:

- `CreateTripForm.tsx` — find the required field labels (around lines 53, 58, 64, 68, 75, 79) and add `<RequiredIndicator className="ml-1" />` after each `<label>` content (or inline with the label, depending on the layout).
- `trip-settings-form.tsx` — same pattern.
- `public-interest-form.tsx:246` — currently uses a `*` glyph in `<span className="ml-1 text-destructive" aria-hidden="true">*</span>`. Replace with `<RequiredIndicator className="ml-1" />`. The asterisk was `aria-hidden` (decorative), but the new dot has its own `aria-label="Obrigatório"`, so screen readers now correctly announce the requirement.

### Step 5: Run + commit

```bash
npm test
```

```bash
git add src/components/ui/required-indicator.tsx \
        src/components/ui/__tests__/required-indicator.test.tsx \
        src/components/trips/form-builder-field-card.tsx \
        src/components/trips/form-builder-fixed-card.tsx \
        src/components/trips/public-interest-form.tsx \
        src/views/trips/new/CreateTripForm.tsx \
        src/views/trips/manage/settings/SettingsTab.tsx \
        src/components/trips/__tests__/form-builder-field-card.test.tsx \
        src/components/trips/__tests__/form-builder-fixed-card.test.tsx \
        src/components/trips/__tests__/public-interest-form.a11y.test.tsx \
        src/views/trips/new/__tests__/CreateTripForm.test.tsx \
        src/views/trips/new/__tests__/CreateTripForm.fixes.test.tsx \
        src/views/trips/manage/settings/__tests__/trip-settings-form.test.tsx
git commit -m "refactor(ui): extract RequiredIndicator primitive + apply to 7 sites

The 1.5px destructive dot from polish 1 lived inline in 3 form-builder
files. Plus 4 other forms (CreateTripForm, trip-settings-form,
public-interest-form) had NO visual required indicator — they
relied on HTML 'required' alone or a hidden '*' glyph.

Extracts a <RequiredIndicator /> primitive with destructive/primary
tones, applies to all 7 sites. The public form's '*' becomes a
properly-labeled dot (screen readers now correctly announce
'Obrigatório' for required fields there too)."
```

## Task 3.3: Add `--surface-secondary` token + replace 7 sites

**Files:**
- Modify: `src/app/globals.css`
- Modify: 7 files (form-builder + dashboard)

### Step 1: Add the token

In `globals.css`, in the `:root` block (lines 67-122), find a good spot (after `--border-subtle` at line 119) and add:

```css
--surface-secondary: #F4F1EA;
```

In the `.dark` block (lines 124-177), after the corresponding dark token:

```css
--surface-secondary: #252218;
```

In the `@layer utilities` block (lines 233-240), add:

```css
.bg-surface-secondary { background-color: var(--surface-secondary) }
```

### Step 2: Migrate the 7 sites

For each site, replace `bg-muted/20` (or `/30` or `/40`) with `bg-surface-secondary`:

- `form-builder-fixed-card.tsx:14` (was `bg-muted/20`)
- `form-builder-empty.tsx:5` (was `bg-muted/20`)
- `form-builder-archived-section.tsx:18` (was `bg-muted/30`)
- `dashboard/pipeline.tsx:13` (was `bg-muted/30`)
- `dashboard/payments-table.tsx:22` (was `bg-muted/30`)
- `dashboard/groups-table.tsx:33` (was `bg-muted/30`)
- `form-builder-add-zone.tsx:11` (was `bg-card/40`)

For the 6 sites that were `bg-muted/N`, the swap is direct. For the last one (`bg-card/40` in the add zone), the semantic is "interactive surface that invites click" — the new token's secondary surface works for this too.

### Step 3: Run + commit

```bash
npm test
npm run typecheck
```

```bash
git add src/app/globals.css \
        src/components/trips/form-builder-fixed-card.tsx \
        src/components/trips/form-builder-empty.tsx \
        src/components/trips/form-builder-archived-section.tsx \
        src/components/dashboard/pipeline.tsx \
        src/components/dashboard/payments-table.tsx \
        src/components/dashboard/groups-table.tsx \
        src/components/trips/form-builder-add-zone.tsx
git commit -m "refactor(design-system): add --surface-secondary token, replace 7 bg-muted/N sites

The polished builder introduced 3 different 'bg-muted/20|30|40'
backgrounds for the 'secondary card' surface (fixed fields, empty
state, archived section, dashboard tables, add zone). Three opacities,
no semantic reason.

Adds a single --surface-secondary CSS variable (light: #F4F1EA,
dark: #252218) and a .bg-surface-secondary utility. Replaces all 7
sites. Dark-mode contrast verified."
```

---

## Definition of Done

- [ ] All 3 commits land cleanly on `feat/form-builder-public-refinement`
- [ ] `npm test` is green (286+ tests)
- [ ] `npm run typecheck` is clean
- [ ] `npm run lint` has 0 errors
- [ ] `npm run build` succeeds
- [ ] Design doc `docs/plans/2026-06-11-form-builder-polish-2-design.md` matches what was built

## Out of scope (do not do)

- A3 (status chip token)
- A5 (merge empty states)
- C1, C2 (a11y Sheet cross-cutting)
- Surviving uppercase-eyebrows in `FormBuilderCanvas.tsx:61,68` and `submissions-drawer.tsx:79,92`
- `border-foreground/10` vs `--border-subtle` reconciliation
- New design system (palette, typography)
- New icons
- New animations
- Anti-spam (issue #22)
- i18n / multi-language
- A11y audit beyond existing tests
