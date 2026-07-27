# Thermonuclear Code Review — trips-new-design-alignment

**Branch:** `felipcsousa/redesign-tripkit-new`  
**Range:** `b14d406..HEAD` (`d9362e0` through `9d6a713`)  
**Reviewer:** thermonuclear code quality review (correctness, a11y, design.md fidelity, spec fidelity, tests, security, blast radius)  
**Verification run:** `npm run test -- --run 'src/views/trips/new' 'src/app/(app)/trips/new' 'src/domains/trips/__tests__/actions.test.ts'` → 5 files / 40 tests passed.

---

## 1. Executive Summary

**Verdict: BLOCK.**

The branch is visually and structurally close to the locked A+B contract: the form is flat, chunked into the requested sections, Cancel is gone, the trail and loading skeleton are aligned, the generic create error is sanitized, and shared `Input` / `CurrencyInput` defaults were not touched. But the central promise of this cycle — “server fieldErrors → UI” — is broken for the commercial price field because the server returns the schema key `pricePerPersonCents` while the form only listens for `pricePerPerson`.

That is not a cosmetic miss. It means an empty / zero price still produces no inline error, no `aria-invalid`, no `aria-describedby`, and no first-invalid focus for one of the six required fields. The test suite passes because it mocks fieldErrors with UI-shaped names instead of exercising the actual action-to-form contract.

Decision: do not merge until **C1** is fixed with a regression test. After that, this should become **SHIP-WITH-FIXES** if the focus timing hardening and dead-test cleanup are also addressed or explicitly accepted as follow-up risk.

---

## 2. Critical Findings (must fix)

### C1 — Price validation fieldErrors are returned under `pricePerPersonCents`, so the UI never renders them

- **Where:**
  - `src/domains/trips/actions.ts:51-59` maps Zod issue paths directly with `issue.path.join(".")`.
  - `src/views/trips/new/CreateTripForm.tsx:185-188` only reads `fe.pricePerPerson` for the currency control.
  - Existing test evidence of the mismatch: `src/domains/trips/__tests__/actions.test.ts:117-136` builds a `ZodError` with path `pricePerPersonCents` but only asserts `error` and `values`, not `fieldErrors`.
- **Failure mode:** `createTripGroupDraft` validates the service input shape (`pricePerPersonCents`), not the HTML form field shape (`pricePerPerson`). For an empty/zero price, `zodIssuesToFieldErrors()` returns `{ pricePerPersonCents: "Number must be greater than 0" }`. The form’s `CurrencyInput` checks `fe.pricePerPerson`, so it remains visually valid and the `<FieldError id="pricePerPerson-error" />` receives `undefined`.
- **User impact:** one required field has exactly the pre-cycle broken recovery: banner suppressed because `hasFieldErrors === true`, no inline error on the field, no `aria-invalid`, no described-by relationship, and focus order cannot land on the price input because `FIELD_ORDER` does not include `pricePerPersonCents`.
- **Spec violated:** locked validation requirement: “server fieldErrors → UI; NO client business rules,” “Banner only when error && no fieldErrors,” and “Focus first invalid field after fieldErrors.” This is the highest-leverage piece of the cycle.
- **Fix:** translate domain/service validation keys to form keys at the action boundary. Minimum safe patch:
  ```ts
  const FIELD_ERROR_KEY_MAP: Record<string, string> = {
    pricePerPersonCents: "pricePerPerson",
  }

  function zodIssuesToFieldErrors(err: ZodError): Record<string, string> {
    const fieldErrors: Record<string, string> = {}
    for (const issue of err.issues) {
      const rawKey = issue.path.join(".") || "_"
      const key = FIELD_ERROR_KEY_MAP[rawKey] ?? rawKey
      if (fieldErrors[key] === undefined) fieldErrors[key] = issue.message
    }
    return fieldErrors
  }
  ```
  Longer-term cleaner option: validate a create-form schema in `createTripGroupAction`, then adapt to `createTripGroupDraft` input. That would make the action’s public error contract naturally match the form field names instead of leaking the service DTO.
- **Tests required:**
  1. Update `src/domains/trips/__tests__/actions.test.ts:117-136` to assert `result?.fieldErrors?.pricePerPerson` and assert `pricePerPersonCents` is absent.
  2. Add a form-level test where the action returns `{ fieldErrors: { pricePerPerson: "..." } }` and assert the currency input gets `aria-invalid="true"`, `aria-describedby="pricePerPerson-error"`, and the inline message renders.
  3. Best regression: an integration-ish test that feeds the real action result shape into the form, or at least a shared fixture that mirrors action output so the action/UI key contract cannot diverge again.

---

## 3. Important Findings (should fix before merge)

### I1 — First-invalid focus is scheduled before React has committed the error state

- **Where:** `src/views/trips/new/CreateTripForm.tsx:57-67`; test at `src/views/trips/new/__tests__/CreateTripForm.test.tsx:231-246`.
- **What:** the code calls `setState(result)` and then queues `document.getElementById(first)?.focus()` in a microtask. In React concurrent rendering, especially inside `startTransition`, a microtask is not a commit boundary. The input exists before the update, so the focus test can pass while the DOM still lacks the new `aria-invalid`, `aria-describedby`, and error message at the moment focus moves.
- **Why this matters:** the locked requirement is not just “activeElement eventually equals name”; it is a11y recovery. Focusing before the described-by target is mounted can prevent assistive tech from announcing the field’s error context.
- **Fix:** make `pendingFocusField` explicit state and focus in a `useEffect` that runs after `state` commits:
  ```tsx
  const [focusField, setFocusField] = useState<(typeof FIELD_ORDER)[number] | null>(null)

  // after result:
  setState(result)
  setFocusField(first ?? null)

  useEffect(() => {
    if (!focusField) return
    document.getElementById(focusField)?.focus()
    setFocusField(null)
  }, [focusField, state])
  ```
  If you want the exact post-paint moment, use `requestAnimationFrame` inside the effect. Do not rely on a microtask as a render lifecycle.
- **Tests:** strengthen the focus test so it waits for both the inline error and focus, then asserts the focused element has the correct `aria-describedby` and the described element exists.

### I2 — The tests are too UI-mocked and missed the action/UI field-key contract

- **Where:**
  - `src/views/trips/new/__tests__/CreateTripForm.test.tsx:179-201` hand-builds `{ fieldErrors: { name, returnDate } }`.
  - `src/domains/trips/__tests__/actions.test.ts:117-136` does not assert the returned `fieldErrors` for the exact price error scenario.
- **What:** the suite verifies that the form can render an already-perfect UI-shaped `fieldErrors` object. It does not verify that `createTripGroupAction` actually produces keys the form understands. This is classic mock theater: all local component assertions are green while the real boundary is broken.
- **Fix:** add boundary tests at the lowest useful level:
  - Action test: service key `pricePerPersonCents` maps to form key `pricePerPerson`.
  - Form test: all six field keys, including `pricePerPerson`, wire `aria-invalid`, `aria-describedby`, and inline `<FieldError />`.
  - Optional contract helper: export or colocate a typed `CreateTripFieldName` / key map so `FIELD_ORDER`, action key mapping, and UI wiring cannot drift silently.
- **Code-judo move:** do not create a generic form-error framework. A six-field local `FIELD_ERROR_KEY_MAP` plus a narrow test is enough. The point is to delete mismatch, not add abstraction.

### I3 — Dead `next/link` mocks remain after Cancel was removed

- **Where:**
  - `src/views/trips/new/__tests__/CreateTripForm.test.tsx:19-23`
  - `src/views/trips/new/__tests__/CreateTripForm.fixes.test.tsx:19-23`
- **What:** `CreateTripForm` no longer imports or renders `next/link`, but both test files still mock it. This is harmless at runtime, but it is exactly the kind of stale scaffolding that makes tests lie about what the component owns.
- **Fix:** delete the mocks from both form test files. Keep `next/link` mocks only in page/loading tests that actually render links.

---

## 4. Minor / Nits

- **Field-error helper duplication is acceptable here, but keep it intentionally local.** `CreateTripForm.tsx:29-36` mirrors `TripSettingsForm` as the plan requested. Do not promote this into a shared abstraction unless a third form needs the exact same helper; otherwise it becomes a shallow wrapper.
- **Loading test comments are over-explanatory.** `src/app/(app)/trips/new/__tests__/loading.test.tsx:35-37`, `50-51`, and `66-67` repeat implementation details. Not blocking, but this suite would be cleaner if comments described the contract rather than jsdom trivia.
- **Page trail test duplicates href coverage.** `src/app/(app)/trips/new/__tests__/page.test.tsx:34-45` and `42-49` both assert `/trips`. Collapse if you touch the file again.

---

## 5. Spec fidelity matrix (requirement → pass/fail)

| Locked requirement | Status | Evidence / Note |
|---|---|---|
| A+B only: harden + layout; no schema changes | **Pass** | Diff is scoped to form/page/loading/action copy/tests; no schema files changed. |
| Sections: group labels + spacing; no hairlines | **Pass** | `CreateTripForm.tsx:86-191` uses three flat `section` blocks with `space-y-5`; no borders/hairlines. |
| Required: one copy line; zero RequiredIndicator dots | **Pass** | Copy at `CreateTripForm.tsx:82-84`; `RequiredIndicator` import removed. |
| Exits: trail only; no Cancel button | **Pass** | Cancel link removed from `CreateTripForm`; page trail remains at `page.tsx:10-16`. |
| Tokens: surface-scoped mono/h-11 only | **Pass** | Numeric/date classes applied locally at `CreateTripForm.tsx:132`, `146`, `169`, `184`; no `Input` / `CurrencyInput` default changes. |
| Validation: server fieldErrors → UI; no client business rules | **Fail** | Price errors come back as `pricePerPersonCents` and are not consumed by the UI. See **C1**. No client business rules were added. |
| Banner only when `error && no fieldErrors` | **Pass with C1 side-effect risk** | Form condition at `CreateTripForm.tsx:73`. Correct policy, but C1 means the banner is suppressed for price errors even though no inline price error renders. |
| Focus first invalid field after fieldErrors | **Partial / fragile** | Field order exists at `CreateTripForm.tsx:20-27`; focus is microtask-scheduled at `63-65`. It misses price-key mismatch and is not tied to React commit. See **C1** and **I1**. |
| Create-specific generic error copy | **Pass** | `actions.ts:90-91`; update action string unchanged at `125-126`. |
| Trail touch target + icon parity | **Pass** | `page.tsx:10-16` and `loading.tsx:8-14` both use `ChevronLeft`, `min-h-11`, `md:min-h-9`, `gap-1.5`. |
| Skeleton parity: sections, 2+2 grids, h-11, single CTA | **Pass** | `loading.tsx:19-64`; tests assert h-11 controls, two grids, one footer CTA. |
| Deferred #63: do not change global `Input` / `CurrencyInput` defaults | **Pass** | No diff in `src/components/ui/input.tsx` or `src/components/ui/currency-input.tsx`; deferred primitive work remains out of scope. |

---

## 6. Strengths

1. **The visual implementation mostly does the right boring thing.** The form stayed flat, did not regress into cardwall, and used simple section labels instead of decorative chrome.
2. **Blast radius was controlled.** Shared primitives were not changed; mono/h-11 was applied only on the create-trip surface, exactly as required.
3. **Security posture stayed intact.** The create catch-all returns a static localized string (`actions.ts:91`) and logs raw errors server-side only; no `error.message` leak was introduced.
4. **Skeleton parity materially improved.** Loading now mirrors required copy, section grouping, two responsive grids, and the single end-aligned CTA.
5. **The implementation did not invent a big abstraction.** Apart from the field-key bug, the component remains direct and readable at ~200 lines; no file-size or spaghetti explosion.

---

## 7. Recommended merge path

1. **Fix C1 before anything else.** Map `pricePerPersonCents` → `pricePerPerson` at the action boundary and add the missing action assertion. This is required for the cycle’s core validation promise.
2. **Strengthen the UI regression around price.** Assert the currency input receives inline error text, `aria-invalid`, and `aria-describedby` for `pricePerPerson`.
3. **Harden focus timing.** Replace the microtask focus with a post-commit effect or otherwise prove that assistive tech sees the committed `aria-describedby` target before focus moves.
4. **Delete dead `next/link` mocks** from form tests while touching the suite.
5. **Re-run the targeted suite** (`npm run test -- --run 'src/views/trips/new' 'src/app/(app)/trips/new' 'src/domains/trips/__tests__/actions.test.ts'`) plus lint/typecheck before merge.

After C1 is fixed, I would expect this branch to be mergeable with a short final verification pass. In its current state, it is a **BLOCK** because one required field still has broken server-error recovery.
