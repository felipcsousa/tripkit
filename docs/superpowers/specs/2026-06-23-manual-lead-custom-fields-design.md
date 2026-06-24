# Manual Lead — Custom Fields Support

**Date:** 2026-06-23
**Branch:** `feat/auto-cycle-3` (based on `origin/main`)
**Status:** Approved (by delegated subagent panel: product + design + synthetic user)

---

## 1. Problem

The manual lead capture flow (`ManualLeadDrawer`) is structurally weaker than
the public form: it captures `custom: {}` and writes empty
`custom_field_values` to the DB, even when the trip has rich custom form
fields. The backend (action, schema, repository) already accepts and persists
`custom: Record<string, unknown>` — only the UI is incomplete. Result: leads
captured by agents over WhatsApp/phone/walk-in have missing data that
breaks reporting and the lead drawer display.

## 2. Goal

Make the manual lead drawer capture the same custom fields the public form
does, with client-side required-field validation, while preserving the
existing traveler-match dedup behavior and all locked design primitives.

## 3. Scope

### In scope

1. Extract the per-type form-field input renderer from
   `public-interest-form.tsx` into a shared, controlled component
   `src/components/trips/form-field-input.tsx`.
2. Refactor `public-interest-form.tsx` to consume the new component
   (FormData adapter wrapper).
3. Render custom fields inline in the existing `contact` phase of
   `ManualLeadDrawer`, below the fixed fields, with a `border-t` divider
   matching the public form pattern.
4. Pass `formFields: FormFieldRow[]` as a prop to `ManualLeadDrawer` from
   `SubmissionsTab` → page → server-loaded via the existing
   `selectFormFieldsByTrip` repository.
5. Client-side required-field validation using the existing
   `validateRequiredCustomFields` from `@/domains/leads`.
6. Make the drawer body scrollable while keeping the footer pinned, so
   long forms don't push the submit button below the fold on mobile.
7. Custom field values flow through the traveler-match confirm path
   (already works because `buildConfirmPayload` extends `buildPayload`).
8. Empty `formFields` produces zero UI change.
9. New tests covering: required validation, multi/single choice,
   traveler-match with custom values, a11y with fields, scroll behavior.

### Out of scope

- Pre-fill by source (WhatsApp/phone/in-person/email) — explicitly
  suggested by synthetic user as a "would be amazing" feature, but it's a
  separate cycle that needs a source-of-lead data model decision.
- Paste-from-WhatsApp-card clipboard parsing — even later cycle.
- Per-field escape options ("Não se aplica", "Recusou responder") — the
  form builder currently doesn't offer these; adding them is a builder
  change, not a drawer change.
- Refactor of `submissions-drawer.tsx` to consume the same component
  (its existing `formFields` rendering is already correct).
- Bulk manual lead creation.
- Changes to `custom_field_values` storage or schema.

## 4. Architecture

### 4.1 Component extraction

New file: `src/components/trips/form-field-input.tsx`

```ts
type FormFieldInputProps = {
  field: FormFieldRow
  value: unknown                 // string | string[] | null
  onChange: (next: unknown) => void
  disabled?: boolean
  invalid?: boolean              // drives aria-invalid + red border
  name?: string                  // FormData bridge for public form
  id?: string                    // defaults to `field_${field.id}`
  focusClass?: string
}
```

Controlled-by-default. Handles all 9 field types
(text / long_text / email / phone / number / date / single_choice /
multi_choice / default→text). Owns `required`, `aria-required`,
`aria-invalid`, focus rings, `formatPhoneBR` mask, and the
`<fieldset>/<legend>` for choice groups. Error text is rendered by the
caller (matches existing pattern at
`public-interest-form.tsx:266`).

The public form wraps it with a thin FormData adapter — the existing
`extractCustomValues` and `FieldInput` switch are deleted.

### 4.2 Drawer wiring

`ManualLeadDrawer` accepts a new optional prop:

```ts
interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripGroupId: string
  formFields?: FormFieldRow[]   // default: []
}
```

State shape extends with `custom: Record<string, unknown>` and
`fieldErrors: Record<string, string>`:

```ts
interface FormState {
  fullName: string
  email: string
  phone: string
  partySize: number
  notes: string
  custom: Record<string, unknown>
}
```

`buildPayload` and `buildConfirmPayload` include the `custom` field
unconditionally (empty object when no fields), satisfying the existing
`.strict()` schema.

### 4.3 Validation flow

On submit:

1. Run `validateRequiredCustomFields(state.custom, formFields)`.
2. If `!success`, populate `fieldErrors[fieldId] = "Este campo é
   obrigatório."` for each missing id, set top-level `error` to
   "Revise os campos marcados e envie novamente.", scroll to and focus
   the first errored field. Return without calling the action.
3. If `success`, call `createManualLeadAction` with the payload.

`canSubmit` becomes: name + email + phone filled AND all required
custom fields filled AND not pending. Same shape as today, more
conditions.

### 4.4 Mobile scroll

Current shell: `<SheetContent className="flex flex-col gap-4 p-6">`.

Change to: keep the header at the top, wrap the form region in
`flex-1 overflow-y-auto px-6 py-2`, keep the footer as a separate
flex-shrink-0 block with the existing `pb-[max(0.5rem,env(safe-area-inset-bottom))]`.

The public form already uses a similar structure.

### 4.5 Data flow

```
submissions/page.tsx (server)
  └─ selectFormFieldsByTrip(tripId)
  └─ <SubmissionsTab formFields={...} />
       └─ <ManualLeadDrawer formFields={...} />
            └─ <FormFieldInput field={...} value={...} onChange={...} />
```

No new server action, no new client fetch, no new caching layer. The
existing `selectFormFieldsByTrip` repository
(`src/domains/trips/repositories/form-fields.ts:7`) is reused.

## 5. Edge cases

1. **Trip with zero custom fields.** Drawer renders identically to
   today. `formFields.length === 0` → no divider, no extra section.
2. **Traveler match path.** The confirm step keeps the typed custom
   values in state — the existing pattern already preserves
   `state` across `setPhase("reviewing-dedup")`. No additional work
   beyond `buildPayload` including `custom`.
3. **Required custom field unfilled on first submit attempt.** Inline
   `role="alert"` per field + top-level banner. Button stays enabled
   (preserves muscle memory) but submission is blocked. Scroll + focus
   to first errored field.
4. **multi_choice with 0 selected when required.** Caught by
   `validateRequiredCustomFields` (returns empty array as missing).
5. **Long form on mobile bottom-sheet.** Body becomes
   `flex-1 overflow-y-auto`; footer stays pinned. Required scroll
   target uses `scrollIntoView({ block: "center" })`.
6. **Test isolation.** Existing tests render the drawer with no
   `formFields` prop → it defaults to `[]` → behavior unchanged.

## 6. Files touched

- `src/components/trips/form-field-input.tsx` (new) — extracted renderer.
- `src/components/trips/public-interest-form.tsx` — refactor
  `FieldInput` to wrap `FormFieldInput`; delete local `formatPhoneBR`
  (move to shared util if needed by both call sites; otherwise import).
- `src/components/leads/manual-lead-drawer.tsx` — accept `formFields`
  prop, render custom fields section, add validation, fix scroll
  structure, preserve state on dedup path.
- `src/views/trips/manage/submissions/SubmissionsTab.tsx` — pass
  `formFields` prop through to `ManualLeadDrawer`.
- `src/app/(app)/trips/[tripId]/submissions/page.tsx` — load
  `formFields` via `selectFormFieldsByTrip` and pass to `SubmissionsTab`.
- `src/components/trips/__tests__/form-field-input.test.tsx` (new) —
  unit tests for the extracted component.
- `src/components/leads/__tests__/manual-lead-drawer.test.tsx` — new
  cases for required validation, multi/single choice, traveler match
  with custom values.
- `src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx` —
  extend with a render that has populated fields.
- `src/components/trips/__tests__/public-interest-form.test.tsx` (if
  affected) — confirm the FormData adapter refactor preserves the
  current behavior.

## 7. Test plan

Existing tests (must remain green without modification):

- `manual-lead-drawer.test.tsx` renders drawer with only
  `{ open, onOpenChange, tripGroupId }` → no `formFields` prop → no
  new section → existing assertions hold.
- `manual-lead-drawer.a11y.test.tsx` → same.

New test cases:

1. `FormFieldInput` — each of the 9 types renders the correct input,
   accepts the correct value shape, and reports `aria-required` when
   `field.is_required`.
2. `ManualLeadDrawer` with `formFields=[oneRequiredField]`, all fixed
   fields filled, custom empty → `Criar lead` click → error alert
   visible, field-specific alert visible, action NOT called.
3. `ManualLeadDrawer` with `formFields=[oneRequiredField]`, all filled
   → action called with `custom: { fieldId: "value" }`.
4. `ManualLeadDrawer` with `multi_choice` field, two options selected
   → action receives `custom: { fieldId: ["a", "b"] }`.
5. `ManualLeadDrawer` with `single_choice` field → action receives
   `custom: { fieldId: "selected" }`.
6. `ManualLeadDrawer` with `formFields=[]` → no divider, no extra
   section, identical to current.
7. `ManualLeadDrawer` → traveler match path → custom values preserved
   in confirm payload.
8. a11y: `axe` clean with a populated `formFields` array.
9. a11y: error alerts have `role="alert"` and are queryable by
   `getAllByRole`.
10. Scroll structure: drawer body has `overflow-y-auto`, footer is
    outside the scroll region (assert via computed style or class
    presence).

## 8. Risk register

| Risk | Severity | Mitigation |
|------|----------|------------|
| Long bottom-sheet eats the save button on mobile | High | Body becomes scrollable, footer pinned. Test 10 asserts structure. |
| State lost on traveler-match dedup | High | Existing `setPhase` does not reset `state`; the custom values live in `state.custom` which is preserved. Test 7 asserts the confirm payload. |
| Existing tests break due to new prop | Medium | Prop is optional with default `[]`. No call site is required to pass it. |
| Form builder schema fields not in the public form's switch | Low | The switch in `public-interest-form.tsx:44-97` is the source of truth for supported types. New component uses the same. |
| Public form regression from refactor | Medium | Adapter wrapper keeps FormData flow identical. Existing public form tests must remain green. |
| Agency accent color in the drawer | Low | Drawer is not branded (it's internal). No `focusClass` prop needed unless an open PR demands it. |

## 9. Acceptance

- All new test cases pass.
- All existing tests remain green.
- `npm run lint` → 0 errors.
- `npm run typecheck` → 0 errors.
- `npm run test:coverage` → thresholds met (lines/statements/functions
  ≥ 75%, branches ≥ 70%).
- `npm run build` → succeeds.
- Manually verifiable: open a trip that has a custom field marked
  required, click "Adicionar lead", confirm the field appears, try
  submitting empty, confirm the inline error appears, fill it,
  confirm the lead is created and the field is visible in the lead
  detail drawer.
