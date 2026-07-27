# Thermo-nuclear code quality review — agency settings consistency

**Branch:** `felipcsousa/improve-agency-config`
**Range:** `63b99e2..HEAD` (15 commits, 31 files, +2500/-343)
**Spec:** `docs/superpowers/specs/2026-07-10-agency-settings-consistency-design.md`
**Reviewer:** GLM 5.2 (code-review agent)
**Verdict:** **REQUEST CHANGES** — two structural regressions block approval; the rest is actionable cleanup.

The pure-domain work is genuinely good (`message-defaults.ts`, `normalize-branding.ts`, the `contrast.ts` DRY refactor, the B1 publish order, the draft-state model, solid test coverage). The problems below are about **complexity that survived when the spec/plan explicitly offered a path to delete it**, and **one contract regression that contradicts the spec's headline guarantee**.

Findings are ordered by the skill's priority: structural/code-judo → decomposition → boundaries/types → nits.

---

## 🔴 P1 — Structural regressions & missed code-judo

### S1. Three legacy branding actions are now dead production code — delete them instead of keeping a 4-action surface

**Files:** `src/domains/agencies/actions.ts`, `src/domains/agencies/__tests__/actions.test.ts`

`publishAgencyBrandingAction` now subsumes the entire pipeline of `uploadAgencyLogoAction` (step 2 of publish), `removeAgencyLogoAction` (step 6 best-effort delete), and `updateAgencyBrandingAction` (step 5). After this PR:

```
$ rg "import .*(updateAgencyBrandingAction|uploadAgencyLogoAction|removeAgencyLogoAction)" --type tsx
# (no files found)
```

**Zero production callers.** The only live references are:
- the action definitions themselves,
- their dedicated `describe` blocks in `actions.test.ts`,
- mock stubs in `agency-branding-form.a11y.test.tsx` / `logo-uploader.test.tsx` (mocks for imports that no longer exist in the component — the form mocks `uploadAgencyLogoAction`/`removeAgencyLogoAction` even though `agency-branding-form.tsx` never imports them).

The spec explicitly offered the collapse (`docs/superpowers/specs/2026-07-10-...-design.md:263`: *"colapsar só na action de publish (plan escolhe o menor churn)"*) and the plan echoed it (`plan.md:284`: *"prefer one path: form uses only `publishAgencyBrandingAction`"*). The author kept all three + added a fourth. `actions.ts` now ships **two parallel update paths** (`updateAgencyBrandingAction` and `publishAgencyBrandingAction`) that both validate + `applyAccentContrast` + `updateAgencyPublicBranding`, plus two storage wrappers that publish calls internally. That is the textbook "refactor that moves complexity around without deleting it."

**Code-judo move:** delete `updateAgencyBrandingAction`, `uploadAgencyLogoAction`, `removeAgencyLogoAction`, and their `describe` blocks. `actions.ts` shrinks from 179 lines to ~70 (just `publishAgencyBrandingAction`). Drop the dead mocks from the component tests. If you want to keep `removeAgencyLogoAction`'s defense-in-depth path-prefix check, fold it into the publish pipeline's best-effort delete (step 6) — but the publish action already derives `agencyId` via `requireAgencyAdminRole`, so the cross-agency check is already structurally enforced.

This is the highest-value cleanup in the PR. Don't ship four actions when one does the job.

### S2. Three divergent message-fallback idioms — the public form silently renders empty strings, contradicting spec D1

**Files:** `src/components/settings/mock-public-form.tsx`, `src/components/trips/public-interest-form.tsx`, `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`

Spec D1 (`design.md:36`, `:140-155`) locks *"Default canônico de mensagens (especialmente sucesso) em editor, prévia e form real"* and the success criterion #5 (`:247`: *"Mensagem de sucesso vazia: prévia e submit real com a **mesma** frase canônica"*) is the headline consistency guarantee of the cycle.

The implementation ships **three different fallback shapes**:

| Consumer | Fallback idiom | Empty/whitespace behavior |
|---|---|---|
| `MockPublicForm` (preview) | `resolveMessage`: `if (custom && custom.trim().length > 0) return custom; return default…` | ✅ falls back to default |
| `PublicInterestForm` (real success) | `messages?.success ?? defaultSuccessMessage(...)` | ❌ `""` passes through → empty heading |
| Public page (closed/deadline) | `messages?.closed ?? defaultClosedMessage()` | ❌ `""` passes through → empty paragraph |

`normalizePublicBranding` on the write path means *new* writes can't produce empty strings. But any row saved before this cycle (or any future code path that bypasses the action) ships an empty `copy.closed`/`copy.success` through to the live form while the preview helpfully substitutes the canonical phrase. The preview lies exactly when it most matters — on stale data.

**Code-judo move:** promote `resolveMessage` from `mock-public-form.tsx` into the domain as the single canonical resolver:

```ts
// src/domains/agencies/services/message-defaults.ts
export function resolveMessage(
  copy: Messages | null | undefined,
  key: keyof Messages,
  agencyName: string
): string {
  const custom = copy?.[key]
  if (custom && custom.trim().length > 0) return custom
  if (key === "success") return defaultSuccessMessage(agencyName)
  if (key === "closed") return defaultClosedMessage()
  return defaultDeadlinePassedMessage()
}
```

Then `mock-public-form.tsx`, `public-interest-form.tsx`, and the public page all call `resolveMessage(copy, "success" | "closed" | "deadline_passed", agencyName)`. Three idioms collapse to one; the contract is enforced by the type system (`keyof Messages`); the empty-string edge case disappears everywhere at once. This is the move the plan was setting up with Task 11 (`fix(settings): preview success empty state matches public form`) — but the task only fixed the preview, leaving the public form with the raw `??` it was supposed to converge with.

### S3. Dual logo-derivation logic — form and action both compute "what's the final logo"

**Files:** `src/components/settings/agency-branding-form.tsx:177-193`, `src/domains/agencies/actions.ts:136-144`

The form builds the payload logo from `currentDraft.kind`:

```ts
logo:
  currentDraft.kind === "uploaded-pending-db"
    ? currentDraft.logo
    : currentDraft.kind === "removed"
      ? null
      : (branding.logo ?? null),
```

…and *also* sends `removeLogo: currentDraft.kind === "removed"`. The action then re-derives the same logo from `removeLogo + uploadedLogo + input.branding.logo`:

```ts
const logo = input.removeLogo
  ? null
  : uploadedLogo
    ? uploadedLogo
    : (input.branding.logo ?? null)
```

Two sources of truth for the same fact. If the form ever sends `removeLogo: true` but forgets to null `branding.logo`, the action silently fixes it; if it sends a non-null logo with `removeLogo: true`, the action silently nukes it. Either bug is invisible. This is a contract that *works by coincidence* — both halves have to agree, and there's no assertion that they do.

**Code-judo move:** pick one owner of the derivation. Cleanest is: the form sends `branding` (with `logo` untouched, the published-or-pending value) + `removeLogo` + the file; the action derives the final logo and is the single source of truth. Then the form's payload branch collapses to:

```ts
const brandingPayload: PublicBranding = { ...branding }
// logo stays as-is; action decides based on removeLogo / file / pending-db
```

…and the `uploaded-pending-db` retry case is handled by the action reading `input.branding.logo` (which is already the uploaded URL from the previous failed attempt). One derivation, in the layer that owns the B1 order.

---

## 🟠 P2 — File-size & decomposition

### D1. `logo-draft.ts` was planned and then quietly dropped — `LogoDraft` + helpers live inline in a 410-line form

**Files:** `src/components/settings/agency-branding-form.tsx:43-80`, `feature-work/agency-settings-consistency/plan.md:29`

The plan's file map (`plan.md:29`) explicitly listed `src/components/settings/logo-draft.ts` as **Create** with responsibility *"`LogoDraft` type + helpers (`previewLogo`, `isLogoDraftDirty`)"*. Task 4 (`plan.md:345`) reiterated *"Create: `src/components/settings/logo-draft.ts` (optional pure helpers)"*.

It was never created. Instead the `LogoDraft` discriminated union, `resolvePreviewLogo`, and `revokeFileDraft` are inlined at the top of `agency-branding-form.tsx` — a 410-line file that also owns layout, four sections, save/discard/publish orchestration, dirty tracking, detected-color UI, and the preview tab strip. The draft model is the single most subtle piece of logic in the cycle (four states, two of them transitional: `file` ↔ `uploaded-pending-db`) and it has **no unit tests** — the form-level test only exercises the happy path.

Extract `logo-draft.ts` with the union + `resolvePreviewLogo` + `revokeFileDraft` + (if you take S3) the payload builder. That file is pure, trivially unit-testable in isolation, and shrinks the form component toward a view-only concern. This is exactly the decomposition the plan was setting up.

No file crosses the 1k line in this PR — but the form is the obvious candidate to start down that road if more branding state accretes.

---

## 🟡 P3 — Boundary, abstraction & type-contract problems

### B1. `as \`#${string}\`` casts at every call site because the Zod schema infers `string`, not the hex brand

**Files:** `src/components/settings/agency-branding-form.tsx:113, 281-282`; contrast helpers throughout

`hexColorSchema = z.string().max(7).regex(/^#[0-9A-Fa-f]{6}$/)` infers `bg: string` / `fg: string` on `Accent`. But `contrastRatio` / `isLowContrastPair` / `relativeLuminance` / `computeAccentForeground` all want `\`#${string}\``. So every call site casts:

```ts
setBranding((b) => ({ ...b, accent: bg ? { bg, fg: computeAccentForeground(bg as `#${string}`) } : null }))
…
isLowContrastPair(
  branding.accent.fg as `#${string}`,
  branding.accent.bg as `#${string}`
)
```

The casts aren't lying (the schema does enforce the format) — but they're a smell that the **type boundary is mis-shaped**. Either:

- narrow the schema output with a branded type (`z.string().regex(...).brand<"Hex">()` → `string & { readonly __brand: "Hex" }`, assignable to `\`#${string}\``), or
- loosen the helpers to accept `string` and document the hex invariant in the docblock.

Don't keep a contract where the canonical producer (`hexColorSchema`) and the canonical consumer (`contrastRatio`) disagree on the type and every caller bridges the gap with `as`. The casts will rot — the moment someone passes an unvalidated string, TS won't catch it.

### B2. `useUnsavedChangesGuard` lives in shared `src/hooks/` and attaches a global capture-phase listener, but is a single-consumer primitive

**Files:** `src/hooks/use-unsaved-changes-guard.ts`, `src/components/settings/agency-branding-form.tsx:106`

The hook is correct for the form's use. But:

1. It is named generically and lives in the shared hooks barrel, which advertises it as the canonical way to guard any dirty form. If a second dirty form mounts (e.g. trip settings + agency settings on the same page, or two settings tabs), both attach independent `document`-level capture listeners and the user gets **two native confirms** for one click. The single-consumer assumption is load-bearing and undocumented.
2. The `beforeunload` effect always attaches the listener (even when pristine) and early-returns inside the handler. Harmless, but it means the hook's lifecycle is "always on" — fine for one form, surprising if reused.
3. It only intercepts anchor clicks, not `router.push`/`router.back`. The spec acknowledges this (`design.md:256`: *"Cover shell primary nav; documentar residual"*) but the hook itself has no comment marking the residual.

Either (a) move it next to `agency-branding-form.tsx` (e.g. `src/components/settings/use-unsaved-changes-guard.ts`) to encode the single-consumer contract in the file location, or (b) add a JSDoc saying "single-consumer; multi-form requires ref-counting." Don't ship a shared-looking primitive whose correctness depends on a hidden assumption.

---

## 🟢 P4 — Legibility & maintainability nits

### N1. `setAccent(bg: string | null)` carries a dead null branch
`agency-branding-form.tsx:108-116`. The `bg ? … : null` branch sets `accent: null`, but `ColorPicker.onChange` is typed `(hex: string) => void` and never emits `null`. "Clear accent → null" is explicitly out of scope (`design.md:48`). Either implement the clear affordance or drop the null branch — keeping speculative dead branches in a mutator is how the `isDirty`/`lastPublished` model drifts later.

### N2. `handleAccentChange` is a 2-line wrapper
`agency-branding-form.tsx:118-121`. It only forwards to `setAccent` after clearing `detectedColor`. Fold `setDetectedColor(null)` into `setAccent` (or into the detected-color button handler) and delete the wrapper. One mutator per concept.

### N3. Form mocks `uploadAgencyLogoAction` / `removeAgencyLogoAction` that the component no longer imports
`agency-branding-form.a11y.test.tsx:13-18` and `logo-uploader.test.tsx:10-12` mock three actions the production code doesn't reference. These mocks are theatre — they can't catch a regression because the import doesn't exist. Delete them along with S1.

### N4. Redundant non-null assertions on a narrowed const
`agency-branding-form.tsx:202, 205`. Inside `if (result.uploadedLogo)`, `result.uploadedLogo!` is asserted inside the `setLogoDraft` updater closure. `result` is a `const` discriminated union; TS narrows it on the `if`. The `!` is correct-but-noisy inside the closure — assigning to a typed intermediate (`const uploaded = result.uploadedLogo`) before the closures removes both `!`s and reads cleaner.

### N5. The `inputFocusClass` was stripped from `MockPublicForm` without a trace
`mock-public-form.tsx` — the diff deletes `inputFocusClass` and the focused-telephone ring entirely. This is a visual/IA change folded into a "consistency" PR. Not a structural issue, but it isn't covered by the spec or plan and deserves either a separate commit (`refactor(settings): drop preview focus-ring chrome`) or a one-line rationale in the commit body. Right now it reads as accidental.

---

## What is genuinely good (don't lose this in the rewrite)

- **`message-defaults.ts` / `normalize-branding.ts`** — small, pure, well-tested, correctly exported from the domain barrel. Exactly the right shape.
- **`contrast.ts` refactor** — `computeAccentForeground` now delegates to `relativeLuminance`; the WCAG constants and links are documented. Genuine DRY win, not churn.
- **`publishAgencyBrandingAction` B1 order** — upload → derive → normalize → validate → DB → best-effort delete, with the `uploadedLogo` returned on DB-fail for retry-without-reupload. Correct, and the action test (`actions.test.ts:166-367`) exercises every branch including the retry payload.
- **`LogoDraft` discriminated union** — four explicit states with one transitional (`uploaded-pending-db`) is the right model for the spec's "draft until Salvar" contract.
- **`useUnsavedChangesGuard` test coverage** — the modifier-key / `_blank` / external / hash-link / same-path skip matrix (`use-unsaved-changes-guard.test.tsx:107-128`) is thorough.
- **Skeleton** (`loading.tsx`) mirrors the real two-column grid including the preview tab strip — matches the AGENTS.md loading-state rule.

---

## Required before approval

1. **S1** — delete the three dead legacy actions + their tests + the dead mocks (N3). One action, not four.
2. **S2** — promote `resolveMessage` to the domain and use it in all three consumers. The empty-string divergence is a spec-violating bug, not a style nit.

## Strongly recommended

3. **S3** — collapse the dual logo-derivation into the action.
4. **D1** — extract `logo-draft.ts` as planned.
5. **B1** — fix the hex type boundary so the casts disappear.

The rest are nits — handle them opportunistically.
