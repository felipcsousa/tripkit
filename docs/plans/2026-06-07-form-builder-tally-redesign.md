# Form Builder — Tally-style Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the current Sheet-based form builder in `src/views/trips/manage/form-builder/` with a Tally-style layout (right sidebar with categorized field types, canvas with inline-expanded editors, locked fixed-field cards, auto-save, drag-and-drop). Scope is restricted to the Form Builder tab at `/trips/[tripId]/form`; the rest of the tripkit app, design system tokens, and data model remain unchanged.

**Architecture:** Server-rendered shell, client-rendered canvas + sidebar. New `useDebouncedAutoSave` hook wraps the existing service layer (`editFormField`); local React state is the source of truth between saves. Click-to-add in PR 1; drag-and-drop added in PR 2. Five fixed fields are rendered as read-only cards at the top of the canvas from a new constant (no DB change). `@dnd-kit` is the drag library, added in PR 2.

**Tech Stack:** Next 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn/ui (Sheet, Drawer equivalents, Button, Input, Select, Switch), `@dnd-kit/core` + `@dnd-kit/sortable` (PR 2), lucide-react, Vitest + Testing Library. No new data layer code (services and repositories stay the same).

---

## Decisions Locked (from grill-me pass)

The 13 grilling rounds produced these locked decisions. Implementation MUST NOT deviate without an explicit re-grill.

| # | Decision |
|---|---|
| 1 | Scope: only the Form Builder tab at `/trips/[tripId]/form`. Rest of app unchanged. |
| 2 | Edit model: **inline expansion** in canvas. Click collapsed card → editor expands *inside* the card. No modal, no sheet for editing. |
| 3 | Add mechanism: **click + drag** (PR 1 = click only; PR 2 adds drag). |
| 4 | Sidebar IA: **single panel, no tabs**. Search input + 4 categories. |
| 5 | Field types: **8 in 4 categories** (Texto/Escolha/Dados/Contato). No Upload/Image in v1. |
| 6 | Reorder: **drag from any point** of the card (PR 2). Fixed fields are not draggable. |
| 7 | State model: **exclusive expansion + auto-close** (click outside or "Done" closes). |
| 8 | URL: **stays as a tab** in the management page. The trip management header (back, name, status, "Ver formulário", "Copiar link", primary action) remains the page header. |
| 9 | Save: **auto-save debounced** (~400ms). "Done" only collapses the card. No persistent indicator. |
| 10 | Fixed fields: **5 locked cards at top of canvas** (Nome, Email, Telefone, Quantidade, Observações). Read-only, no edit/delete, no drag. |
| 11 | Conditions toggle: **removed** from the editor (v2 feature). |
| 12 | Archived fields: **collapsible section at bottom of canvas** ("Arquivados (N)") with "Restaurar" button per item. |
| 13 | Mobile (< 768px): **layout adaptado** — full-width canvas, Drawer for the sidebar, bottom sheet for editing. PR 1 ships Drawer + bottom sheet; PR 3 polishes mobile UX. |

### Field type → category mapping (locked)

| Category | Type (DB) | Sidebar label | Internal icon |
|---|---|---|---|
| Texto | `short_text` | Resposta curta | `TextCursor` |
| Texto | `long_text` | Parágrafo | `AlignLeft` |
| Escolha | `single_choice` | Escolha única | `CircleDot` |
| Escolha | `multi_choice` | Múltipla escolha | `CheckSquare` |
| Dados | `number` | Número | `Hash` |
| Dados | `date` | Data | `Calendar` |
| Contato | `email` | Email | `Mail` |
| Contato | `phone` | Telefone | `Phone` |

### Visual decisions (from the reference image, adapted to tripkit's warm design system)

- Canvas background: **dotted/grid pattern** using a subtle CSS background-image in `globals.css`. Off-white `#FCFAF4` base, dots in `border-subtle` color.
- Sidebar background: solid card surface (`#FFFFFF`) with a thin left border, 320px wide on desktop.
- Cards (collapsed): white surface, `border-border`, `rounded-xl` (12px), `p-5`, subtle shadow on hover.
- Cards (expanded): same surface but with editor panel inset, divider line, `Done` button (filled, dark) and trash icon (subtle destructive).
- Drag preview: 8% scale, slight rotation (1deg), `opacity-90`.
- No new colors. No new fonts. No new shadows outside what Tailwind 4 already provides via the design tokens.

---

## File Tree (Target End-State)

```
src/
├── views/trips/manage/form-builder/
│   ├── FormBuilderTab.tsx                [refactored — main container, owns expandedFieldId state]
│   ├── FormBuilderCanvas.tsx             [new — renders fixed + custom + archived + add-zone]
│   ├── FormBuilderSidebar.tsx            [new — right sidebar with categories]
│   ├── FormBuilderAddDrawer.tsx          [new — mobile Drawer version of sidebar]
│   ├── FormBuilderEditSheet.tsx          [new — mobile bottom sheet version of inline editor]
│   └── __tests__/
│       ├── FormBuilderTab.test.tsx
│       ├── FormBuilderCanvas.test.tsx
│       ├── FormBuilderSidebar.test.tsx
│       └── field-card.test.tsx
│
├── components/trips/
│   ├── form-builder-fixed-card.tsx       [new — read-only card for the 5 fixed fields]
│   ├── form-builder-field-card.tsx       [refactored — collapsed/expanded states]
│   ├── form-builder-field-editor.tsx     [new — inline editor body, used inside the card]
│   ├── form-builder-add-zone.tsx         [new — bottom "+ Adicionar campo" zone in canvas]
│   ├── form-builder-archived-section.tsx [refactored from inline]
│   ├── form-builder-empty.tsx            [new — empty state for canvas]
│   └── __tests__/
│       ├── form-builder-fixed-card.test.tsx
│       ├── form-builder-field-card.test.tsx
│       ├── form-builder-field-editor.test.tsx
│       └── form-builder-archived-section.test.tsx
│
├── hooks/
│   ├── use-debounced-callback.ts         [new — generic debounce]
│   ├── use-debounced-auto-save.ts        [new — wraps a server action with debounce + state]
│   └── __tests__/
│       ├── use-debounced-callback.test.ts
│       └── use-debounced-auto-save.test.ts
│
├── lib/
│   └── fixed-fields.ts                   [new — exports the 5 fixed fields constants + types]
│
├── domains/trips/
│   ├── actions.ts                        [modified — refactor addFormFieldAction, editFormFieldAction signatures; add new updateFormFieldAutoSaveAction]
│   └── schemas/form-field.ts             [no change — existing schemas are sufficient]
│
└── app/globals.css                       [modified — add dotted-background utility]

docs/plans/2026-06-07-form-builder-tally-redesign.md  [this file]
docs/.dogfood/form-builder-redesign-2026-06.md        [new — verification report at end]
```

---

## Conventions Reminder (from AGENTS.md)

- **TDD**: write failing test, watch it fail, write minimal code, watch it pass, commit.
- **Atomic commits**: one logical change per commit. Conventional prefixes (`feat:`, `fix:`, `test:`, `refactor:`, `chore:`, `docs:`).
- **Zod**: every `z.string()` chains `.max()` before `.regex()`. Required for any new schemas.
- **Domain barrels**: only client-safe exports in `index.ts`. Server actions stay in `actions.ts` and are imported from `@/domains/trips/actions`.
- **Server actions**: catch blocks return static, localized error strings. Never leak `error.message` to the client.
- **Coverage**: 75% lines/statements/functions, 70% branches. New code must be tested.
- **Mobile**: 44px touch targets, Drawer (bottom sheet) for mobile, `pb-24` for bottom-nav compensation.
- **No comments** unless absolutely necessary.

---

# PR 1 — Form Builder IA (sidebar, click-add, inline edit, auto-save, fixed fields)

**Scope:** Replace the Sheet-based `FormBuilderTab` with the new Tally-style layout. Deliver:
- 4-category right sidebar with click-to-add
- Canvas with 5 fixed (locked) cards + N custom cards
- Inline-expanded editor with auto-save debounce
- Archived section at the bottom
- Mobile Drawer for sidebar + bottom sheet for editor (functional, not polished)

**Validates:** Click "Resposta curta" in sidebar → new card appears at end of canvas. Click the card → it expands inline. Type a label → debounced save fires. Click "Done" → card collapses. Refresh the page → label persists. Archive → field moves to "Arquivados" section. Restore → field returns to canvas.

**Excluded:** drag-and-drop (PR 2), mobile polish (PR 3), visual dotted background (PR 3), animation polish (PR 3), archive section UX polish (PR 3), empty state illustration (PR 3).

**Estimated commits:** 12-15.

### Task 1.1: Add `fixed-fields.ts` constant

**Files:**
- Create: `src/lib/fixed-fields.ts`
- Test: `src/lib/__tests__/fixed-fields.test.ts`

**Step 1: Write the failing test**

```typescript
// src/lib/__tests__/fixed-fields.test.ts
import { describe, it, expect } from "vitest"
import { FIXED_FIELDS, fixedFieldCount } from "@/lib/fixed-fields"

describe("fixed-fields", () => {
  it("exports exactly 5 fixed fields", () => {
    expect(FIXED_FIELDS).toHaveLength(5)
    expect(fixedFieldCount).toBe(5)
  })

  it("contains the locked 5 by id", () => {
    const ids = FIXED_FIELDS.map((f) => f.id)
    expect(ids).toEqual([
      "full_name", "email", "phone", "party_size", "notes",
    ])
  })

  it("every fixed field has a non-empty label and a stable sortOrder", () => {
    for (const field of FIXED_FIELDS) {
      expect(field.label.length).toBeGreaterThan(0)
      expect(field.type).toMatch(/^(text|email|tel|number|textarea)$/)
      expect(field.sortOrder).toBeGreaterThanOrEqual(0)
    }
  })

  it("sortOrders are unique and contiguous from 0", () => {
    const orders = FIXED_FIELDS.map((f) => f.sortOrder).sort((a, b) => a - b)
    expect(orders).toEqual([0, 1, 2, 3, 4])
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/lib/__tests__/fixed-fields.test.ts`
Expected: FAIL — module not found.

**Step 3: Implement the module**

```typescript
// src/lib/fixed-fields.ts
export interface FixedField {
  id: "full_name" | "email" | "phone" | "party_size" | "notes"
  label: string
  type: "text" | "email" | "tel" | "number" | "textarea"
  required: boolean
  helpText: string | null
  sortOrder: number
}

export const FIXED_FIELDS: readonly FixedField[] = [
  { id: "full_name", label: "Nome completo", type: "text", required: true, helpText: null, sortOrder: 0 },
  { id: "email", label: "Email", type: "email", required: true, helpText: null, sortOrder: 1 },
  { id: "phone", label: "Telefone (com DDD)", type: "tel", required: true, helpText: null, sortOrder: 2 },
  { id: "party_size", label: "Quantas pessoas vão com você?", type: "number", required: true, helpText: null, sortOrder: 3 },
  { id: "notes", label: "Observações", type: "textarea", required: false, helpText: "Opcional", sortOrder: 4 },
] as const

export const fixedFieldCount = FIXED_FIELDS.length
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/lib/__tests__/fixed-fields.test.ts`
Expected: PASS (4 tests).

**Step 5: Commit**

```bash
git add src/lib/fixed-fields.ts src/lib/__tests__/fixed-fields.test.ts
git commit -m "feat(form-builder): add fixed-fields constant (5 locked fields)"
```

---

### Task 1.2: Refactor `addFormFieldAction` signature (no FormData)

**Files:**
- Modify: `src/domains/trips/actions.ts:145-166`
- Test: `src/domains/trips/__tests__/actions-add-field.test.ts`

> Read `src/domains/trips/actions.ts` and `src/domains/trips/services/form-fields.ts` first to understand current flow.

**Step 1: Write the failing test**

```typescript
// src/domains/trips/__tests__/actions-add-field.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => mockSupabase,
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn().mockResolvedValue("agency-1"),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const mockSupabase = { from: vi.fn() }
const chain = {
  insert: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn().mockResolvedValue({
    data: { id: "f-1", trip_group_id: "t-1", type: "short_text", label: "Sem rótulo", sort_order: 0, is_required: false, placeholder: null, help_text: null, options: null, deleted_at: null, created_at: "2026-06-07T00:00:00Z", updated_at: "2026-06-07T00:00:00Z" },
    error: null,
  }),
}
mockSupabase.from.mockReturnValue(chain)

import { addFormFieldAction } from "@/domains/trips/actions"

describe("addFormFieldAction (new signature)", () => {
  beforeEach(() => vi.clearAllMocks())

  it("creates a field with type and sortOrder, defaulting label to 'Sem rótulo'", async () => {
    const result = await addFormFieldAction({ tripId: "t-1", type: "short_text", sortOrder: 0 })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.field.id).toBe("f-1")
      expect(result.field.type).toBe("short_text")
    }
  })

  it("returns a localized error on failure", async () => {
    chain.single.mockResolvedValueOnce({ data: null, error: { message: "db down" } })
    const result = await addFormFieldAction({ tripId: "t-1", type: "email", sortOrder: 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível adicionar o campo.")
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/domains/trips/__tests__/actions-add-field.test.ts`
Expected: FAIL — signature mismatch (current action expects `prev, formData`).

**Step 3: Refactor the action**

Replace the existing `addFormFieldAction` in `src/domains/trips/actions.ts` (lines 145–166) with:

```typescript
export type AddFormFieldInput = {
  tripId: string
  type: import("./schemas/form-field").FormFieldType
  sortOrder: number
}
export type AddFormFieldResult =
  | { ok: true; field: import("./repositories/form-fields").FormFieldRow }
  | { ok: false; error: string }

export async function addFormFieldAction(input: AddFormFieldInput): Promise<AddFormFieldResult> {
  try {
    const field = await addFormField({
      tripGroupId: input.tripId,
      type: input.type,
      label: "Sem rótulo",
      placeholder: null,
      help_text: null,
      is_required: false,
      sort_order: input.sortOrder,
      options: null,
    })
    revalidatePath(`/trips/${input.tripId}`)
    return { ok: true, field }
  } catch (err) {
    console.error("addFormFieldAction failed:", err)
    return { ok: false, error: "Não foi possível adicionar o campo." }
  }
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/domains/trips/__tests__/actions-add-field.test.ts`
Expected: PASS.

**Step 5: Update the one existing caller**

The only caller is `src/components/trips/form-builder-add-sheet.tsx` (the old Sheet). This file is being deleted in Task 1.12. For now, leave it broken — Task 1.12 removes it.

**Step 6: Commit**

```bash
git add src/domains/trips/actions.ts src/domains/trips/__tests__/actions-add-field.test.ts
git commit -m "refactor(trips): addFormFieldAction takes typed input, returns Result"
```

---

### Task 1.3: Add `updateFormFieldAction` (auto-save target)

**Files:**
- Modify: `src/domains/trips/actions.ts` (append)
- Test: `src/domains/trips/__tests__/actions-update-field.test.ts`

**Step 1: Write the failing test**

```typescript
// src/domains/trips/__tests__/actions-update-field.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => mockSupabase,
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const updateEq = vi.fn().mockResolvedValue({ data: null, error: null })
const updateSelect = vi.fn().mockReturnValue({ eq: updateEq })
const update = vi.fn().mockReturnValue({ select: updateSelect })
const mockSupabase = { from: vi.fn().mockReturnValue({ update }) }

import { updateFormFieldAction } from "@/domains/trips/actions"

describe("updateFormFieldAction", () => {
  beforeEach(() => vi.clearAllMocks())

  it("patches only provided fields", async () => {
    const result = await updateFormFieldAction("f-1", { label: "Email profissional", is_required: true })
    expect(result.ok).toBe(true)
    expect(update).toHaveBeenCalledWith({ label: "Email profissional", is_required: true })
    expect(updateEq).toHaveBeenCalledWith("id", "f-1")
  })

  it("returns a localized error when the update fails", async () => {
    updateEq.mockResolvedValueOnce({ data: null, error: { message: "db error" } })
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível salvar o campo.")
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/domains/trips/__tests__/actions-update-field.test.ts`
Expected: FAIL — `updateFormFieldAction` not exported.

**Step 3: Add the action**

Append to `src/domains/trips/actions.ts`:

```typescript
export type UpdateFormFieldPatch = Partial<{
  label: string
  placeholder: string | null
  help_text: string | null
  is_required: boolean
  type: import("./schemas/form-field").FormFieldType
  options: { value: string; label: string }[] | null
}>

export type UpdateFormFieldResult =
  | { ok: true }
  | { ok: false; error: string }

export async function updateFormFieldAction(
  fieldId: string,
  patch: UpdateFormFieldPatch
): Promise<UpdateFormFieldResult> {
  try {
    const supabase = await createClient()
    const { error } = await supabase
      .from("form_fields")
      .update(patch)
      .eq("id", fieldId)
    if (error) throw error
    return { ok: true }
  } catch (err) {
    console.error("updateFormFieldAction failed:", err)
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/domains/trips/__tests__/actions-update-field.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/trips/actions.ts src/domains/trips/__tests__/actions-update-field.test.ts
git commit -m "feat(trips): add updateFormFieldAction (auto-save target)"
```

---

### Task 1.4: Add `useDebouncedCallback` hook

**Files:**
- Create: `src/hooks/use-debounced-callback.ts`
- Test: `src/hooks/__tests__/use-debounced-callback.test.ts`

**Step 1: Write the failing test**

```typescript
// src/hooks/__tests__/use-debounced-callback.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"

describe("useDebouncedCallback", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("calls the callback after the delay", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("a"))
    act(() => result.current("b"))
    act(() => result.current("c"))
    expect(cb).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(399))
    expect(cb).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalledWith("c")
  })

  it("flush invokes the callback immediately with the latest args", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("x"))
    act(() => result.flush())
    expect(cb).toHaveBeenCalledWith("x")
  })

  it("cancel prevents the pending callback", () => {
    const cb = vi.fn()
    const { result } = renderHook(() => useDebouncedCallback(cb, 400))
    act(() => result.current("y"))
    act(() => result.cancel())
    act(() => vi.advanceTimersByTime(1000))
    expect(cb).not.toHaveBeenCalled()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/hooks/__tests__/use-debounced-callback.test.ts`
Expected: FAIL — module not found.

**Step 3: Implement the hook**

```typescript
// src/hooks/use-debounced-callback.ts
"use client"

import { useCallback, useEffect, useRef } from "react"

export function useDebouncedCallback<T extends (...args: never[]) => void>(
  callback: T,
  delay: number
): { (...args: Parameters<T>): void; flush: () => void; cancel: () => void } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestArgs = useRef<Parameters<T> | null>(null)
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  const cancel = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    latestArgs.current = null
  }, [])

  const flush = useCallback(() => {
    if (latestArgs.current && timer.current) {
      clearTimeout(timer.current)
      timer.current = null
      const args = latestArgs.current
      latestArgs.current = null
      callbackRef.current(...args)
    }
  }, [])

  const debounced = useCallback(
    (...args: Parameters<T>) => {
      latestArgs.current = args
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        timer.current = null
        const a = latestArgs.current
        latestArgs.current = null
        if (a) callbackRef.current(...a)
      }, delay)
    },
    [delay]
  )

  useEffect(() => () => cancel(), [cancel])

  return Object.assign(debounced, { flush, cancel })
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/hooks/__tests__/use-debounced-callback.test.ts`
Expected: PASS (3 tests).

**Step 5: Commit**

```bash
git add src/hooks/use-debounced-callback.ts src/hooks/__tests__/use-debounced-callback.test.ts
git commit -m "feat(hooks): add useDebouncedCallback (with flush + cancel)"
```

---

### Task 1.5: Add `useDebouncedAutoSave` hook

**Files:**
- Create: `src/hooks/use-debounced-auto-save.ts`
- Test: `src/hooks/__tests__/use-debounced-auto-save.test.ts`

**Step 1: Write the failing test**

```typescript
// src/hooks/__tests__/use-debounced-auto-save.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"

describe("useDebouncedAutoSave", () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it("debounces the server call and reports status", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 400 }))
    act(() => result.current.patch({ a: 1 }))
    act(() => result.current.patch({ a: 2 }))
    act(() => vi.advanceTimersByTime(400))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save).toHaveBeenCalledWith({ a: 2 })
    await waitFor(() => expect(result.current.status).toBe("saved"))
  })

  it("reports error status on failure and retries on next patch", async () => {
    const save = vi.fn()
      .mockResolvedValueOnce({ ok: false as const, error: "boom" })
      .mockResolvedValueOnce({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 100 }))
    act(() => result.current.patch({ x: 1 }))
    act(() => vi.advanceTimersByTime(100))
    await waitFor(() => expect(result.current.status).toBe("error"))
    expect(result.current.error).toBe("boom")
    act(() => result.current.patch({ x: 2 }))
    act(() => vi.advanceTimersByTime(100))
    await waitFor(() => expect(result.current.status).toBe("saved"))
  })

  it("flush invokes the save immediately", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true as const })
    const { result } = renderHook(() => useDebouncedAutoSave(save, { delay: 1000 }))
    act(() => result.current.patch({ y: 1 }))
    act(() => result.current.flush())
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/hooks/__tests__/use-debounced-auto-save.test.ts`
Expected: FAIL — module not found.

**Step 3: Implement the hook**

```typescript
// src/hooks/use-debounced-auto-save.ts
"use client"

import { useCallback, useRef, useState } from "react"
import { useDebouncedCallback } from "./use-debounced-callback"

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error"

type SaveResult = { ok: true } | { ok: false; error: string }
type SaveFn<T> = (patch: T) => Promise<SaveResult>

export interface UseDebouncedAutoSaveResult<T> {
  status: AutoSaveStatus
  error: string | null
  patch: (patch: T) => void
  flush: () => void
}

export function useDebouncedAutoSave<T extends object>(
  save: SaveFn<T>,
  options: { delay?: number } = {}
): UseDebouncedAutoSaveResult<T> {
  const delay = options.delay ?? 400
  const [status, setStatus] = useState<AutoSaveStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const pending = useRef<Partial<T> | null>(null)
  const saveRef = useRef(save)
  saveRef.current = save

  const performSave = useCallback(async (patch: T) => {
    setStatus("saving")
    setError(null)
    const result = await saveRef.current(patch)
    if (result.ok) {
      setStatus("saved")
      setError(null)
    } else {
      setStatus("error")
      setError(result.error)
    }
  }, [])

  const debounced = useDebouncedCallback<(...args: [T]) => void>(performSave, delay)

  const patch = useCallback(
    (next: T) => {
      pending.current = next
      debounced(next)
    },
    [debounced]
  )

  const flush = useCallback(() => {
    if (pending.current) {
      const snapshot = pending.current as T
      pending.current = null
      void performSave(snapshot)
    }
    debounced.flush()
  }, [debounced, performSave])

  return { status, error, patch, flush }
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/hooks/__tests__/use-debounced-auto-save.test.ts`
Expected: PASS (3 tests).

**Step 5: Commit**

```bash
git add src/hooks/use-debounced-auto-save.ts src/hooks/__tests__/use-debounced-auto-save.test.ts
git commit -m "feat(hooks): add useDebouncedAutoSave (with status + flush)"
```

---

### Task 1.6: Add `form-builder-fixed-card.tsx`

**Files:**
- Create: `src/components/trips/form-builder-fixed-card.tsx`
- Test: `src/components/trips/__tests__/form-builder-fixed-card.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-fixed-card.test.tsx
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FIXED_FIELDS } from "@/lib/fixed-fields"

describe("FormBuilderFixedCard", () => {
  it("renders label, helpText, and required indicator", () => {
    const field = FIXED_FIELDS[0] // full_name
    render(<FormBuilderFixedCard field={field} index={0} />)
    expect(screen.getByText("Nome completo")).toBeInTheDocument()
    expect(screen.getByText("*")).toBeInTheDocument()
  })

  it("renders the correct input type for email", () => {
    const email = FIXED_FIELDS.find((f) => f.id === "email")!
    render(<FormBuilderFixedCard field={email} index={1} />)
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email")
  })

  it("renders a textarea for notes", () => {
    const notes = FIXED_FIELDS.find((f) => f.id === "notes")!
    render(<FormBuilderFixedCard field={notes} index={4} />)
    expect(screen.getByLabelText("Observações")).toBeInstanceOf(HTMLTextAreaElement)
  })

  it("has data-fixed attribute to prevent drag", () => {
    const field = FIXED_FIELDS[0]
    render(<FormBuilderFixedCard field={field} index={0} />)
    expect(screen.getByTestId(`fixed-card-${field.id}`)).toHaveAttribute("data-fixed", "true")
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-fixed-card.test.tsx`
Expected: FAIL — module not found.

**Step 3: Implement the component**

```tsx
// src/components/trips/form-builder-fixed-card.tsx
import { Lock } from "lucide-react"
import type { FixedField } from "@/lib/fixed-fields"

const baseInput = "h-10 w-full rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground cursor-not-allowed"

export function FormBuilderFixedCard({ field, index }: { field: FixedField; index: number }) {
  return (
    <div
      data-testid={`fixed-card-${field.id}`}
      data-fixed="true"
      data-sort-order={field.sortOrder}
      className="rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex size-6 items-center justify-center rounded bg-muted text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
        </span>
        <span className="text-sm font-medium">{field.label}</span>
        {field.required && <span className="text-destructive" aria-label="Obrigatório">*</span>}
        <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Fixo
        </span>
      </div>
      {field.helpText && (
        <p className="mt-1 text-xs text-muted-foreground">{field.helpText}</p>
      )}
      <div className="mt-3" aria-hidden="true">
        {field.type === "textarea" ? (
          <div className="h-20 w-full rounded-md border border-dashed border-border bg-muted/30" />
        ) : (
          <div className={baseInput} />
        )}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Campo {index + 1} de 5 fixos · incluído automaticamente</p>
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-fixed-card.test.tsx`
Expected: PASS (4 tests).

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-fixed-card.tsx src/components/trips/__tests__/form-builder-fixed-card.test.tsx
git commit -m "feat(form-builder): add read-only fixed-field card"
```

---

### Task 1.7: Add `form-builder-field-editor.tsx`

**Files:**
- Create: `src/components/trips/form-builder-field-editor.tsx`
- Test: `src/components/trips/__tests__/form-builder-field-editor.test.tsx`

> Read `src/components/ui/switch.tsx` (or similar) to learn the existing Switch primitive before writing. Read `src/domains/trips/schemas/form-field.ts` for `FormFieldType`.

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-field-editor.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderFieldEditor } from "@/components/trips/form-builder-field-editor"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "short_text", label: "Email",
  placeholder: null, help_text: null, is_required: false, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderFieldEditor", () => {
  it("renders label input, help text, type select, required switch", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByLabelText("Rótulo")).toHaveValue("Email")
    expect(screen.getByLabelText("Texto de ajuda")).toBeInTheDocument()
    expect(screen.getByLabelText("Tipo")).toBeInTheDocument()
    expect(screen.getByLabelText("Obrigatório")).toBeInTheDocument()
  })

  it("emits patch with new label on blur", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const input = screen.getByLabelText("Rótulo")
    fireEvent.change(input, { target: { value: "Email profissional" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({ label: "Email profissional" }))
  })

  it("emits patch when type changes", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "long_text" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({ type: "long_text" }))
  })

  it("calls onDone when Done is clicked", () => {
    const onDone = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={onDone} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(onDone).toHaveBeenCalled()
  })

  it("calls onArchive when trash is clicked", () => {
    const onArchive = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={onArchive} />)
    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }))
    expect(onArchive).toHaveBeenCalled()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: FAIL — module not found.

**Step 3: Implement the component**

> The exact JSX uses the existing `Select`, `Input`, `Switch` primitives from `src/components/ui/`. Use `<Select>` from `@base-ui/react` (already a dep) for the type picker; if no `Select` primitive exists yet, inline a simple `<select>` with `border rounded-md` for PR 1 (and extract a primitive in PR 3 polish if needed).

```tsx
// src/components/trips/form-builder-field-editor.tsx
"use client"

import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { FormFieldType } from "@/domains/trips"

export type FormBuilderFieldPatch = Partial<{
  label: string
  help_text: string | null
  type: FormFieldType
  is_required: boolean
}>

const TYPE_OPTIONS: { value: FormFieldType; label: string }[] = [
  { value: "short_text", label: "Resposta curta" },
  { value: "long_text", label: "Parágrafo" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Telefone" },
  { value: "number", label: "Número" },
  { value: "date", label: "Data" },
  { value: "single_choice", label: "Escolha única" },
  { value: "multi_choice", label: "Múltipla escolha" },
]

export function FormBuilderFieldEditor({
  field,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
}) {
  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4" data-testid="field-editor">
      <div>
        <label htmlFor={`label-${field.id}`} className="text-sm font-medium">Rótulo</label>
        <input
          id={`label-${field.id}`}
          defaultValue={field.label}
          maxLength={200}
          onChange={(e) => onPatch({ label: e.target.value })}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <div>
        <label htmlFor={`help-${field.id}`} className="text-sm font-medium">Texto de ajuda</label>
        <input
          id={`help-${field.id}`}
          defaultValue={field.help_text ?? ""}
          maxLength={500}
          onChange={(e) => onPatch({ help_text: e.target.value || null })}
          placeholder="Adicionar texto de ajuda"
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <div>
        <label htmlFor={`type-${field.id}`} className="text-sm font-medium">Tipo</label>
        <select
          id={`type-${field.id}`}
          defaultValue={field.type}
          onChange={(e) => onPatch({ type: e.target.value as FormFieldType })}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          id={`required-${field.id}`}
          type="checkbox"
          defaultChecked={field.is_required}
          onChange={(e) => onPatch({ is_required: e.target.checked })}
          className="size-4 rounded border-input"
        />
        <span>Campo obrigatório</span>
      </label>
      <div className="flex items-center justify-between pt-2">
        <Button variant="ghost" size="sm" onClick={onArchive} aria-label="Arquivar">
          <Trash2 className="size-3.5" /> Arquivar
        </Button>
        <Button onClick={onDone} size="sm">Concluído</Button>
      </div>
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-editor.test.tsx`
Expected: PASS (5 tests).

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-field-editor.tsx src/components/trips/__tests__/form-builder-field-editor.test.tsx
git commit -m "feat(form-builder): add inline field editor (label/help/type/required)"
```

---

### Task 1.8: Add `form-builder-field-card.tsx` (collapsed + expanded states)

**Files:**
- Create: `src/components/trips/form-builder-field-card.tsx`
- Test: `src/components/trips/__tests__/form-builder-field-card.test.tsx`
- Delete: `src/components/trips/form-builder-field-card.tsx` (replaced)

> The file already exists from the old design. The plan: write a new file under the same name (overwrite), update tests. To keep git history clean, use `git mv` if possible — but for an in-place rewrite with totally different exports, just edit and commit.

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-field-card.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "email", label: "Email profissional",
  placeholder: null, help_text: "Use seu email de trabalho", is_required: true, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderFieldCard", () => {
  it("renders collapsed view with label, help text, and required badge", () => {
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByText("Email profissional")).toBeInTheDocument()
    expect(screen.getByText("Obrigatório")).toBeInTheDocument()
    expect(screen.getByText("Use seu email de trabalho")).toBeInTheDocument()
  })

  it("calls onClick when collapsed card is activated", () => {
    const onClick = vi.fn()
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={onClick} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    expect(onClick).toHaveBeenCalled()
  })

  it("renders the editor when expanded", () => {
    render(<FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByTestId("field-editor")).toBeInTheDocument()
  })

  it("shows a type label in collapsed view", () => {
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByText("Email")).toBeInTheDocument()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-card.test.tsx`
Expected: FAIL — new exports not found (or stale old component fails to render new tests).

**Step 3: Overwrite the component**

```tsx
// src/components/trips/form-builder-field-card.tsx
"use client"

import { GripVertical, ChevronUp, ChevronDown } from "lucide-react"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "./form-builder-field-editor"

const TYPE_LABEL: Record<string, string> = {
  short_text: "Resposta curta",
  long_text: "Parágrafo",
  email: "Email",
  phone: "Telefone",
  number: "Número",
  date: "Data",
  single_choice: "Escolha única",
  multi_choice: "Múltipla escolha",
}

const TYPE_INPUT: Record<string, "text" | "email" | "tel" | "number" | "date" | "textarea"> = {
  short_text: "text",
  long_text: "textarea",
  email: "email",
  phone: "tel",
  number: "number",
  date: "date",
  single_choice: "text",
  multi_choice: "text",
}

function PreviewInput({ field }: { field: FormFieldRow }) {
  const type = TYPE_INPUT[field.type] ?? "text"
  if (type === "textarea") {
    return <div className="h-16 w-full rounded-md border border-border bg-background" aria-hidden="true" />
  }
  return (
    <div
      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-muted-foreground flex items-center"
      aria-hidden="true"
    >
      {field.placeholder || ""}
    </div>
  )
}

export function FormBuilderFieldCard({
  field,
  expanded,
  onClick,
  onPatch,
  onDone,
  onArchive,
  onMoveUp,
  onMoveDown,
}: {
  field: FormFieldRow & { responseCount?: number }
  expanded: boolean
  onClick: () => void
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  if (expanded) {
    return (
      <div
        data-testid="field-card-expanded"
        data-field-id={field.id}
        data-sort-order={field.sort_order}
        className="rounded-xl border-2 border-primary bg-card p-5 shadow-sm"
      >
        <div className="flex items-start gap-2">
          <GripVertical className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold">{field.label}</span>
              {field.is_required && (
                <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
                  Obrigatório
                </span>
              )}
              <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                {TYPE_LABEL[field.type] ?? field.type}
              </span>
            </div>
            {field.help_text && (
              <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
            )}
            <PreviewInput field={field} />
            <FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={onDone} onArchive={onArchive} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="field-card-collapsed"
      data-field-id={field.id}
      data-sort-order={field.sort_order}
      className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40 cursor-pointer"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
        if (onMoveUp && e.key === "ArrowUp" && e.altKey) {
          e.preventDefault()
          onMoveUp()
        }
        if (onMoveDown && e.key === "ArrowDown" && e.altKey) {
          e.preventDefault()
          onMoveDown()
        }
      }}
    >
      <div className="flex items-center gap-2">
        <GripVertical className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
        <span className="truncate text-sm font-medium">{field.label}</span>
        {field.is_required && (
          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
            Obrigatório
          </span>
        )}
        {field.responseCount !== undefined && field.responseCount > 0 && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
            {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
          </span>
        )}
        <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {TYPE_LABEL[field.type] ?? field.type}
        </span>
      </div>
      {field.help_text && (
        <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
      )}
      <div className="mt-3">
        <PreviewInput field={field} />
      </div>
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-field-card.test.tsx`
Expected: PASS (4 tests).

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-field-card.tsx src/components/trips/__tests__/form-builder-field-card.test.tsx
git commit -m "refactor(form-builder): field-card with collapsed/expanded states"
```

---

### Task 1.9: Add `form-builder-archived-section.tsx`

**Files:**
- Create: `src/components/trips/form-builder-archived-section.tsx`
- Test: `src/components/trips/__tests__/form-builder-archived-section.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-archived-section.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const archived: (FormFieldRow & { responseCount: number })[] = [
  { id: "a-1", trip_group_id: "t-1", type: "short_text", label: "Antigo campo", placeholder: null, help_text: null, is_required: false, sort_order: 5, options: null, deleted_at: "2026-06-01", created_at: "", updated_at: "", responseCount: 3 },
]

describe("FormBuilderArchivedSection", () => {
  it("shows the count and is collapsed by default", () => {
    render(<FormBuilderArchivedSection fields={archived} onReinstate={vi.fn()} />)
    expect(screen.getByText(/Arquivados \(1\)/)).toBeInTheDocument()
    expect(screen.queryByText("Antigo campo")).not.toBeVisible()
  })

  it("expands on click and calls onReinstate when Restaurar is clicked", () => {
    const onReinstate = vi.fn()
    render(<FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />)
    fireEvent.click(screen.getByText(/Arquivados/))
    fireEvent.click(screen.getByRole("button", { name: "Restaurar" }))
    expect(onReinstate).toHaveBeenCalledWith("a-1")
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archived-section.test.tsx`
Expected: FAIL — module not found.

**Step 3: Implement the component**

```tsx
// src/components/trips/form-builder-archived-section.tsx
"use client"

import { useState } from "react"
import { Archive, ChevronDown, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

export function FormBuilderArchivedSection({
  fields,
  onReinstate,
}: {
  fields: (FormFieldRow & { responseCount: number })[]
  onReinstate: (fieldId: string) => void
}) {
  const [open, setOpen] = useState(false)
  if (fields.length === 0) return null
  return (
    <section className="mt-8 rounded-xl border border-dashed border-border bg-muted/30">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <Archive className="size-3.5" /> Arquivados ({fields.length})
        </span>
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="space-y-2 border-t border-border p-4">
          {fields.map((f) => (
            <li key={f.id} className="flex items-center justify-between rounded-md border border-dashed border-border bg-background px-3 py-2 text-sm">
              <div>
                <span className="font-medium">{f.label}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {f.responseCount} resposta{f.responseCount === 1 ? "" : "s"}
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onReinstate(f.id)}>
                <RotateCcw className="size-3.5" /> Restaurar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-archived-section.test.tsx`
Expected: PASS (2 tests).

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-archived-section.tsx src/components/trips/__tests__/form-builder-archived-section.test.tsx
git commit -m "feat(form-builder): add archived section component"
```

---

### Task 1.10: Add `form-builder-empty.tsx` (empty state for canvas)

**Files:**
- Create: `src/components/trips/form-builder-empty.tsx`
- Test: `src/components/trips/__tests__/form-builder-empty.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-empty.test.tsx
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"

describe("FormBuilderEmpty", () => {
  it("shows the empty-state message and CTA hint", () => {
    render(<FormBuilderEmpty />)
    expect(screen.getByText(/Nenhum campo personalizado/)).toBeInTheDocument()
    expect(screen.getByText(/adicione um campo na barra lateral/)).toBeInTheDocument()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-empty.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/trips/form-builder-empty.tsx
import { Sparkles } from "lucide-react"

export function FormBuilderEmpty() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
      <Sparkles className="mx-auto size-5 text-muted-foreground" />
      <p className="mt-3 text-sm font-medium">Nenhum campo personalizado ainda</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Adicione um campo na barra lateral à direita para coletar mais informações dos viajantes.
      </p>
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-empty.test.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-empty.tsx src/components/trips/__tests__/form-builder-empty.test.tsx
git commit -m "feat(form-builder): add empty-state for canvas"
```

---

### Task 1.11: Add `form-builder-add-zone.tsx` (bottom of canvas)

**Files:**
- Create: `src/components/trips/form-builder-add-zone.tsx`
- Test: `src/components/trips/__tests__/form-builder-add-zone.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/form-builder-add-zone.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderAddZone } from "@/components/trips/form-builder-add-zone"

describe("FormBuilderAddZone", () => {
  it("renders a dashed zone with plus icon and label", () => {
    render(<FormBuilderAddZone onClick={vi.fn()} />)
    expect(screen.getByText("Adicionar campo")).toBeInTheDocument()
  })

  it("calls onClick when activated", () => {
    const onClick = vi.fn()
    render(<FormBuilderAddZone onClick={onClick} />)
    fireEvent.click(screen.getByTestId("add-zone"))
    expect(onClick).toHaveBeenCalled()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/components/trips/__tests__/form-builder-add-zone.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/trips/form-builder-add-zone.tsx
"use client"

import { Plus } from "lucide-react"

export function FormBuilderAddZone({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-testid="add-zone"
      onClick={onClick}
      className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted/40 hover:text-foreground"
    >
      <Plus className="size-4" /> Adicionar campo
    </button>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/components/trips/__tests__/form-builder-add-zone.test.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/trips/form-builder-add-zone.tsx src/components/trips/__tests__/form-builder-add-zone.test.tsx
git commit -m "feat(form-builder): add 'Adicionar campo' bottom zone"
```

---

### Task 1.12: Add `FormBuilderSidebar.tsx` (right sidebar with categories)

**Files:**
- Create: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderSidebar } from "@/views/trips/manage/form-builder/FormBuilderSidebar"
import type { FormFieldType } from "@/domains/trips"

describe("FormBuilderSidebar", () => {
  it("renders the search input and 4 category headings", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    expect(screen.getByPlaceholderText("Buscar tipo de campo")).toBeInTheDocument()
    expect(screen.getByText("Texto")).toBeInTheDocument()
    expect(screen.getByText("Escolha")).toBeInTheDocument()
    expect(screen.getByText("Dados")).toBeInTheDocument()
    expect(screen.getByText("Contato")).toBeInTheDocument()
  })

  it("renders all 8 field-type buttons", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    expect(screen.getAllByTestId("field-type-button")).toHaveLength(8)
  })

  it("calls onAdd with the type when a button is clicked", () => {
    const onAdd = vi.fn()
    render(<FormBuilderSidebar onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith<[FormFieldType]>("short_text")
  })

  it("filters field types by search term", () => {
    render(<FormBuilderSidebar onAdd={vi.fn()} />)
    fireEvent.change(screen.getByPlaceholderText("Buscar tipo de campo"), { target: { value: "email" } })
    const visible = screen.getAllByTestId("field-type-button")
    expect(visible).toHaveLength(1)
    expect(screen.getByText("Email")).toBeInTheDocument()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/views/trips/manage/form-builder/FormBuilderSidebar.tsx
"use client"

import { useMemo, useState } from "react"
import {
  TextCursor, AlignLeft, CircleDot, CheckSquare, Hash, Calendar, Mail, Phone, Search,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { FormFieldType } from "@/domains/trips"

const CATEGORIES: { label: string; items: { type: FormFieldType; label: string; Icon: typeof TextCursor }[] }[] = [
  { label: "Texto", items: [
    { type: "short_text", label: "Resposta curta", Icon: TextCursor },
    { type: "long_text", label: "Parágrafo", Icon: AlignLeft },
  ]},
  { label: "Escolha", items: [
    { type: "single_choice", label: "Escolha única", Icon: CircleDot },
    { type: "multi_choice", label: "Múltipla escolha", Icon: CheckSquare },
  ]},
  { label: "Dados", items: [
    { type: "number", label: "Número", Icon: Hash },
    { type: "date", label: "Data", Icon: Calendar },
  ]},
  { label: "Contato", items: [
    { type: "email", label: "Email", Icon: Mail },
    { type: "phone", label: "Telefone", Icon: Phone },
  ]},
]

export function FormBuilderSidebar({ onAdd }: { onAdd: (type: FormFieldType) => void }) {
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return CATEGORIES
    return CATEGORIES
      .map((c) => ({ ...c, items: c.items.filter((i) => i.label.toLowerCase().includes(q) || i.type.includes(q)) }))
      .filter((c) => c.items.length > 0)
  }, [query])

  return (
    <aside className="w-full md:w-[320px] md:shrink-0 md:border-l md:border-border md:bg-card" data-testid="form-builder-sidebar">
      <div className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tipo de campo"
            className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>
      <div className="space-y-5 px-4 pb-6">
        {filtered.map((cat) => (
          <div key={cat.label}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{cat.label}</p>
            <div className="grid grid-cols-2 gap-2">
              {cat.items.map(({ type, label, Icon }) => (
                <button
                  key={type}
                  type="button"
                  data-testid="field-type-button"
                  onClick={() => onAdd(type)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-4 text-xs font-medium transition-colors",
                    "hover:border-primary/40 hover:bg-primary/5"
                  )}
                >
                  <Icon className="size-5 text-muted-foreground" />
                  <span className="text-center leading-tight">{label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx`
Expected: PASS (4 tests).

**Step 5: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderSidebar.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderSidebar.test.tsx
git commit -m "feat(form-builder): add right sidebar with 4 categories and search"
```

---

### Task 1.13: Add `FormBuilderCanvas.tsx`

**Files:**
- Create: `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderCanvas } from "@/views/trips/manage/form-builder/FormBuilderCanvas"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const custom: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Como soube da viagem?", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]
const archived: (FormFieldRow & { responseCount: number })[] = []

describe("FormBuilderCanvas", () => {
  it("renders the 5 fixed-field cards at the top", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    expect(screen.getByTestId("fixed-card-full_name")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-email")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-phone")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-party_size")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-notes")).toBeInTheDocument()
  })

  it("renders custom field cards below the fixed ones", () => {
    render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    expect(screen.getByTestId("field-card-collapsed")).toBeInTheDocument()
    expect(screen.getByText("Como soube da viagem?")).toBeInTheDocument()
  })

  it("shows empty state when no custom fields", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    expect(screen.getByText(/Nenhum campo personalizado/)).toBeInTheDocument()
  })

  it("renders the add zone at the bottom", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    expect(screen.getByTestId("add-zone")).toBeInTheDocument()
  })

  it("calls onAddClick when add zone is clicked", () => {
    const onAddClick = vi.fn()
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={onAddClick} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    fireEvent.click(screen.getByTestId("add-zone"))
    expect(onAddClick).toHaveBeenCalled()
  })

  it("expands a card when expandedFieldId matches", () => {
    render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId="c-1" onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />)
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/views/trips/manage/form-builder/FormBuilderCanvas.tsx
"use client"

import { FIXED_FIELDS } from "@/lib/fixed-fields"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import { FormBuilderAddZone } from "@/components/trips/form-builder-add-zone"
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import type { FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"

export function FormBuilderCanvas({
  active,
  archived,
  expandedFieldId,
  onCardClick,
  onPatch,
  onDone,
  onArchive,
  onReinstate,
  onAddClick,
  onCardMoveUp,
  onCardMoveDown,
}: {
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
  expandedFieldId: string | null
  onCardClick: (id: string) => void
  onPatch: (id: string, patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: (id: string) => void
  onReinstate: (id: string) => void
  onAddClick: () => void
  onCardMoveUp: (id: string) => void
  onCardMoveDown: (id: string) => void
}) {
  return (
    <div className="flex-1 px-4 py-6 md:px-8" data-testid="form-builder-canvas">
      <div className="mx-auto max-w-2xl space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Campos fixos (inclusos automaticamente)</p>
        {FIXED_FIELDS.map((f, idx) => (
          <FormBuilderFixedCard key={f.id} field={f} index={idx} />
        ))}

        <p className="mt-8 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Campos personalizados</p>
        {active.length === 0 ? (
          <FormBuilderEmpty />
        ) : (
          <div className="space-y-3">
            {active.map((field) => (
              <FormBuilderFieldCard
                key={field.id}
                field={field}
                expanded={expandedFieldId === field.id}
                onClick={() => onCardClick(field.id)}
                onPatch={(patch) => onPatch(field.id, patch)}
                onDone={onDone}
                onArchive={() => onArchive(field.id)}
                onMoveUp={() => onCardMoveUp(field.id)}
                onMoveDown={() => onCardMoveDown(field.id)}
              />
            ))}
          </div>
        )}

        <FormBuilderAddZone onClick={onAddClick} />

        <FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />
      </div>
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx`
Expected: PASS (6 tests).

**Step 5: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderCanvas.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.test.tsx
git commit -m "feat(form-builder): add canvas (fixed + custom + archived + add-zone)"
```

---

### Task 1.14: Add `FormBuilderAddDrawer.tsx` (mobile Drawer for sidebar)

**Files:**
- Create: `src/views/trips/manage/form-builder/FormBuilderAddDrawer.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx`

> Read `src/components/ui/sheet.tsx` to learn the existing `Sheet`, `SheetContent`, `SheetHeader`, `SheetTitle` primitives.

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderAddDrawer } from "@/views/trips/manage/form-builder/FormBuilderAddDrawer"

describe("FormBuilderAddDrawer", () => {
  it("renders the sidebar content when open", () => {
    render(<FormBuilderAddDrawer open onOpenChange={vi.fn()} onAdd={vi.fn()} />)
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
  })

  it("calls onAdd when a type is picked and onOpenChange(false) afterwards", () => {
    const onAdd = vi.fn()
    const onOpenChange = vi.fn()
    render(<FormBuilderAddDrawer open onOpenChange={onOpenChange} onAdd={onAdd} />)
    fireEvent.click(screen.getByRole("button", { name: "Resposta curta" }))
    expect(onAdd).toHaveBeenCalledWith("short_text")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/views/trips/manage/form-builder/FormBuilderAddDrawer.tsx
"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormBuilderSidebar } from "./FormBuilderSidebar"
import type { FormFieldType } from "@/domains/trips"

export function FormBuilderAddDrawer({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (type: FormFieldType) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Adicionar campo</SheetTitle>
        </SheetHeader>
        <FormBuilderSidebar
          onAdd={(type) => {
            onAdd(type)
            onOpenChange(false)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx`
Expected: PASS (2 tests).

**Step 5: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderAddDrawer.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderAddDrawer.test.tsx
git commit -m "feat(form-builder): add mobile Drawer wrapping the sidebar"
```

---

### Task 1.15: Add `FormBuilderEditSheet.tsx` (mobile bottom sheet for inline editor)

**Files:**
- Create: `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { FormBuilderEditSheet } from "@/views/trips/manage/form-builder/FormBuilderEditSheet"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "short_text", label: "Email",
  placeholder: null, help_text: null, is_required: false, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderEditSheet", () => {
  it("renders the field editor when open", () => {
    render(<FormBuilderEditSheet field={field} open onOpenChange={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByTestId("field-editor")).toBeInTheDocument()
  })

  it("calls onDone and onOpenChange(false) when Done is clicked", () => {
    const onDone = vi.fn()
    const onOpenChange = vi.fn()
    render(<FormBuilderEditSheet field={field} open onOpenChange={onOpenChange} onPatch={vi.fn()} onDone={onDone} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(onDone).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx
"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

export function FormBuilderEditSheet({
  field,
  open,
  onOpenChange,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Editar campo</SheetTitle>
        </SheetHeader>
        {field && (
          <div className="pt-4">
            <FormBuilderFieldEditor
              field={field}
              onPatch={onPatch}
              onDone={() => { onDone(); onOpenChange(false) }}
              onArchive={onArchive}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`
Expected: PASS (2 tests).

**Step 5: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx
git commit -m "feat(form-builder): add mobile bottom sheet for field editor"
```

---

### Task 1.16: Refactor `FormBuilderTab.tsx` (compose sidebar + canvas, wire auto-save)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx`
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
- Delete: `src/components/trips/form-builder-add-sheet.tsx` (replaced by sidebar)

> Read `src/views/trips/manage/form-builder/FormBuilderTab.tsx` (existing). Read `src/domains/trips/actions.ts` to confirm the new action signatures.

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import { addFormFieldAction, updateFormFieldAction, archiveFormFieldAction, reinstateFormFieldAction } from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Inicial", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab", () => {
  beforeEach(() => vi.clearAllMocks())

  it("renders the canvas and the sidebar on desktop", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    expect(screen.getByTestId("form-builder-canvas")).toBeInTheDocument()
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
  })

  it("adds a new field when a sidebar type is clicked", async () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...fields[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByRole("button", { name: "Email" }))
    await waitFor(() => expect(addFormFieldAction).toHaveBeenCalledWith({ tripId: "t-1", type: "email", sortOrder: 1 }))
  })

  it("expands a field when its card is clicked", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
  })

  it("collapses a field when Done is clicked", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
  })

  it("auto-saves label patches after debounce", async () => {
    vi.useFakeTimers()
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    const input = screen.getByLabelText("Rótulo")
    fireEvent.change(input, { target: { value: "Email atualizado" } })
    vi.advanceTimersByTime(500)
    await waitFor(() => expect(updateFormFieldAction).toHaveBeenCalledWith("c-1", { label: "Email atualizado" }))
    vi.useRealTimers()
  })

  it("archives a field when trash is clicked", async () => {
    vi.mocked(archiveFormFieldAction).mockResolvedValue(undefined)
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }))
    await waitFor(() => expect(archiveFormFieldAction).toHaveBeenCalledWith("t-1", "c-1"))
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: FAIL — old component does not have `form-builder-canvas` testid or auto-save.

**Step 3: Replace `FormBuilderTab.tsx`**

```tsx
// src/views/trips/manage/form-builder/FormBuilderTab.tsx
"use client"

import { useState, useTransition, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import {
  addFormFieldAction, updateFormFieldAction,
  archiveFormFieldAction, reinstateFormFieldAction,
  type UpdateFormFieldPatch,
} from "@/domains/trips/actions"
import type { FormFieldType } from "@/domains/trips"
import { FormBuilderCanvas } from "./FormBuilderCanvas"
import { FormBuilderSidebar } from "./FormBuilderSidebar"
import { FormBuilderAddDrawer } from "./FormBuilderAddDrawer"
import { FormBuilderEditSheet } from "./FormBuilderEditSheet"
import type { FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"

export function FormBuilderTab({
  tripId,
  active,
  archived,
}: {
  tripId: string
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
}) {
  const router = useRouter()
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [mobileAddOpen, setMobileAddOpen] = useState(false)
  const [mobileEditOpen, setMobileEditOpen] = useState(false)

  const expandedField = useMemo(
    () => active.find((f) => f.id === expandedFieldId) ?? null,
    [active, expandedFieldId]
  )

  const save = async (patch: UpdateFormFieldPatch) => {
    if (!expandedFieldId) return { ok: true as const }
    return updateFormFieldAction(expandedFieldId, patch as UpdateFormFieldPatch)
  }
  const { patch, flush } = useDebouncedAutoSave<UpdateFormFieldPatch>(save, { delay: 400 })

  const onAdd = (type: FormFieldType) => {
    startTransition(async () => {
      const result = await addFormFieldAction({ tripId, type, sortOrder: active.length })
      if (result.ok) {
        setExpandedFieldId(result.field.id)
        router.refresh()
      }
    })
  }

  const onPatch = (id: string, p: FormBuilderFieldPatch) => {
    if (id !== expandedFieldId) setExpandedFieldId(id)
    const mapped: UpdateFormFieldPatch = {}
    if (p.label !== undefined) (mapped as { label?: string }).label = p.label
    if (p.help_text !== undefined) (mapped as { help_text?: string | null }).help_text = p.help_text
    if (p.type !== undefined) (mapped as { type?: FormFieldType }).type = p.type
    if (p.is_required !== undefined) (mapped as { is_required?: boolean }).is_required = p.is_required
    patch(mapped)
  }

  const onDone = () => {
    flush()
    setExpandedFieldId(null)
    setMobileEditOpen(false)
  }

  const onArchive = (id: string) => {
    startTransition(async () => {
      await archiveFormFieldAction(tripId, id)
      if (expandedFieldId === id) setExpandedFieldId(null)
      router.refresh()
    })
  }

  const onReinstate = (id: string) => {
    startTransition(async () => {
      await reinstateFormFieldAction(tripId, id)
      router.refresh()
    })
  }

  const onCardClick = (id: string) => {
    setExpandedFieldId(id)
    setMobileEditOpen(true)
  }

  return (
    <div className="md:flex md:items-start" data-testid="form-builder-tab">
      <div className="hidden md:block md:flex-1">
        <FormBuilderCanvas
          active={active}
          archived={archived}
          expandedFieldId={expandedFieldId}
          onCardClick={onCardClick}
          onPatch={onPatch}
          onDone={onDone}
          onArchive={onArchive}
          onReinstate={onReinstate}
          onAddClick={() => setMobileAddOpen(true)}
          onCardMoveUp={() => {}}
          onCardMoveDown={() => {}}
        />
      </div>

      <div className="hidden md:block">
        <FormBuilderSidebar onAdd={onAdd} />
      </div>

      <div className="md:hidden">
        <FormBuilderCanvas
          active={active}
          archived={archived}
          expandedFieldId={null}
          onCardClick={onCardClick}
          onPatch={onPatch}
          onDone={onDone}
          onArchive={onArchive}
          onReinstate={onReinstate}
          onAddClick={() => setMobileAddOpen(true)}
          onCardMoveUp={() => {}}
          onCardMoveDown={() => {}}
        />
        <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <Button onClick={() => setMobileAddOpen(true)} className="w-full">
            <Plus /> Adicionar campo
          </Button>
        </div>
      </div>

      <FormBuilderAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
      <FormBuilderEditSheet
        field={expandedField}
        open={mobileEditOpen && expandedFieldId !== null}
        onOpenChange={setMobileEditOpen}
        onPatch={(p) => expandedFieldId && onPatch(expandedFieldId, p)}
        onDone={onDone}
        onArchive={() => expandedFieldId && onArchive(expandedFieldId)}
      />
    </div>
  )
}
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx`
Expected: PASS (6 tests).

**Step 5: Delete the now-unused old Sheet file**

```bash
git rm src/components/trips/form-builder-add-sheet.tsx
```

**Step 6: Lint + typecheck + test**

```bash
npm run lint
npm run typecheck
npm run test
```

Expected: all green.

**Step 7: Commit**

```bash
git add src/views/trips/manage/form-builder/FormBuilderTab.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderTab.test.tsx
git commit -m "feat(form-builder): compose canvas + sidebar, wire auto-save, mobile drawer"
git add -u src/components/trips/form-builder-add-sheet.tsx
git commit --amend --no-edit || git commit -m "chore(form-builder): remove obsolete add-sheet"
```

---

### Task 1.17: Final verification — build + dogfood

**Step 1: Build**

```bash
npm run build
```

Expected: green build.

**Step 2: Coverage**

```bash
npm run test:coverage
```

Expected: lines/statements/functions ≥ 75%, branches ≥ 70%.

**Step 3: Manual dogfood (record in `docs/.dogfood/`)**

Open the app, navigate to a draft trip, click the "Formulário público" tab. Verify:
- 5 fixed-field cards appear at the top, read-only
- Right sidebar shows 4 categories with 8 field types and a search
- Click "Resposta curta" in sidebar → new card appears at the end of canvas
- Click the new card → it expands inline with Rótulo/Help text/Tipo/Obrigatório/Arquivar/Concluído
- Type a label → wait 1s → check the DB row has the new label
- Click "Concluído" → card collapses
- Click "Arquivar" → card moves to "Arquivados (1)" at the bottom
- Open "Arquivados" → click "Restaurar" → card returns to canvas
- Resize to mobile (≤ 768px) → canvas full-width, "Adicionar campo" button at bottom, "Adicionar" opens Drawer with the 8 types
- Tap a custom field card → bottom sheet with the editor opens

Save observations to `docs/.dogfood/form-builder-redesign-2026-06.md` (a few bullet points; no need to be exhaustive).

**Step 4: Commit dogfood notes**

```bash
git add docs/.dogfood/form-builder-redesign-2026-06.md
git commit -m "docs(dogfood): form-builder IA redesign PR1 verification"
```

**Step 5: Open PR**

Title: `feat(form-builder): Tally-style IA — sidebar, click-add, inline edit, auto-save, fixed fields`
Description: link to the plan, summary of decisions (1-13), screenshots of the new canvas + sidebar, dogfood notes.

**PR 1 ends here.** Wait for review + merge before starting PR 2.

---

# PR 2 — Drag-and-drop and reorder

**Scope:** Add `@dnd-kit` and wire:
- Drag from sidebar → drops at a specific position in canvas
- Drag from one canvas position to another → reorders
- Keyboard a11y (Alt+↑/↓) reordering (already partially in PR 1's `FormBuilderFieldCard`)
- Visual feedback during drag (scale, rotation, opacity)
- Tests + a11y

**Validates:** Drag a sidebar field type → drop between two existing cards → new card appears at that position. Drag a custom card to a different position → reorders persist after refresh.

**Estimated commits:** 6-8.

> Read PR 1's `FormBuilderFieldCard.tsx` and `FormBuilderCanvas.tsx` first to understand the current shape. Read PR 1's `FormBuilderTab.tsx` to see state plumbing.

### Task 2.1: Install `@dnd-kit`

**Step 1: Install**

```bash
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

**Step 2: Verify**

```bash
cat package.json | grep "@dnd-kit"
```

Expected: three new entries.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore(deps): add @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities"
```

---

### Task 2.2: Make canvas cards sortable

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx`
- Modify: `src/components/trips/form-builder-field-card.tsx` (add `draggable` / `attributes` / `listeners` props)
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx`

> Reference: https://docs.dndkit.com/presets/sortable. The `SortableContext` + `useSortable` pattern.

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { DndContext } from "@dnd-kit/core"
import { FormBuilderCanvas } from "@/views/trips/manage/form-builder/FormBuilderCanvas"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const active: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "A", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
  { id: "c-2", trip_group_id: "t-1", type: "short_text", label: "B", placeholder: null, help_text: null, is_required: false, sort_order: 1, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderCanvas (sortable)", () => {
  it("renders each custom card with a data-sortable-id", () => {
    render(
      <DndContext>
        <FormBuilderCanvas active={active} archived={[]} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />
      </DndContext>
    )
    expect(screen.getByTestId("field-card-collapsed")).toHaveAttribute("data-sortable-id", "c-1")
    expect(screen.getAllByTestId("field-card-collapsed")[1]).toHaveAttribute("data-sortable-id", "c-2")
  })
})
```

**Step 2: Run test, expect failure**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx`
Expected: FAIL — `data-sortable-id` not present.

**Step 3: Wire `useSortable` in `FormBuilderFieldCard`**

In `src/components/trips/form-builder-field-card.tsx`, add a `sortable` prop that, when present, applies `attributes` and `listeners` to the collapsed card. Add a `data-sortable-id` to the card.

```tsx
// add to imports
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

// add inside FormBuilderFieldCard, before the return:
const sortable = useSortable({ id: field.id, disabled: expanded })

// wrap the collapsed card root in:
<div
  ref={sortable.setNodeRef}
  style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}
  data-sortable-id={field.id}
  data-dragging={sortable.isDragging || undefined}
  className={cn("group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40 cursor-pointer", sortable.isDragging && "opacity-50", sortable.isDragging && "rotate-1 scale-[1.02] shadow-lg")}
  {...sortable.attributes}
  {...sortable.listeners}
  onClick={onClick}
>
```

(Adjust to preserve existing data-testid, role, tabIndex, onKeyDown. Replace the existing collapsed root `<div>` with the new one.)

**Step 4: Wrap the custom list in `SortableContext` in `FormBuilderCanvas`**

```tsx
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"

// inside the custom list block:
<SortableContext items={active.map((f) => f.id)} strategy={verticalListSortingStrategy}>
  <div className="space-y-3">{active.map(...)}</div>
</SortableContext>
```

**Step 5: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx`
Expected: PASS.

**Step 6: Re-run all tests**

```bash
npm run test
```

Expected: all green.

**Step 7: Commit**

```bash
git add src/components/trips/form-builder-field-card.tsx src/views/trips/manage/form-builder/FormBuilderCanvas.tsx src/views/trips/manage/form-builder/__tests__/FormBuilderCanvas.dnd.test.tsx
git commit -m "feat(form-builder): make canvas custom cards sortable via @dnd-kit"
```

---

### Task 2.3: Add drag-from-sidebar

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx` (use `useDraggable` from `@dnd-kit/core`)
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx` (wrap in `DndContext`, handle `onDragEnd`)
- Test: `src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import { addFormFieldAction, reorderFormFieldsAction } from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const active: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "A", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab (DnD)", () => {
  it("adds a field at the end when its sidebar type is clicked (fallback for click-only)", async () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...active[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={active} archived={[]} />)
    fireEvent.click(screen.getByRole("button", { name: "Email" }))
    await waitFor(() => expect(addFormFieldAction).toHaveBeenCalledWith({ tripId: "t-1", type: "email", sortOrder: 1 }))
  })
})
```

**Step 2: Wire `useDraggable` on sidebar items**

In `FormBuilderSidebar.tsx`, each field-type button uses `useDraggable` with a `draggableId` like `sidebar:short_text`. The `onAdd` still fires on click (fallback for touch/keyboard).

```tsx
// inside the field-type button:
import { useDraggable } from "@dnd-kit/core"

// inside the component:
const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `sidebar:${type}` })

// button becomes:
<button
  ref={setNodeRef}
  data-dragging={isDragging || undefined}
  data-draggable-id={`sidebar:${type}`}
  {...attributes}
  {...listeners}
  onClick={() => onAdd(type)}
  className={cn(..., isDragging && "opacity-50 cursor-grabbing")}
>
```

**Step 3: Add `DndContext` to `FormBuilderTab` with `onDragEnd`**

```tsx
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"

// inside FormBuilderTab:
const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor))

const onDragEnd = (e: DragEndEvent) => {
  const { active, over } = e
  if (!over) return
  if (String(active.id).startsWith("sidebar:")) {
    const type = String(active.id).replace("sidebar:", "") as FormFieldType
    const overId = String(over.id)
    const overIdx = active.findIndex((f) => f.id === overId)
    const insertAt = overIdx === -1 ? active.length : overIdx
    startTransition(async () => {
      const result = await addFormFieldAction({ tripId, type, sortOrder: insertAt })
      if (result.ok) {
        const next = [...active]
        next.splice(insertAt, 0, result.field)
        const orderedIds = next.map((f) => f.id)
        await reorderFormFieldsAction(tripId, orderedIds)
        router.refresh()
      }
    })
    return
  }
  const fromId = String(active.id)
  const toId = String(over.id)
  if (fromId === toId) return
  const fromIdx = active.findIndex((f) => f.id === fromId)
  const toIdx = active.findIndex((f) => f.id === toId)
  if (fromIdx < 0 || toIdx < 0) return
  const reordered = arrayMove(active, fromIdx, toIdx)
  startTransition(async () => {
    await reorderFormFieldsAction(tripId, reordered.map((f) => f.id))
    router.refresh()
  })
}

// wrap the entire return in:
<DndContext sensors={sensors} onDragEnd={onDragEnd}>
  ...existing JSX...
</DndContext>
```

**Step 4: Run test, expect pass**

Run: `npx vitest run src/views/trips/manage/form-builder/__tests__/FormBuilderTab.dnd.test.tsx`
Expected: PASS.

**Step 5: Re-run all tests + lint + typecheck**

```bash
npm run check
```

Expected: green.

**Step 6: Commit**

```bash
git add src/views/trips/manage/form-builder/
git commit -m "feat(form-builder): drag-from-sidebar and drag-to-reorder"
```

---

### Task 2.4: Add visual drop indicator (between cards)

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx`

> Use `useDndContext` to detect the active drag and render a subtle horizontal line above the target card.

**Step 1: Implement**

Add a thin client component `FormBuilderDropZone` that uses `useDroppable` and renders a 2px line above itself when hovered. Insert it between each custom card in the canvas.

**Step 2: Test manually + commit**

```bash
git commit -m "feat(form-builder): drop indicator line between cards"
```

(Detailed test in PR 2 review cycle.)

---

### Task 2.5: Final verification (PR 2)

```bash
npm run lint && npm run typecheck && npm run test:coverage && npm run build
```

Open PR titled `feat(form-builder): drag-and-drop and reorder (PR 2)`. Screenshots of mid-drag. Dogfood notes appended to `docs/.dogfood/form-builder-redesign-2026-06.md`.

**PR 2 ends here.**

---

# PR 3 — Polish: visual, mobile, accessibility, archive

**Scope:**
- Dotted background in canvas (CSS)
- Empty-state illustration (optional SVG)
- Mobile bottom sheet for inline editor (already in PR 1; polish in PR 3)
- Keyboard navigation polish (Tab order, focus rings on cards, ARIA labels)
- Archive section visual polish
- Animation: card expand/collapse transition
- Final dogfood + AGENTS.md note about the new IA

**Validates:** Visual matches the reference image (with warm palette). Mobile flow is fluid. Keyboard users can tab between cards, Enter to expand, Esc to collapse, Alt+↑/↓ to reorder. Screen reader announces field type, label, required, help text.

**Estimated commits:** 5-7.

### Task 3.1: Add dotted background utility

**Files:**
- Modify: `src/app/globals.css`

**Step 1: Add utility**

```css
@layer utilities {
  .bg-dotted {
    background-color: var(--background);
    background-image: radial-gradient(circle, var(--border-subtle) 1px, transparent 1px);
    background-size: 16px 16px;
    background-position: 0 0;
  }
}
```

**Step 2: Apply to canvas**

In `FormBuilderCanvas.tsx`, change the root `<div>` to use `bg-dotted` on desktop only:

```tsx
<div className="flex-1 bg-dotted px-4 py-6 md:px-8" data-testid="form-builder-canvas">
```

**Step 3: Commit**

```bash
git add src/app/globals.css src/views/trips/manage/form-builder/FormBuilderCanvas.tsx
git commit -m "feat(form-builder): dotted background on canvas (desktop)"
```

---

### Task 3.2: Animation polish on expand/collapse

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`

**Step 1: Wrap editor in a transition**

Use Tailwind's `data-state` attribute + `transition` + `animate-*` utilities. If the existing shadcn `Collapsible` primitive exists, use it. If not, add a small inline height animation using CSS `data-state` and `grid-template-rows: 0fr → 1fr` trick.

**Step 2: Test + commit**

```bash
git commit -m "feat(form-builder): animate card expand/collapse"
```

---

### Task 3.3: Accessibility audit

**Files:**
- Modify: `src/components/trips/form-builder-field-card.tsx`
- Modify: `src/components/trips/form-builder-field-editor.tsx`
- Modify: `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx`

**Step 1: ARIA + focus polish**

- Each collapsed card is `role="button"` with `aria-expanded={expanded}` and `aria-controls={editor-id}`.
- Editor panel has matching `id` and `aria-label="Editar campo X"`.
- Search input has `role="searchbox"` and visible focus ring.
- Field type buttons have `aria-label="Adicionar campo Resposta curta"`.
- After expand, focus moves to the first input (Rótulo). After "Done" or click-outside, focus returns to the collapsed card.

**Step 2: Add a11y test file**

Create `src/components/trips/__tests__/form-builder-field-card.a11y.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { axe, toHaveNoViolations } from "vitest-axe"
expect.extend(toHaveNoViolations)

import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "email", label: "Email",
  placeholder: null, help_text: null, is_required: true, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderFieldCard a11y", () => {
  it("has no violations when collapsed", async () => {
    const { container } = render(<FormBuilderFieldCard field={field} expanded={false} onClick={() => {}} onPatch={() => {}} onDone={() => {}} onArchive={() => {}} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
```

**Step 3: Add `vitest-axe` dep**

```bash
npm install --save-dev vitest-axe
```

**Step 4: Run all a11y tests**

```bash
npx vitest run src/components/trips/__tests__/*.a11y.test.tsx
```

Expected: PASS.

**Step 5: Commit**

```bash
git add .
git commit -m "feat(form-builder): accessibility polish (ARIA, focus, a11y tests)"
```

---

### Task 3.4: Mobile polish

**Files:**
- Modify: `src/views/trips/manage/form-builder/FormBuilderTab.tsx`

**Step 1: Test the mobile flow**

- Resize to 375px
- Bottom button "Adicionar campo" opens Drawer; tapping a type adds and closes
- Tap a custom card → bottom sheet with editor opens
- Type into the editor; check it auto-saves; close with "Concluído"
- Verify 44px touch targets on all buttons
- Verify the bottom button doesn't overlap the bottom nav (`pb-24` if needed)

**Step 2: Adjust spacing/touch targets as needed**

**Step 3: Commit**

```bash
git commit -m "fix(form-builder): mobile touch target + bottom nav clearance"
```

---

### Task 3.5: Update `AGENTS.md` and `README.md`

**Files:**
- Modify: `AGENTS.md` (add a note in "Frontend UX Rules > Skeletons and Loading States" or a new section "Form Builder IA")
- Modify: `README.md` (brief mention in the architecture section if relevant)

**Step 1: Add a section to `AGENTS.md`**

```markdown
### Form Builder IA (Form tab at `/trips/[tripId]/form`)

- Layout: right sidebar (4 categories: Texto/Escolha/Dados/Contato) + canvas (5 locked fixed fields on top, N custom fields below, archived section at bottom).
- Field state: collapsed (preview) ↔ expanded (inline editor). At most 1 expanded.
- Add: click sidebar type → adds at end; drag from sidebar → drops at specific position.
- Reorder: drag from any point of a custom card; fixed cards are not draggable.
- Save: debounced auto-save (~400ms). "Done" only collapses.
- Mobile (< 768px): Drawer for sidebar, bottom sheet for editor.
- Visual: dotted background, warm palette, Manrope — same as the rest of the app.

This is the locked Tally-style IA. Do not regress to the Sheet-based add pattern.
```

**Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs(agents): add Form Builder IA section"
```

---

### Task 3.6: Final verification (PR 3)

```bash
npm run check
npm run test:coverage
npm run build
```

Open PR titled `feat(form-builder): visual, mobile, a11y polish (PR 3)`. Dogfood + screenshots + coverage report attached. Merge.

---

# Appendix A — Open Items (decided in implementation, not architecture)

These were explicitly deferred during the grill. Each is small and fits inside a regular task.

- **Sidebar search**: already in PR 1 (placeholder "Buscar tipo de campo"). 8 fields, so useful even with the small set. Already implemented.
- **Empty state illustration**: PR 3 may add an inline SVG; current text-only state is acceptable.
- **Drag preview style**: PR 2 sets `scale-[1.02] rotate-1 opacity-50`; can be tuned in PR 3.
- **Save indicator**: no persistent indicator in v1. If a user reports confusion, a subtle "salvo" badge can be added in a follow-up.
- **Conditional logic**: v2. Toggle removed from editor per decision #11.

# Appendix B — References

- `docs/plans/2026-06-05-trip-groups-public-form-management.md` — locked plan for trip groups ecosystem (decisions 1-15 from prior grill).
- `docs/plans/2026-05-30-tripkit-design-system-application.md` — design system tokens and visual guidelines.
- `src/app/globals.css` — TripKit design tokens (warm palette, radii, semantic colors).
- `src/domains/trips/repositories/form-fields.ts` — current data access.
- `src/domains/trips/actions.ts` — current server actions (will be refactored).
- `src/views/trips/manage/form-builder/FormBuilderTab.tsx` — current implementation (to be replaced).
- `src/components/trips/form-builder-field-card.tsx` — current card (to be refactored).
- `src/components/trips/form-builder-add-sheet.tsx` — current Sheet (to be deleted).

# Appendix C — PR Description Template

Use this for each PR:

```markdown
## What

[One paragraph describing the change in user-facing terms.]

## Why

[Link to the relevant decision from the grill table. E.g., "Implements decisions 1-9 of the form-builder redesign."]

## How

- Files changed: [list]
- New components: [list]
- New server actions: [list with new signatures]
- Tests added: [list with vitest paths]

## Screenshots

[Desktop canvas, desktop sidebar, mobile drawer, mobile bottom sheet, expanded editor with auto-save, archive section.]

## Test plan

- [ ] `npm run check` green
- [ ] `npm run test:coverage` ≥ 75/70
- [ ] `npm run build` green
- [ ] Manual: create draft trip → add 3 fields → reorder → edit one → archive one → restore → reload page
- [ ] Mobile: full flow on < 768px
- [ ] a11y: `vitest-axe` clean

## Decision reference

Locked decisions 1-13 in `docs/plans/2026-06-07-form-builder-tally-redesign.md`.
```
