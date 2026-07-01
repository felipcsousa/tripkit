# FormBuilderTab Conditional Render — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the dual-canvas render in `FormBuilderTab` (desktop + mobile trees both mounted, hidden via CSS) with a single tree chosen by viewport via a new `useMediaQuery` hook.

**Architecture:** `useMediaQuery` returns `[matches, isResolved]`. `FormBuilderTab` early-returns a skeleton when `!isResolved` and branches on `isMobile` to render either the mobile or desktop JSX. State, auto-save, and DnD continue to live in `FormBuilderTab`. `FormBuilderEditSheet` and `FormBuilderAddDrawer` are still always rendered; their visibility is controlled by props so a resize with a sheet open keeps the sheet open.

**Tech Stack:** React 19, Next.js 16 app router, dnd-kit, vitest 4 + jsdom + @testing-library/react 16, Tailwind v4, shadcn/ui primitives, base-ui/react Dialog (for Sheet).

**Reference:** `docs/plans/2026-06-11-form-builder-conditional-render-design.md` is the design doc — read it first.

---

## Task 1: `useMediaQuery` hook (TDD)

**Files:**
- Create: `src/hooks/use-media-query.ts`
- Create: `src/hooks/__tests__/use-media-query.test.ts`

### Step 1: Write the failing test

```ts
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useMediaQuery } from "@/hooks/use-media-query"

describe("useMediaQuery", () => {
  const mockMatchMedia = (matches: boolean) => {
    const listeners: Array<(e: { matches: boolean }) => void> = []
    const mql = {
      matches,
      media: "",
      onchange: null,
      addEventListener: vi.fn((_e: string, cb: (e: { matches: boolean }) => void) => listeners.push(cb)),
      removeEventListener: vi.fn((_e: string, cb: (e: { matches: boolean }) => void) => {
        const idx = listeners.indexOf(cb)
        if (idx >= 0) listeners.splice(idx, 1)
      }),
      dispatchEvent: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }
    return { mql, listeners, fire: (v: boolean) => listeners.forEach((l) => l({ matches: v })) }
  }

  beforeEach(() => {
    // Replace the polyfill from vitest.setup.ts with a no-op so the
    // "no matchMedia" test can prove the null-on-mount contract.
    // Each test re-installs as needed.
    ;(window as unknown as { matchMedia?: unknown }).matchMedia = undefined
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("returns [null, false] on first render when matchMedia is missing", () => {
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([null, false])
  })

  it("returns [matches, true] after the effect runs when matchMedia is defined", () => {
    const { mql, listeners: _ } = mockMatchMedia(true)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([true, true])
  })

  it("re-renders with the new value when the query changes", () => {
    const { mql, fire } = mockMatchMedia(false)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { result } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(result.current).toEqual([false, true])
    act(() => fire(true))
    expect(result.current).toEqual([true, true])
  })

  it("removes its listener on unmount", () => {
    const { mql } = mockMatchMedia(false)
    vi.spyOn(window, "matchMedia").mockImplementation(() => mql as unknown as MediaQueryList)
    const { unmount } = renderHook(() => useMediaQuery("(min-width: 768px)"))
    expect(mql.addEventListener).toHaveBeenCalledWith("change", expect.any(Function))
    unmount()
    expect(mql.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function))
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/hooks/__tests__/use-media-query.test.ts`
Expected: FAIL — `useMediaQuery` does not exist.

### Step 3: Write minimal implementation

```ts
// src/hooks/use-media-query.ts
"use client"

import { useEffect, useState } from "react"

export function useMediaQuery(query: string): [boolean | null, boolean] {
  const [matches, setMatches] = useState<boolean | null>(null)
  const [isResolved, setIsResolved] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return
    }
    const mql = window.matchMedia(query)
    setMatches(mql.matches)
    setIsResolved(true)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [query])

  return [matches, isResolved]
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/hooks/__tests__/use-media-query.test.ts`
Expected: PASS — 4/4.

### Step 5: Commit

```bash
git add src/hooks/use-media-query.ts src/hooks/__tests__/use-media-query.test.ts
git commit -m "feat(hooks): add useMediaQuery returning [matches, isResolved]"
```

---

## Task 2: Test util `renderWithViewport`

**Files:**
- Create: `src/views/trips/manage/form-builder/__tests__/test-utils.tsx`

### Step 1: Write the failing test (smoke)

Create `src/views/trips/manage/form-builder/__tests__/test-utils.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { renderWithViewport } from "./test-utils"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = []

describe("renderWithViewport", () => {
  it("renders the form-builder-tab testid with default desktop", () => {
    render(renderWithViewport({ active: fields, archived: [] }))
    // Skeleton is shown because matchMedia polyfill returns matches:false,
    // so the hook resolves to [false, true] and renders the desktop JSX.
    // The desktop JSX contains the data-testid="form-builder-tab".
    expect(screen.queryByTestId("form-builder-tab")).toBeInTheDocument()
  })

  it("forces mobile when isMobile: true", () => {
    render(renderWithViewport({ active: fields, archived: [] }, { isMobile: true }))
    // Mobile JSX renders the sticky bottom add button (Adicionar campo),
    // not the desktop sidebar.
    expect(screen.queryByRole("button", { name: /Adicionar campo/i })).toBeInTheDocument()
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/views/trips/manage/form-builder/__tests__/test-utils.test.tsx`
Expected: FAIL — `renderWithViewport` does not exist.

### Step 3: Write minimal implementation

```tsx
// src/views/trips/manage/form-builder/__tests__/test-utils.tsx
import type { ReactElement } from "react"
import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

type TabProps = {
  tripId?: string
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
}

type Opts = { isMobile?: boolean }

/**
 * Render <FormBuilderTab> with a viewport override.
 *
 * IMPORTANT: this must set up the matchMedia override BEFORE the
 * FormBuilderTab's hook runs. Because React hooks run during render,
 * the spy is installed synchronously inside the factory, before the
 * returned JSX is mounted.
 */
export function renderWithViewport(props: TabProps, opts: Opts = {}): ReactElement {
  if (opts.isMobile !== undefined) {
    const mql = {
      matches: opts.isMobile,
      media: "",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }
    window.matchMedia = vi_mql(mql)
  }
  return (
    <FormBuilderTab
      tripId={props.tripId ?? "t-1"}
      active={props.active}
      archived={props.archived}
    />
  )
}

function vi_mql(mql: unknown) {
  return () => mql as MediaQueryList
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/views/trips/manage/form-builder/__tests__/test-utils.test.tsx`
Expected: PASS — 2/2.

### Step 5: Commit

```bash
git add src/views/trips/manage/form-builder/__tests__/test-utils.tsx \
        src/views/trips/manage/form-builder/__tests__/test-utils.test.tsx
git commit -m "test(form-builder): add renderWithViewport test util"
```

---

## Task 3: TDD-first: mobile clicks open sheet, not inline expand

This task is the contract that proves the refactor. Write it FIRST, watch it fail, then refactor in Task 4.

**Files:**
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`

### Step 1: Add the test (will fail pre-refactor)

In `FormBuilderTab.test.tsx`, add inside the existing `describe("FormBuilderTab", ...)`:

```tsx
it("mobile: clicking a card opens the sheet instead of expanding inline", () => {
  // The polyfill from vitest.setup.ts gives matches:false, so we
  // override matchMedia for THIS test to simulate mobile.
  const mql = {
    matches: true,
    media: "",
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }
  window.matchMedia = ((q: string) => ({
    ...mql,
    media: q,
  })) as unknown as typeof window.matchMedia

  render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
  fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])

  // In mobile, the card does NOT expand inline (no field-card-expanded
  // in the mobile canvas). Instead, the edit sheet opens.
  expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
  expect(screen.getByRole("dialog", { name: /Editar campo/i })).toBeInTheDocument()
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: FAIL — currently both canvases render, so a card click DOES create a `field-card-expanded` (the desktop canvas picks up the click), and no dialog opens.

### Step 3: (no implementation in this task — Task 4 refactors)

Leave the test failing. Move to Task 4.

---

## Task 4: Refactor `FormBuilderTab` to render conditionally

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx`

### Step 1: Apply the refactor

Edit `FormBuilderTab.tsx`:

1. Add the import:
```tsx
import { useMediaQuery } from "@/hooks/use-media-query"
```

2. Inside the component, right after the `useTransition` declaration:
```tsx
const [isMobile, isResolved] = useMediaQuery("(max-width: 767px)")

if (!isResolved) {
  return (
    <div
      data-testid="form-builder-skeleton"
      className="min-h-[400px] animate-pulse rounded-xl bg-muted"
    />
  )
}
```

3. Replace the entire `return ( ... )` block (lines 209-264) with:

```tsx
return (
  <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
    <div className="md:flex md:items-start" data-testid="form-builder-tab">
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
          <div className="sticky bottom-16 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
            <Button onClick={() => setMobileAddOpen(true)} className="w-full min-h-11">
              <Plus /> Adicionar campo
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="hidden md:block md:flex-1">
            <FormBuilderCanvas
              active={displayActive}
              archived={archived}
              expandedFieldId={editingFieldId}
              autoSaveStatus={autoSaveStatus}
              autoSaveError={autoSaveError}
              onCardClick={onCardClick}
              onPatch={onPatch}
              onDone={onDone}
              onArchive={onArchive}
              onReinstate={onReinstate}
              onAddClick={() => setMobileAddOpen(true)}
            />
          </div>
          <div className="hidden md:block">
            <FormBuilderSidebar onAdd={onAdd} />
          </div>
        </>
      )}

      <FormBuilderAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
      <FormBuilderEditSheet
        field={expandedFieldWithPending}
        open={editingFieldId !== null}
        onOpenChange={(open) => { if (!open) setEditingFieldId(null) }}
        onPatch={(p) => editingFieldId && onPatch(editingFieldId, p)}
        onDone={onDone}
        onArchive={() => editingFieldId && onArchive(editingFieldId)}
      />
    </div>
  </DndContext>
)
```

### Step 2: Run the new test from Task 3

Run: `npm test -- src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: the new mobile test PASSES.

### Step 3: Run the full form-builder suite

Run: `npm test -- src/views/trips/manage/form-builder/`
Expected: some existing tests now fail because the polyfill returns desktop by default but the previous tests were written assuming two trees. Continue to Task 5 to fix.

### Step 4: Commit the refactor (even with failing tests — Task 5 fixes them)

```bash
git add src/views/trips/manage/form-builder/FormBuilderTab.tsx
git commit -m "refactor(form-builder): render single canvas chosen by viewport

Replace the dual-tree render (desktop + mobile canvases both mounted,
hidden via CSS) with a single tree selected by useMediaQuery.

- New useMediaQuery hook returns [matches, isResolved].
- FormBuilderTab early-returns a skeleton when !isResolved.
- isMobile branches between mobile JSX (canvas + sticky bottom add
  button) and desktop JSX (canvas + sidebar).
- FormBuilderEditSheet and FormBuilderAddDrawer are still always
  rendered; visibility is controlled by props.
- State, auto-save, and DnD continue to live in FormBuilderTab, so
  a resize with a sheet open keeps the sheet open.

Follow-up commits will fix the existing test accommodations
(percent-2 noise) and remove the now-unnecessary vi.mock for
useMediaQuery."
```

---

## Task 5: Drop `% 2` accommodations and the `vi.mock("@/hooks/use-media-query")` lines

**Files:**
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx`
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx`
- Modify: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx`

### Step 1: Fix `FormBuilderTab.test.tsx`

Remove this test entirely (it was workaround for the dual tree):

```tsx
it("collapses a field when Done is clicked", async () => { ... })
```

Wait — this is a real test we want to keep. Just change its assertion. Find it (it asserts `screen.queryByTestId("field-card-expanded").not.toBeInTheDocument()`). That still works with single tree; no change needed.

Replace any `screen.getAllByTestId("field-card-collapsed")` with `screen.getByTestId("field-card-collapsed")` (singular is now correct).

If any line contains `.length % 2` or `.length / 2`, simplify to `.length` or `getByTestId`.

### Step 2: Fix `FormBuilderTab.a11y.test.tsx`

Remove this line near the top of the file:

```tsx
vi.mock("@/hooks/use-media-query", () => ({ useMediaQuery: vi.fn() }))
```

If any test inside used `vi.mocked(useMediaQuery).mockReturnValue(...)`, remove those calls too.

### Step 3: Fix `FormBuilderTab.state.test.tsx`

Same — remove `vi.mock("@/hooks/use-media-query", ...)`. Remove the `useMediaQuery` import if it exists. The "clears editing state" test still applies; the `% 2` accommodation in the assertion should be reduced to plain `.length`.

### Step 4: Fix `FormBuilderTab.dnd.test.tsx`

Same — remove `vi.mock("@/hooks/use-media-query", ...)`.

### Step 5: Run all form-builder tests

Run: `npm test -- src/views/trips/manage/form-builder/`
Expected: PASS — all 26+ tests green.

### Step 6: Commit

```bash
git add src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx \
        src/views/trips/manage/form-builder/__tests__/FormBuilderTab.a11y.test.tsx \
        src/views/trips/manage/form-builder/__tests__/FormBuilderTab.state.test.tsx \
        src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx
git commit -m "test(form-builder): drop dual-tree accommodations after conditional render

- Remove vi.mock('@/hooks/use-media-query') from a11y/state/dnd tests.
  The hook polyfill already returns matches:false (= desktop), and
  mocking it would hide bugs in the hook itself.
- Replace screen.getAllByTestId('field-card-collapsed') with the
  singular getByTestId where the dual-tree no longer doubles the
  count.
- Remove the .length % 2 accommodation in the state test."
```

---

## Task 6: Full quality gate

### Step 1: Run the entire test suite

Run: `npm test`
Expected: 268/268 PASS (or whatever the new total is — 4 new from
`useMediaQuery` + 1 new from `FormBuilderTab` mobile + 1 from
`test-utils` smoke = +6 net).

### Step 2: Typecheck

Run: `npm run typecheck`
Expected: clean (no errors).

### Step 3: Lint

Run: `npm run lint`
Expected: 0 errors. (Existing warnings pre-date this refactor; leave
them alone.)

### Step 4: Build

Run: `npm run build`
Expected: OK. /trips/[tripId]/form still listed as a dynamic route.

### Step 5: Manual smoke (optional, but recommended)

In the dev server, navigate to `/trips/<id>/form`. Confirm:
- The skeleton does NOT appear after first paint (the polyfill
  resolves `isResolved=true` synchronously in the effect, so the
  transition is one frame, hard to see).
- Desktop: clicking a card expands inline; sidebar visible.
- Resize to <768px: the canvas switches to the mobile variant (no
  sidebar, sticky bottom "Adicionar campo" button).
- Open a card on mobile → sheet opens. Resize back to desktop →
  sheet stays open, now centered.

### Step 6: Commit the design doc update if any doc changes

If anything in the design doc or its link targets changed, amend
the commit. Otherwise:

```bash
git status   # should be clean
git log --oneline -5
```

---

## Definition of Done

- [ ] All 4 commits land cleanly on `feat/form-builder-conditional-render`
- [ ] `npm test` is green
- [ ] `npm run typecheck` is clean
- [ ] `npm run lint` has 0 errors
- [ ] `npm run build` succeeds
- [ ] Design doc `docs/plans/2026-06-11-form-builder-conditional-render-design.md`
      matches what was built
- [ ] PR opened with the standard template

## Out of scope (do not do in this plan)

- Breakpoint tuning (768px is locked).
- Persisting `editingFieldId` across navigation.
- Touch-vs-pointer DnD abstraction.
- Replacing the `animate-pulse` skeleton with a branded loader.
- Bottom-nav / sidebar responsive refactor.
- Other tabs in the manage UI (Overview, Submissions, Settings).
