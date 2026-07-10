# /trips/new Design Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. REQUIRED: superpowers:test-driven-development for every production change.

**Goal:** Align `/trips/new` with the locked design critique (A+B): honest field-level error recovery, mono/local control height on numeric fields, section chunking, required-copy without red dots, single exit trail, skeleton parity — without changing schema or shared Input/CurrencyInput defaults.

**Architecture:** Keep `createTripGroupAction` as the source of truth for validation (`fieldErrors` already returned). Wire them in `CreateTripForm` using the same `FieldError` + `aria-invalid` / `aria-describedby` pattern as `TripSettingsForm`. Layout stays flat (no cardwall, no section hairlines): three group labels + spacing. Surface-scoped classNames for mono/`h-11`. Deferred system-level primitive work lives in GitHub **#63**.

**Tech Stack:** Next.js App Router, React client form (`useTransition`), Vitest + Testing Library, existing `Input` / `CurrencyInput` / `PageHeader` / `Button`.

**Sources of truth (locked grill):**
- Critique: `.impeccable/critique/2026-07-10T19-36-11Z__src-app-app-trips-new.md`
- Scope: A+B (harden + layout); **not** C (schema / optional price)
- Sections: group labels + spacing only (no hairline)
- Required: one copy line; zero `RequiredIndicator`
- Exits: trail only; remove footer Cancel
- Tokens: surface overrides only; primitives → [#63](https://github.com/felipcsousa/tripkit/issues/63)
- Validation: server → UI only (no client business rules)
- Generic create failure copy: not “Erro ao salvar”

**Also mirror path:** `docs/superpowers/plans/2026-07-10-trips-new-design-alignment.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `src/views/trips/new/CreateTripForm.tsx` | Field errors, sections, required copy, mono/`h-11` local, remove Cancel, footer `mt-8`, focus first error |
| `src/views/trips/new/__tests__/CreateTripForm.test.tsx` | Update cancel tests; add field-error / layout / mono assertions |
| `src/views/trips/new/__tests__/CreateTripForm.fixes.test.tsx` | Keep noValidate + submit-only regressions; adjust if Cancel queries appear |
| `src/app/(app)/trips/new/page.tsx` | Trail: `min-h-11`, unify icon with loading (`ChevronLeft`) |
| `src/app/(app)/trips/new/loading.tsx` | Skeleton parity: trail, section labels, 2+2 grids, single footer CTA, control `h-11` |
| `src/app/(app)/trips/new/__tests__/page.test.tsx` | Trail touch-target class assertions if added |
| `src/app/(app)/trips/new/__tests__/loading.test.tsx` | Replace dual-footer / `h-10` expectations |
| `src/domains/trips/actions.ts` | Change create catch-all error string only (`Erro ao salvar` → create-specific) |
| `src/domains/trips/__tests__/actions.test.ts` | Expect new generic create error string if covered |

**Out of scope (do not touch):**
- `Input` / `CurrencyInput` default classes (→ #63)
- Zod schema / required fields
- Editorial Fraunces H1 on this sub-page
- Client-side date/price business validation
- `TripSettingsForm` RequiredIndicator cleanup (separate)

**PR strategy:** Single vertical PR preferred (one surface). Commit after each task. Conventional prefixes: `test:`, `feat:`, `fix:`, `refactor:`.

---

## Locked UI contract (implement exactly)

### Page (`page.tsx`)

```tsx
<div className="mx-auto max-w-2xl space-y-6">
  <Link
    href="/trips"
    className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
  >
    <ChevronLeft className="size-4" />
    Voltar para Viagens
  </Link>
  <PageHeader
    title="Criar viagem"
    description="Comece com o essencial. Você poderá refinar tudo na próxima tela."
  />
  <CreateTripForm action={createTripGroupAction} />
</div>
```

### Form structure (`CreateTripForm.tsx`)

1. Optional **global banner** only when `state?.error` **and** no `fieldErrors` keys: `role="alert"`, same visual language as `TripSettingsForm` alert (destructive border/bg).
2. Required copy (always):  
   `Todos os campos são necessários para criar o rascunho.`  
   (`text-sm text-muted-foreground`)
3. Sections (`space-y-8` between sections; fields `space-y-5` inside):
   - **Identidade** — `name`, `destination`
   - **Datas** — `departureDate` + `returnDate` in `grid grid-cols-1 gap-4 sm:grid-cols-2`
   - **Comercial** — `totalSpots` + `pricePerPerson` in same grid
4. Group labels: `text-sm font-medium text-muted-foreground` (not uppercase eyebrow, not Fraunces)
5. Field labels: keep `text-sm font-medium` — **no** `RequiredIndicator`
6. Numeric controls (local only):
   - dates / totalSpots: `className="h-11 font-mono tabular-nums"`
   - CurrencyInput: `inputClassName="h-11 font-mono tabular-nums"` (plus existing pl for prefix — CurrencyInput already adds `pl-10`; pass mono/h-11 via `inputClassName` merge)
7. Footer: `mt-8 flex justify-end` — **only** submit Button; no Cancel Link
8. Keep `noValidate` (dogfood regression: auto-submit / browser interference)
9. Keep value echo on error; keep price cents derivation as today

### Field error wiring

Mirror `TripSettingsForm`:

```tsx
type ActionState = {
  error?: string
  values?: Record<string, string>
  fieldErrors?: Record<string, string>
} | null

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-destructive">
      {error}
    </p>
  )
}
```

Per field:

```tsx
const fe = state?.fieldErrors ?? {}
const hasFieldErrors = Object.keys(fe).length > 0
// Input:
aria-invalid={!!fe.name}
aria-describedby={fe.name ? "name-error" : undefined}
// below:
<FieldError id="name-error" error={fe.name} />
```

**Banner policy:**

```tsx
{state?.error && !hasFieldErrors && (
  <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
    {state.error}
  </div>
)}
```

When Zod returns both `error: "Confira os campos…"` **and** `fieldErrors`, **do not** show the top banner — only inline errors. (Matches grill: banner for non-field errors only.)

**Focus first invalid** (after `setState` with fieldErrors):

Field order: `name` → `destination` → `departureDate` → `returnDate` → `totalSpots` → `pricePerPerson`.

```tsx
// inside startTransition after result:
setState(result)
if (result?.fieldErrors) {
  const order = ["name", "destination", "departureDate", "returnDate", "totalSpots", "pricePerPerson"] as const
  const first = order.find((k) => result.fieldErrors?.[k])
  if (first) {
    // next frame so DOM has aria-invalid nodes
    queueMicrotask(() => {
      document.getElementById(first)?.focus()
    })
  }
}
```

### Action copy (create only)

In `createTripGroupAction` catch (non-Zod, non-slug):

```ts
return { error: "Não foi possível criar a viagem. Tente novamente.", values }
```

Do **not** change `updateTripGroupAction` strings.

---

### Task 1: Field errors + a11y recovery (P0)

**Files:**
- Modify: `src/views/trips/new/CreateTripForm.tsx`
- Modify: `src/views/trips/new/__tests__/CreateTripForm.test.tsx`

- [ ] **Step 1: Write the failing tests**

Add to `CreateTripForm.test.tsx` (same transition mock pattern as existing):

```ts
describe("CreateTripForm field errors (server → UI)", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("renders inline field errors and aria-invalid from action fieldErrors", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: { name: "a", destination: "Paris" },
      fieldErrors: {
        name: "Nome deve ter pelo menos 2 caracteres.",
        returnDate: "A data de volta deve ser igual ou posterior à ida.",
      },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByText(/Nome deve ter pelo menos 2 caracteres/i)).toBeTruthy()
    })
    expect(screen.getByText(/data de volta deve ser igual/i)).toBeTruthy()

    const nameInput = container.querySelector("#name") as HTMLInputElement
    const returnInput = container.querySelector("#returnDate") as HTMLInputElement
    expect(nameInput.getAttribute("aria-invalid")).toBe("true")
    expect(returnInput.getAttribute("aria-invalid")).toBe("true")
    expect(nameInput.getAttribute("aria-describedby")).toBe("name-error")
  })

  it("does not show the top banner when fieldErrors are present", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      fieldErrors: { name: "Nome inválido." },
      values: { name: "a" },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByText(/Nome inválido/i)).toBeTruthy()
    })
    // Top summary must not appear when field errors carry the detail
    expect(screen.queryByText(/Confira os campos obrigatórios/i)).toBeNull()
  })

  it("shows role=alert banner for non-field errors (slug collision)", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Já existe uma viagem com esse nome.",
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Já existe uma viagem/i)
    })
  })

  it("focuses the first invalid field after a fieldErrors response", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      fieldErrors: {
        destination: "Destino inválido.",
        name: "Nome inválido.",
      },
      values: {},
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(document.activeElement?.id).toBe("name")
    })
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm run test -- --run src/views/trips/new/__tests__/CreateTripForm.test.tsx
```

Expected: FAIL — `fieldErrors` ignored; no `aria-invalid`; banner always shows summary; focus not moved.

- [ ] **Step 3: Minimal implementation**

Update `CreateTripForm.tsx`:

1. Extend local `ActionState` with `fieldErrors?: Record<string, string>`.
2. Add local `FieldError` helper (copy from `trip-settings-form.tsx` lines 36–43).
3. After `setState(result)`, run first-field focus microtask (order above).
4. Wire every control: `aria-invalid`, `aria-describedby`, `<FieldError />`.
5. Banner: only when `state?.error && !hasFieldErrors`, with `role="alert"`.
6. CurrencyInput: pass `aria-invalid` and `aria-describedby` (already supported).

Do **not** remove Cancel or add sections yet (next tasks) — keep this task focused on errors.

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm run test -- --run src/views/trips/new/__tests__/CreateTripForm.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add src/views/trips/new/CreateTripForm.tsx src/views/trips/new/__tests__/CreateTripForm.test.tsx
git commit -m "feat: wire create-trip fieldErrors with inline a11y recovery"
```

---

### Task 2: Create-specific generic error copy

**Files:**
- Modify: `src/domains/trips/actions.ts` (createTripGroupAction catch only)
- Modify: `src/domains/trips/__tests__/actions.test.ts` if a test asserts `"Erro ao salvar"`

- [ ] **Step 1: Grep and write/adjust test**

```bash
rg -n "Erro ao salvar" src/domains/trips
```

If a test expects the old string for create, change expectation to:

```ts
error: "Não foi possível criar a viagem. Tente novamente."
```

If no test covers the generic path, add one:

```ts
it("returns create-specific generic error when draft throws unexpected", async () => {
  mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
  mocks.createTripGroupDraft.mockRejectedValue(new Error("db down"))
  const fd = makeFormData({ /* valid shape from sibling tests */ })
  const result = await createTripGroupAction(null, fd)
  expect(result?.error).toBe("Não foi possível criar a viagem. Tente novamente.")
  expect(result?.values).toBeDefined()
})
```

- [ ] **Step 2: Run — expect FAIL** (old string)

```bash
npm run test -- --run src/domains/trips/__tests__/actions.test.ts
```

- [ ] **Step 3: Change only the create catch-all return**

```ts
// createTripGroupAction catch, after slug_collision branch:
return { error: "Não foi possível criar a viagem. Tente novamente.", values }
```

Leave `updateTripGroupAction` untouched.

- [ ] **Step 4: Run — PASS**

- [ ] **Step 5: Commit**

```bash
git add src/domains/trips/actions.ts src/domains/trips/__tests__/actions.test.ts
git commit -m "fix: use create-specific error copy on trip create failure"
```

---

### Task 3: Layout — sections, required copy, remove Cancel + dots

**Files:**
- Modify: `src/views/trips/new/CreateTripForm.tsx`
- Modify: `src/views/trips/new/__tests__/CreateTripForm.test.tsx`

- [ ] **Step 1: Write failing layout tests**

```ts
describe("CreateTripForm layout (critique A+B)", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("shows the required-fields copy and no RequiredIndicator dots", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    expect(
      screen.getByText(/Todos os campos são necessários para criar o rascunho/i)
    ).toBeTruthy()
    // RequiredIndicator is role=img aria-label=Obrigatório
    expect(container.querySelectorAll('[aria-label="Obrigatório"]')).toHaveLength(0)
  })

  it("renders the three group section labels", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(screen.getByText("Identidade")).toBeTruthy()
    expect(screen.getByText("Datas")).toBeTruthy()
    expect(screen.getByText("Comercial")).toBeTruthy()
  })

  it("does not render a Cancelar link", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(screen.queryByRole("link", { name: /cancelar/i })).toBeNull()
  })

  it("renders a single primary submit and footer uses mt-8", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const submit = screen.getByRole("button", { name: /criar viagem/i })
    expect(submit.className).toMatch(/\bbg-primary\b/)
    const footer = submit.closest("div")
    expect(footer?.className).toMatch(/\bmt-8\b/)
  })
})
```

**Remove or rewrite** the existing test:

```ts
it("renders the cancel link with the outline button variant classes", ...)
```

It must not remain as a green path for Cancel.

- [ ] **Step 2: Run — expect FAIL**

```bash
npm run test -- --run src/views/trips/new/__tests__/CreateTripForm.test.tsx
```

- [ ] **Step 3: Implement layout**

Restructure JSX to the locked contract (sections, copy, no dots, no Cancel, `mt-8` footer). Keep field error wiring from Task 1 intact.

Group section chrome example:

```tsx
<section className="space-y-5">
  <h2 className="text-sm font-medium text-muted-foreground">Identidade</h2>
  {/* name + destination fields */}
</section>
```

Outer form: `className="space-y-8"` (sections) or `space-y-5` with section wrappers using `space-y-8` between them — prefer:

```tsx
<form className="space-y-8" noValidate onSubmit={handleSubmit}>
```

- [ ] **Step 4: Run full form tests — PASS**

```bash
npm run test -- --run src/views/trips/new
```

- [ ] **Step 5: Commit**

```bash
git add src/views/trips/new/CreateTripForm.tsx src/views/trips/new/__tests__/CreateTripForm.test.tsx
git commit -m "feat: chunk create-trip form into labeled sections without cancel"
```

---

### Task 4: Surface mono + local h-11 on numeric controls

**Files:**
- Modify: `src/views/trips/new/CreateTripForm.tsx`
- Modify: `src/views/trips/new/__tests__/CreateTripForm.test.tsx`

- [ ] **Step 1: Failing test**

```ts
it("applies mono + h-11 on date, spots, and currency value inputs (surface-scoped)", () => {
  const { container } = render(<CreateTripForm action={vi.fn() as never} />)
  for (const id of ["departureDate", "returnDate", "totalSpots", "pricePerPerson"]) {
    const el = container.querySelector(`#${id}`) as HTMLInputElement
    expect(el).toBeTruthy()
    expect(el.className).toMatch(/\bfont-mono\b/)
    expect(el.className).toMatch(/\btabular-nums\b/)
    expect(el.className).toMatch(/\bh-11\b/)
  }
})
```

- [ ] **Step 2: Run — FAIL** (missing classes)

- [ ] **Step 3: Apply local classNames only**

```tsx
// dates + spots
className="h-11 font-mono tabular-nums"

// CurrencyInput
inputClassName="h-11 font-mono tabular-nums"
```

Do **not** edit `src/components/ui/input.tsx` or default `CurrencyInput` styles.

- [ ] **Step 4: PASS + commit**

```bash
npm run test -- --run src/views/trips/new/__tests__/CreateTripForm.test.tsx
git add src/views/trips/new/CreateTripForm.tsx src/views/trips/new/__tests__/CreateTripForm.test.tsx
git commit -m "feat: mono and h-11 on create-trip numeric fields only"
```

---

### Task 5: Page trail parity (live ↔ loading)

**Files:**
- Modify: `src/app/(app)/trips/new/page.tsx`
- Modify: `src/app/(app)/trips/new/loading.tsx` (trail only if still diverging after Task 6)
- Modify: `src/app/(app)/trips/new/__tests__/page.test.tsx`

- [ ] **Step 1: Failing page test**

```ts
it("back link uses min-h-11 touch target and points to /trips", async () => {
  const jsx = await NewTripPage()
  render(jsx as React.ReactElement)
  const backLink = screen.getByRole("link", { name: /voltar para viagens/i })
  expect(backLink).toHaveAttribute("href", "/trips")
  expect(backLink.className).toMatch(/\bmin-h-11\b/)
})
```

- [ ] **Step 2: Run page tests — FAIL** if live trail lacks `min-h-11`

```bash
npm run test -- --run src/app/\(app\)/trips/new/__tests__/page.test.tsx
```

- [ ] **Step 3: Update `page.tsx` trail**

- Import `ChevronLeft` from `lucide-react` (replace `ArrowLeft`) to match loading.
- Classes:

```tsx
className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
```

- Icon: `<ChevronLeft className="size-4" />`

- [ ] **Step 4: PASS + commit**

```bash
git add src/app/\(app\)/trips/new/page.tsx src/app/\(app\)/trips/new/__tests__/page.test.tsx
git commit -m "fix: unify create-trip back trail touch target and icon"
```

---

### Task 6: Loading skeleton parity

**Files:**
- Modify: `src/app/(app)/trips/new/loading.tsx`
- Modify: `src/app/(app)/trips/new/__tests__/loading.test.tsx`

**Target skeleton structure:**

```tsx
<div className="mx-auto max-w-2xl space-y-6">
  {/* same trail as live */}
  <Link href="/trips" className="inline-flex min-h-11 ... md:min-h-9">
    <ChevronLeft className="size-4" />
    Voltar para Viagens
  </Link>
  {/* PageHeader mirror */}
  <div className="space-y-2">
    <Skeleton className="h-7 w-36" />
    <Skeleton className="h-4 w-80" />
  </div>
  <div className="space-y-8" data-testid="form-skeleton">
    {/* required copy line */}
    <Skeleton className="h-4 w-72" />
    {/* Identidade */}
    <div className="space-y-5">
      <Skeleton className="h-4 w-20" /> {/* group label */}
      <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
      <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
    </div>
    {/* Datas — 2-col grid */}
    <div className="space-y-5">
      <Skeleton className="h-4 w-16" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
        <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
      </div>
    </div>
    {/* Comercial — 2-col grid */}
    <div className="space-y-5">
      <Skeleton className="h-4 w-24" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
        <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-full rounded-lg" /></div>
      </div>
    </div>
    {/* single CTA footer */}
    <div className="mt-8 flex justify-end">
      <Skeleton className="h-11 w-36 rounded-lg" />
    </div>
  </div>
</div>
```

- [ ] **Step 1: Rewrite loading tests to the new contract**

Replace the obsolete expectations:

| Old | New |
|-----|-----|
| 6× `h-10` controls | 6× `h-11` controls |
| 2× footer `h-11 flex-1` | 1× footer `h-11` **without** requiring `flex-1` (use `w-36` or end-aligned single skeleton) |
| flat 6 stacks only | still 6 controls; may assert `sm:grid-cols-2` appears twice |

Example replacements:

```ts
it("renders 6 field controls at h-11", () => {
  const { container } = render(<NewTripLoading />)
  const skeletons = getSkeletons(container)
  const controlSkeletons = skeletons.filter(
    (s) => /\bh-11\b/.test(s.className) && /\bw-full\b/.test(s.className)
  )
  expect(controlSkeletons).toHaveLength(6)
})

it("renders a single end-aligned footer CTA skeleton (no Cancel)", () => {
  const { container } = render(<NewTripLoading />)
  const skeletons = getSkeletons(container)
  const footerPair = skeletons.filter(
    (s) => /\bh-11\b/.test(s.className) && /\bflex-1\b/.test(s.className)
  )
  expect(footerPair).toHaveLength(0)
  // one non-full-width h-11 in the footer region
  const footerCtas = skeletons.filter(
    (s) => /\bh-11\b/.test(s.className) && /\bw-36\b/.test(s.className)
  )
  expect(footerCtas).toHaveLength(1)
})

it("mirrors two sm:grid-cols-2 groups (Datas + Comercial)", () => {
  const { container } = render(<NewTripLoading />)
  const grids = container.querySelectorAll(".sm\\:grid-cols-2")
  // In jsdom, class is literally "sm:grid-cols-2"
  const grids2 = container.querySelectorAll('[class*="sm:grid-cols-2"]')
  expect(grids2.length).toBeGreaterThanOrEqual(2)
})

it("back link uses min-h-11", () => {
  const { container } = render(<NewTripLoading />)
  const back = container.querySelector('a[href="/trips"]')
  expect(back?.className).toMatch(/\bmin-h-11\b/)
})
```

Keep: no shadow, no cardwall shell, PageHeader widths, `data-skeleton="block"`.

- [ ] **Step 2: Run loading tests — FAIL**

```bash
npm run test -- --run src/app/\(app\)/trips/new/__tests__/loading.test.tsx
```

- [ ] **Step 3: Implement `loading.tsx` to match**

- [ ] **Step 4: PASS + commit**

```bash
git add src/app/\(app\)/trips/new/loading.tsx src/app/\(app\)/trips/new/__tests__/loading.test.tsx
git commit -m "feat: align create-trip loading skeleton with form layout"
```

---

### Task 7: Verification + handoff notes

**Files:** none new (optional `feature-work/trips-new-design-alignment/work.md` journal entry)

- [ ] **Step 1: Full targeted suite**

```bash
npm run test -- --run src/views/trips/new src/app/\(app\)/trips/new src/domains/trips/__tests__/actions.test.ts
```

Expected: all green.

- [ ] **Step 2: Lint + typecheck + build gate (repo Definition of Done)**

```bash
npm run lint
npx tsc --noEmit
# optional if time: npm run build
```

- [ ] **Step 3: Manual checklist (dogfood when env available)**

| Check | Pass? |
|-------|-------|
| Open `/trips/new` — trail ≥44px, ChevronLeft, no Cancel | |
| Three section labels visible | |
| Required copy once; no red dots | |
| Submit empty / invalid → inline errors; first field focused | |
| Name collision → top alert only | |
| Dates/spots/price mono | |
| Success still redirects to `/trips/[id]` | |
| Loading skeleton matches layout (slow 3G or React loading) | |

- [ ] **Step 4: Journal (optional)**

Append to `feature-work/trips-new-design-alignment/work.md`:

```md
## Decisions
- Surface-scoped mono/h-11; system work in #63
- Banner suppressed when fieldErrors present
- ChevronLeft unified live/loading
```

- [ ] **Step 5: Final commit only if verification fixed stragglers; else stop**

If only docs/journal: `docs: journal trips-new design alignment cycle`

---

## Spec coverage checklist (self-review)

| Locked requirement | Task |
|--------------------|------|
| Wire `fieldErrors` + aria + focus | 1 |
| Banner only for non-field; `role="alert"` | 1 |
| Create-specific generic error string | 2 |
| Group labels Identidade/Datas/Comercial, spacing only | 3 |
| Required copy; zero dots | 3 |
| Remove Cancel; trail-only exit | 3 + 5 |
| Footer `mt-8`, single yellow CTA | 3 |
| Mono + h-11 surface-only | 4 |
| Trail min-h-11 + icon parity | 5 |
| Skeleton parity (grid, h-11, single CTA) | 6 |
| No schema / no primitive defaults / no client business validation | enforced by out-of-scope |
| Deferred #63 | already open |

**Placeholder scan:** none intentional.  
**Type consistency:** `ActionState.fieldErrors` matches `createTripGroupAction` return type in `actions.ts`.

---

## Execution handoff

Plan complete. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task + review between tasks (`superpowers:subagent-driven-development`)
2. **Inline Execution** — this session with `superpowers:executing-plans` and checkpoints

Which approach?
