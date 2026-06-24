# Manual Lead — Custom Fields Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Each task is dispatched to a fresh subagent with full context — do not implement manually.

**Goal:** Make `ManualLeadDrawer` capture the same custom form fields the public form does, with client-side required-field validation.

**Architecture:** Extract a shared `FormFieldInput` component from the public form's switch. Render the custom fields inline in the drawer's existing contact phase. Server-load form fields at the page level and pass them down. Validate required fields client-side using the existing `validateRequiredCustomFields`. Preserve the traveler-match dedup path including custom values.

**Tech Stack:** Next.js App Router, React 19, Zod 4, Supabase, Vitest + Testing Library + vitest-axe.

---

## Conventions

- **TDD order:** write the failing test first, watch it fail, implement, watch it pass, commit.
- **Commits:** conventional prefixes (`feat`, `test`, `refactor`, `fix`); one logical change per commit; rebase-friendly.
- **Coverage:** lines/statements/functions ≥ 75%, branches ≥ 70%.
- **Touch targets:** ≥ 44x44 on mobile (`min-h-11`).
- **A11y:** labels for every input, `RequiredIndicator` for required, `role="alert"` for errors, `aria-invalid` on invalid inputs.
- **No `any`.** No `console.log` left in production code.
- **No new design tokens.** No new layout primitives.

---

## Task 1: Extract `FormFieldInput` component

**Files:**
- Create: `src/components/trips/form-field-input.tsx`
- Create: `src/components/trips/__tests__/form-field-input.test.tsx`

**Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormFieldInput } from "../form-field-input"

afterEach(() => cleanup())

const baseField = { id: "f1", trip_group_id: "tg", type: "text", label: "Nome", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "" }

describe("FormFieldInput", () => {
  it("renders a text input by default", () => {
    render(<FormFieldInput field={baseField} value="" onChange={() => {}} />)
    expect(screen.getByLabelText(/nome/i)).toBeInstanceOf(HTMLInputElement)
  })

  it("renders long_text as a textarea", () => {
    render(<FormFieldInput field={{ ...baseField, type: "long_text" }} value="" onChange={() => {}} />)
    expect(screen.getByLabelText(/nome/i).tagName).toBe("TEXTAREA")
  })

  it("renders email input with type=email", () => {
    render(<FormFieldInput field={{ ...baseField, type: "email" }} value="" onChange={() => {}} />)
    expect(screen.getByLabelText(/nome/i)).toHaveAttribute("type", "email")
  })

  it("renders single_choice radios", () => {
    const field = { ...baseField, type: "single_choice", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }
    render(<FormFieldInput field={field} value={null} onChange={() => {}} />)
    expect(screen.getByRole("radio", { name: "A" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "B" })).toBeInTheDocument()
  })

  it("renders multi_choice checkboxes", () => {
    const field = { ...baseField, type: "multi_choice", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }
    render(<FormFieldInput field={field} value={[]} onChange={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "A" })).toBeInTheDocument()
  })

  it("calls onChange with the typed value for text", async () => {
    const onChange = vi.fn()
    render(<FormFieldInput field={baseField} value="" onChange={onChange} />)
    await userEvent.type(screen.getByLabelText(/nome/i), "x")
    expect(onChange).toHaveBeenLastCalledWith("x")
  })

  it("calls onChange with an array for multi_choice", async () => {
    const onChange = vi.fn()
    const field = { ...baseField, type: "multi_choice", options: [{ value: "a", label: "A" }] }
    render(<FormFieldInput field={field} value={[]} onChange={onChange} />)
    await userEvent.click(screen.getByRole("checkbox", { name: "A" }))
    expect(onChange).toHaveBeenLastCalledWith(["a"])
  })

  it("sets aria-required when field is required", () => {
    render(<FormFieldInput field={{ ...baseField, is_required: true }} value="" onChange={() => {}} />)
    expect(screen.getByLabelText(/nome/i)).toHaveAttribute("aria-required", "true")
  })

  it("sets aria-invalid when invalid", () => {
    render(<FormFieldInput field={baseField} value="" onChange={() => {}} invalid />)
    expect(screen.getByLabelText(/nome/i)).toHaveAttribute("aria-invalid", "true")
  })

  it("renders help_text when provided", () => {
    render(<FormFieldInput field={{ ...baseField, help_text: "Texto de ajuda" }} value="" onChange={() => {}} />)
    expect(screen.getByText("Texto de ajuda")).toBeInTheDocument()
  })
})
```

**Step 2: Run the test to confirm it fails**

```bash
npx vitest run src/components/trips/__tests__/form-field-input.test.tsx
```

Expected: file not found / cannot import `FormFieldInput`.

**Step 3: Implement the component**

Create `src/components/trips/form-field-input.tsx` with a switch over
`field.type` that mirrors the public form's `FieldInput` exactly, but
is **controlled** via `value` + `onChange` props.

Key requirements:
- The HTML element must have an accessible label derived from
  `field.label` and `field.is_required`. Use a `<label>` wrapping or
  `aria-labelledby`. Easiest: render a `<label>` element that
  contains/associates with the input via `htmlFor`.
- `id` defaults to `field_${field.id}`. Accept `id` prop override.
- For radio/checkbox groups, use a `<fieldset>` with a visually-hidden
  `<legend class="sr-only">` containing the label.
- For `phone`, apply `formatPhoneBR` on the typed value before calling
  `onChange`. Move `formatPhoneBR` from `public-interest-form.tsx` to
  the new file (or a small utility if needed by both call sites).
- Multi-choice state shape: `string[]`. Single-choice: `string | null`.
  Text-like: `string`.
- `disabled` applies to all child inputs and fieldset.
- `invalid` adds `aria-invalid="true"` and a `border-destructive`
  class.
- `name` is forwarded for FormData compatibility (used by the public
  form refactor).
- Touch targets: the `input` itself is a control, the checkboxes
  inside the fieldset should sit on `min-h-11` rows for mobile.
- `required` on `<input>` mirrors `field.is_required`; for groups
  use `aria-required` on the fieldset.

**Step 4: Run the test**

```bash
npx vitest run src/components/trips/__tests__/form-field-input.test.tsx
```

Expected: all 10 cases pass.

**Step 5: Commit**

```bash
git add src/components/trips/form-field-input.tsx src/components/trips/__tests__/form-field-input.test.tsx
git commit -m "feat(form): extract FormFieldInput component from public form"
```

---

## Task 2: Refactor `public-interest-form.tsx` to use `FormFieldInput`

**Files:**
- Modify: `src/components/trips/public-interest-form.tsx`

**Step 1: Run existing public form tests as a baseline**

```bash
npx vitest run src/components/trips/__tests__/public-interest-form.test.tsx src/components/trips/__tests__/public-interest-form.a11y.test.tsx
```

Expected: green.

**Step 2: Replace `FieldInput` with `FormFieldInput` wrapper**

In `public-interest-form.tsx`:

- Delete the local `FieldInput` function (lines 41–98).
- Delete `formatPhoneBR` if it was moved to `form-field-input.tsx` (if
  still used in the public form for the dedicated phone field, keep a
  local copy or import from a shared util — your call, but prefer
  import from the new file's adjacent location).
- Replace the usage inside the form with `<FormFieldInput
  field={field} name={`field_${field.id}`} disabled={pending}
  focusClass={inputFocusClass} />`. The new component is controlled,
  so the public form needs a tiny FormData adapter: render a hidden
  companion input OR keep a `defaultValue` bridge.

  Recommended approach: in the public form, render the new component
  with `defaultValue` (uncontrolled) and `name={`field_${field.id}`}`.
  The public form's `extractCustomValues` reads from FormData via
  `formData.get(name)` / `formData.getAll(name)`, so the new component
  must accept `name` and use it as the input's `name` attribute. Add a
  `defaultValue?: string | string[]` prop to the new component if you
  chose the uncontrolled path for the public form; the drawer uses
  the controlled path.

  Simpler alternative: the public form refactor is **out of scope for
  v1** — the design doc said "leave the public form untouched and only
  consume the new component from the drawer" is acceptable. If
  refactoring the public form is non-trivial, skip this task and the
  form-field-input keeps `name` as optional (unused) for now.

**Decision:** Skip this task. The public form is not in scope for this
cycle. Mark the file as **modified for `formatPhoneBR` only** if it's
now imported from a shared util. Otherwise leave it untouched.

**If skipped:** no commit for this task. Continue to Task 3.

**If done:** commit:

```bash
git add src/components/trips/public-interest-form.tsx
git commit -m "refactor(form): use shared FormFieldInput in public form"
```

---

## Task 3: Load `formFields` at the page and pass to SubmissionsTab

**Files:**
- Modify: `src/app/(app)/trips/[tripId]/submissions/page.tsx`
- Modify: `src/views/trips/manage/submissions/SubmissionsTab.tsx`

**Step 1: Write the failing test for SubmissionsTab prop pass-through**

`SubmissionsTab` already exists with tests? If not, add a minimal
smoke test asserting the new prop is forwarded to `ManualLeadDrawer`.

```tsx
// src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx
// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, cleanup } from "@testing-library/react"

vi.mock("@/components/leads/manual-lead-drawer", () => ({
  ManualLeadDrawer: (props: { formFields?: unknown[] }) => {
    ;(globalThis as { __lastFormFields?: unknown[] }).__lastFormFields = props.formFields
    return null
  },
}))
vi.mock("@/components/trips/submissions-drawer", () => ({ SubmissionsDrawer: () => null }))
vi.mock("@/components/trips/submission-row", () => ({ SubmissionRow: () => null }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { SubmissionsTab } from "../SubmissionsTab"

afterEach(() => cleanup())

describe("SubmissionsTab", () => {
  it("forwards formFields to ManualLeadDrawer", () => {
    const fields = [{ id: "f1", type: "text" }]
    render(
      <SubmissionsTab
        tripId="tg-1"
        initialSubmissions={[]}
        tripStatus="draft"
        canCreateManual={true}
        formFields={fields as never}
      />
    )
    expect((globalThis as { __lastFormFields?: unknown[] }).__lastFormFields).toBe(fields)
  })
})
```

**Step 2: Run the test to confirm it fails**

```bash
npx vitest run src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx
```

Expected: type error — `formFields` is not a prop on `SubmissionsTab`.

**Step 3: Add the prop to `SubmissionsTab`**

In `SubmissionsTab.tsx`:

```ts
import type { FormFieldRow } from "@/domains/trips"

interface Props {
  tripId: string
  initialSubmissions: SubmissionWithTraveler[]
  tripStatus: TripGroupStatus
  canCreateManual: boolean
  formFields: FormFieldRow[]   // <-- new
}

// In JSX:
<ManualLeadDrawer
  open={createOpen}
  onOpenChange={closeCreate}
  tripGroupId={tripId}
  formFields={formFields}
/>
```

**Step 4: Add the loader in the page**

In `submissions/page.tsx`:

```ts
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields"

// inside the component, after fetching trip/submissions:
const formFields = await selectFormFieldsByTrip(tripId)

return (
  <SubmissionsTab
    tripId={tripId}
    initialSubmissions={submissions}
    tripStatus={trip.status}
    canCreateManual={canCreateManual}
    formFields={formFields}
  />
)
```

**Step 5: Re-run the test**

```bash
npx vitest run src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx
```

Expected: green.

**Step 6: Commit**

```bash
git add src/app/\(app\)/trips/\[tripId\]/submissions/page.tsx src/views/trips/manage/submissions/SubmissionsTab.tsx src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx
git commit -m "feat(leads): load and pass form fields to ManualLeadDrawer"
```

---

## Task 4: Render custom fields in `ManualLeadDrawer` + add validation

**Files:**
- Modify: `src/components/leads/manual-lead-drawer.tsx`
- Modify: `src/components/leads/__tests__/manual-lead-drawer.test.tsx`

**Step 1: Write the failing tests for the new behavior**

Add to `manual-lead-drawer.test.tsx`:

```tsx
import type { FormFieldRow } from "@/domains/trips"

const sampleField: FormFieldRow = {
  id: "f1",
  trip_group_id: "tg-1",
  type: "text",
  label: "Restrição alimentar",
  placeholder: null,
  help_text: "Ex: vegetariano, sem glúten",
  is_required: true,
  sort_order: 0,
  options: null,
  deleted_at: null,
  created_at: "",
  updated_at: "",
}

const sampleMulti: FormFieldRow = {
  ...sampleField,
  id: "f2",
  type: "multi_choice",
  label: "Preferências",
  options: [{ value: "beach", label: "Praia" }, { value: "mountain", label: "Montanha" }],
}

describe("ManualLeadDrawer with custom fields", () => {
  it("renders the custom field label and input when formFields is passed", () => {
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[sampleField]}
      />
    )
    expect(screen.getByLabelText(/restrição alimentar/i)).toBeInTheDocument()
    expect(screen.getByText(/sem glúten/i)).toBeInTheDocument()
  })

  it("does not render the custom section when formFields is empty", () => {
    const { container } = render(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" formFields={[]} />
    )
    expect(container.querySelector('[data-testid="custom-fields-section"]')).toBeNull()
  })

  it("blocks submit and surfaces alert when required field is empty", async () => {
    const onChange = vi.fn()
    createManualLeadActionMock.mockResolvedValue({ ok: true })
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={onChange}
        tripGroupId="tg-1"
        formFields={[sampleField]}
      />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    // Click does nothing because the required custom field is empty.
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    expect(createManualLeadActionMock).not.toHaveBeenCalled()
    expect(await screen.findByRole("alert")).toBeInTheDocument()
  })

  it("sends custom field value in the action payload when filled", async () => {
    createManualLeadActionMock.mockResolvedValue({ ok: true })
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[sampleField]}
      />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.type(screen.getByLabelText(/restrição alimentar/i), "Vegetariano")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalled())
    const call = createManualLeadActionMock.mock.calls[0][0]
    expect(call.custom).toEqual({ f1: "Vegetariano" })
  })

  it("sends multi_choice values as string array", async () => {
    createManualLeadActionMock.mockResolvedValue({ ok: true })
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[sampleMulti]}
      />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("checkbox", { name: /praia/i }))
    await userEvent.click(screen.getByRole("checkbox", { name: /montanha/i }))
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalled())
    expect(createManualLeadActionMock.mock.calls[0][0].custom).toEqual({
      f2: ["beach", "mountain"],
    })
  })

  it("preserves custom values through traveler-match dedup path", async () => {
    createManualLeadActionMock
      .mockResolvedValueOnce({
        needs_confirmation: true,
        candidate: { id: "trav-1", full_name: "Maria", email: "m@x.com", phone: "11988881234", submission_count: 1, matched_by: "email" },
        all_matches: 1,
      })
      .mockResolvedValueOnce({ ok: true })
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[sampleField]}
      />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.type(screen.getByLabelText(/restrição alimentar/i), "Veg")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    await screen.findByText(/encontramos um traveler/i)
    await userEvent.click(screen.getByRole("button", { name: /reutilizar/i }))
    await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalledTimes(2))
    const confirmCall = createManualLeadActionMock.mock.calls[1][0]
    expect(confirmCall.custom).toEqual({ f1: "Veg" })
  })
})
```

**Step 2: Run to confirm they fail**

```bash
npx vitest run src/components/leads/__tests__/manual-lead-drawer.test.tsx
```

Expected: new tests fail (custom section not rendered / payload missing `custom`).

**Step 3: Implement the drawer changes**

In `manual-lead-drawer.tsx`:

1. Add prop `formFields?: FormFieldRow[]` (default `[]`).
2. Extend `FormState` with `custom: Record<string, unknown>` and add
   `fieldErrors: Record<string, string>` to component state.
3. `buildPayload` and `buildConfirmPayload` include `custom: state.custom`.
4. Update `canSubmit` to also check that all required custom fields
   have a non-empty value.
5. In the render path, after the fixed fields and before the
   footer, add:

   ```tsx
   {formFields.length > 0 && (
     <div data-testid="custom-fields-section" className="space-y-4 border-t border-border pt-4">
       <h3 className="text-sm font-semibold text-foreground">Restante do formulário</h3>
       {formFields.map((field) => (
         <FormFieldSection
           key={field.id}
           field={field}
           value={state.custom[field.id]}
           onChange={(v) => setState((s) => ({ ...s, custom: { ...s.custom, [field.id]: v } }))}
           error={fieldErrors[field.id]}
         />
       ))}
     </div>
   )}
   ```

   where `FormFieldSection` wraps `FormFieldInput` with its label,
   `help_text`, and the `role="alert"` error line.

6. Add a `submitWithValidation` function:

   ```ts
   function submitWithValidation() {
     setError(null)
     setFieldErrors({})
     const result = validateRequiredCustomFields(state.custom, formFields)
     if (!result.success) {
       const next: Record<string, string> = {}
       for (const id of result.missingFieldIds) {
         next[id] = "Este campo é obrigatório."
       }
       setFieldErrors(next)
       setError("Revise os campos marcados e envie novamente.")
       const firstId = result.missingFieldIds[0]
       if (firstId && typeof window !== "undefined") {
         const el = document.getElementById(`field_${firstId}`)
         el?.scrollIntoView({ behavior: "smooth", block: "center" })
         el?.focus()
       }
       return
     }
     submit(buildPayload(tripGroupId, state))
   }
   ```

   and call it from the "Criar lead" button's `onClick`.

7. Fix the scroll structure. The `SheetContent` should remain
   `flex flex-col gap-4 p-6`, but the form region (everything above
   the footer) should be wrapped in a `flex-1 overflow-y-auto`
   container. The footer should be a sibling with `flex-shrink-0`.

   Simpler: wrap the existing `<>` body content's `ContactForm` +
   custom-fields block in a `<div className="flex-1 overflow-y-auto">`,
   keep the footer outside that wrapper.

8. Import `FormFieldInput` from `@/components/trips/form-field-input`
   and `validateRequiredCustomFields` from `@/domains/leads`.

**Step 4: Run all drawer tests**

```bash
npx vitest run src/components/leads/__tests__/manual-lead-drawer.test.tsx
```

Expected: existing 6 + new 6 = 12 tests pass.

**Step 5: Commit**

```bash
git add src/components/leads/manual-lead-drawer.tsx src/components/leads/__tests__/manual-lead-drawer.test.tsx
git commit -m "feat(leads): render and validate custom fields in ManualLeadDrawer"
```

---

## Task 5: Extend a11y tests for the new custom-fields path

**Files:**
- Modify: `src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx`

**Step 1: Add a render with populated fields**

```tsx
it("has no axe violations when custom fields are populated", async () => {
  const { container } = render(
    <ManualLeadDrawer
      open={true}
      onOpenChange={vi.fn()}
      tripGroupId="tg-1"
      formFields={[
        { id: "f1", trip_group_id: "tg-1", type: "text", label: "Restrição alimentar", placeholder: null, help_text: null, is_required: true, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "" },
        { id: "f2", trip_group_id: "tg-1", type: "single_choice", label: "Contato preferido", placeholder: null, help_text: null, is_required: false, sort_order: 1, options: [{ value: "whatsapp", label: "WhatsApp" }, { value: "phone", label: "Telefone" }], deleted_at: null, created_at: "", updated_at: "" },
      ]}
    />
  )
  const results = await axe(container)
  expect(results).toHaveNoViolations()
})

it("error alerts have role=alert and are queryable when required custom field is empty", async () => {
  createManualLeadActionMock.mockResolvedValue({ error: "x" })
  render(
    <ManualLeadDrawer
      open={true}
      onOpenChange={vi.fn()}
      tripGroupId="tg-1"
      formFields={[
        { id: "f1", trip_group_id: "tg-1", type: "text", label: "Restrição", placeholder: null, help_text: null, is_required: true, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "" },
      ]}
    />
  )
  await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
  await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
  await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
  await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
  const alerts = await screen.findAllByRole("alert")
  expect(alerts.length).toBeGreaterThanOrEqual(1)
})
```

**Step 2: Run**

```bash
npx vitest run src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx
```

Expected: green.

**Step 3: Commit**

```bash
git add src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx
git commit -m "test(leads): cover a11y for ManualLeadDrawer with custom fields"
```

---

## Task 6: Final verification

**Step 1: Lint**

```bash
npm run lint
```

Expected: 0 errors.

**Step 2: Typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

**Step 3: Test with coverage**

```bash
npm run test:coverage
```

Expected: thresholds met (lines/statements/functions ≥ 75%, branches
≥ 70%). If not, add tests to cover the gap.

**Step 4: Build**

```bash
npm run build
```

Expected: succeeds.

**Step 5: Commit any final fixups (if needed)**

If lint or typecheck required changes, commit them as `chore:` or
`fix:` per the type of change.

**Step 6: Final summary**

Print the diff stat, the new test count, and instructions to manually
test the feature on a trip that has a required custom field.

---

## Anti-patterns to avoid

- Don't introduce a new `FormFieldInput` prop for agency accent color
  unless the drawer is branded (it isn't).
- Don't add a "use my last 5 leads" pre-fill in this cycle — it's a
  separate decision.
- Don't reset the drawer `state` when `phase` changes to
  `reviewing-dedup` — custom values would be lost.
- Don't make every custom field required by default — required-ness
  is the form builder's job, not the drawer's.
- Don't render an error banner with `error.message` from the action
  — only static localized strings.
- Don't skip the `border-t` divider between fixed and custom fields —
  it's the visual signal that the second section is "form-defined".
