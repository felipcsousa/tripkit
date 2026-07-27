# Agency Settings Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. REQUIRED: superpowers:test-driven-development for every production change.

**Goal:** Make agency branding a true draft until Salvar: logo never mutates public Storage/DB on click; discard/baseline/SPA guard are honest; success message defaults match production; low-contrast accents warn without blocking.

**Architecture:** Client holds `PublicBranding` + `LogoDraft` + `lastPublished`. Logo file stays as local blob until `publishAgencyBrandingAction` runs B1 order (upload → DB → best-effort delete old). Pure domain helpers for message defaults and contrast ratio. A small `useUnsavedChangesGuard` covers `beforeunload` + internal link clicks.

**Tech Stack:** Next.js App Router, React client components, Vitest + Testing Library, Zod, Supabase Storage (existing), existing `runAction` / `requireAgencyAdminRole`.

**Spec:** `docs/superpowers/specs/2026-07-10-agency-settings-consistency-design.md`  
**Also mirror path:** this file is the cycle plan (`feature-work/agency-settings-consistency/plan.md`).

---

## File map

| File | Responsibility |
|------|----------------|
| `src/domains/agencies/services/message-defaults.ts` | **Create.** Canonical PT-BR defaults (D1). |
| `src/domains/agencies/services/normalize-branding.ts` | **Create.** Trim copy fields; empty → null before Zod. |
| `src/domains/agencies/services/contrast.ts` | **Extend.** `contrastRatio`, `isLowContrastPair` (E2). |
| `src/domains/agencies/index.ts` | Export new pure helpers. |
| `src/domains/agencies/actions.ts` | Add `publishAgencyBrandingAction`; keep upload/remove as internal helpers or thin wrappers used only by publish. |
| `src/domains/agencies/__tests__/actions.test.ts` | Publish pipeline tests. |
| `src/domains/agencies/services/__tests__/message-defaults.test.ts` | **Create.** |
| `src/domains/agencies/services/__tests__/normalize-branding.test.ts` | **Create.** |
| `src/domains/agencies/services/__tests__/contrast.test.ts` | Extend ratio tests. |
| `src/components/settings/logo-draft.ts` | **Create.** `LogoDraft` type + helpers (`previewLogo`, `isLogoDraftDirty`). |
| `src/components/settings/logo-uploader.tsx` | No server actions on click; emit File / remove. |
| `src/components/settings/agency-branding-form.tsx` | Draft + lastPublished + publish + microcopy. |
| `src/hooks/use-unsaved-changes-guard.ts` | **Create.** beforeunload + capture-phase internal link confirm (C1). |
| `src/hooks/__tests__/use-unsaved-changes-guard.test.ts` | **Create.** |
| `src/components/settings/messages-editor.tsx` | Placeholders from defaults; receive `agencyName`. |
| `src/components/settings/mock-public-form.tsx` | Defaults via domain helper. |
| `src/components/trips/public-interest-form.tsx` | Success fallback via domain helper. |
| `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` | Closed/deadline fallbacks via domain helper. |
| `src/components/settings/color-picker.tsx` / form | Surface low-contrast warning (parent can own banner). |

**PR order:** Tasks 1–5 = PR1 · Tasks 6–8 = PR2 · Tasks 9–11 = PR3 · Tasks 12–13 = PR4.  
Commit after each task. Do not mix PRs in one commit.

**Prerequisite note:** Uncommitted design-system polish on settings (hairline, dark save, preview tabs) may already exist on the branch. Keep those UI changes; this plan **replaces** immediate logo upload/remove behavior and adds consistency. If conflicts arise, prefer this plan’s lifecycle over any leftover upload-on-click code.

---

### Task 1: Message defaults module (D1 pure)

**Files:**
- Create: `src/domains/agencies/services/message-defaults.ts`
- Create: `src/domains/agencies/services/__tests__/message-defaults.test.ts`
- Modify: `src/domains/agencies/index.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/domains/agencies/services/__tests__/message-defaults.test.ts
import { describe, it, expect } from "vitest"
import {
  defaultSuccessMessage,
  defaultClosedMessage,
  defaultDeadlinePassedMessage,
} from "../message-defaults"

describe("message defaults", () => {
  it("builds success with agency name", () => {
    expect(defaultSuccessMessage("R4 Agency")).toBe(
      "Interesse enviado para R4 Agency."
    )
  })

  it("uses fallback label when agency name is empty", () => {
    expect(defaultSuccessMessage("")).toBe(
      "Interesse enviado para a agência."
    )
  })

  it("matches current public closed copy", () => {
    expect(defaultClosedMessage()).toBe(
      "As inscrições para esta viagem foram encerradas."
    )
  })

  it("matches current public deadline copy", () => {
    expect(defaultDeadlinePassedMessage()).toBe(
      "O prazo para manifestar interesse nesta viagem já passou."
    )
  })
})
```

- [ ] **Step 2: Run test — expect FAIL**

```bash
npm run test -- --run src/domains/agencies/services/__tests__/message-defaults.test.ts
```

Expected: cannot resolve module / FAIL.

- [ ] **Step 3: Minimal implementation**

```ts
// src/domains/agencies/services/message-defaults.ts
export function defaultSuccessMessage(agencyName: string): string {
  const name = agencyName.trim() || "a agência"
  return `Interesse enviado para ${name}.`
}

export function defaultClosedMessage(): string {
  return "As inscrições para esta viagem foram encerradas."
}

export function defaultDeadlinePassedMessage(): string {
  return "O prazo para manifestar interesse nesta viagem já passou."
}
```

Export from `src/domains/agencies/index.ts`:

```ts
export {
  defaultSuccessMessage,
  defaultClosedMessage,
  defaultDeadlinePassedMessage,
} from "./services/message-defaults"
```

- [ ] **Step 4: Run test — expect PASS**

```bash
npm run test -- --run src/domains/agencies/services/__tests__/message-defaults.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/domains/agencies/services/message-defaults.ts \
  src/domains/agencies/services/__tests__/message-defaults.test.ts \
  src/domains/agencies/index.ts
git commit -m "feat(agencies): add canonical public message defaults"
```

---

### Task 2: Normalize branding copy (empty → null)

**Files:**
- Create: `src/domains/agencies/services/normalize-branding.ts`
- Create: `src/domains/agencies/services/__tests__/normalize-branding.test.ts`
- Modify: `src/domains/agencies/index.ts` (export if useful for client)

- [ ] **Step 1: Failing test**

```ts
// src/domains/agencies/services/__tests__/normalize-branding.test.ts
import { describe, it, expect } from "vitest"
import { normalizePublicBranding } from "../normalize-branding"

describe("normalizePublicBranding", () => {
  it("turns empty and whitespace copy fields into null", () => {
    const out = normalizePublicBranding({
      logo: null,
      accent: null,
      copy: {
        success: "  ",
        closed: "",
        deadline_passed: "ok",
      },
    })
    expect(out.copy).toEqual({
      success: null,
      closed: null,
      deadline_passed: "ok",
    })
  })

  it("trims non-empty copy", () => {
    const out = normalizePublicBranding({
      logo: null,
      accent: null,
      copy: { success: "  olá  ", closed: null, deadline_passed: null },
    })
    expect(out.copy?.success).toBe("olá")
  })

  it("leaves null copy as null", () => {
    const out = normalizePublicBranding({
      logo: null,
      accent: null,
      copy: null,
    })
    expect(out.copy).toBeNull()
  })
})
```

- [ ] **Step 2: Run — FAIL**

```bash
npm run test -- --run src/domains/agencies/services/__tests__/normalize-branding.test.ts
```

- [ ] **Step 3: Implement**

```ts
// src/domains/agencies/services/normalize-branding.ts
import type { Messages, PublicBranding } from "../schemas/branding"

function normalizeMessageField(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

function normalizeCopy(copy: Messages | null | undefined): Messages | null {
  if (copy == null) return null
  return {
    success: normalizeMessageField(copy.success),
    closed: normalizeMessageField(copy.closed),
    deadline_passed: normalizeMessageField(copy.deadline_passed),
  }
}

export function normalizePublicBranding(input: PublicBranding): PublicBranding {
  return {
    ...input,
    copy: normalizeCopy(input.copy ?? null),
  }
}
```

Export from index if client will share; otherwise server-only import from actions is fine. Prefer export from index for symmetry with other pure helpers.

- [ ] **Step 4: PASS + commit**

```bash
git add src/domains/agencies/services/normalize-branding.ts \
  src/domains/agencies/services/__tests__/normalize-branding.test.ts \
  src/domains/agencies/index.ts
git commit -m "feat(agencies): normalize branding copy empty to null"
```

---

### Task 3: `publishAgencyBrandingAction` (B1 pipeline)

**Files:**
- Modify: `src/domains/agencies/actions.ts`
- Modify: `src/domains/agencies/__tests__/actions.test.ts`

**Contract:**

```ts
export type PublishAgencyBrandingInput = {
  branding: PublicBranding
  /** When true, final logo is null (ignore branding.logo). */
  removeLogo?: boolean
}

// Called with optional FormData field "file" for new logo upload.
export async function publishAgencyBrandingAction(
  input: PublishAgencyBrandingInput,
  formData?: FormData
): Promise<
  | { ok: true; branding: PublicBranding }
  | { error: string; uploadedLogo?: { value: string; storagePath: string } }
>
```

B1 order inside `runAction`:
1. `requireAgencyAdminRole()` → `agencyId`
2. If `formData?.get("file")` is `File`: `uploadAgencyLogo`; on fail return `{ error: "Não foi possível enviar o logo. Nada foi publicado." }` (exact string from spec)
3. Build final branding:
   - if `removeLogo` → `logo: null`
   - else if upload result → that logo
   - else → `input.branding.logo` (may already be `uploaded-pending-db` retry URL)
4. `normalizePublicBranding` → Zod `publicBrandingSchema` → `applyAccentContrast`
5. `updateAgencyPublicBranding`; on throw/fail return  
   `{ error: "O logo foi enviado, mas a publicação falhou. Tente Salvar de novo.", uploadedLogo }`  
   **only if** step 2 produced a new upload; otherwise generic/static error without uploadedLogo
6. If previous logo `storagePath` exists and (removed or replaced), best-effort `deleteAgencyLogo` (ignore delete failure)
7. Return `{ ok: true, branding: finalBranding }`

Keep `updateAgencyBrandingAction` as a thin wrapper calling publish without file **or** mark deprecated and switch all callers to publish — prefer **one** path: form uses only `publishAgencyBrandingAction`.

- [ ] **Step 1: Failing tests** (append to actions.test.ts)

Mock `updateAgencyPublicBranding` via existing `createClient` mock pattern **or** mock the repository module:

```ts
vi.mock("../repositories/agencies", () => ({
  updateAgencyPublicBranding: (...args: unknown[]) => updateBrandingMock(...args),
}))
```

Tests to add:

1. `publish with file uploads then updates DB and returns branding with new logo`
2. `publish does not update DB when upload fails`
3. `publish returns uploadedLogo when DB fails after successful upload`
4. `publish with removeLogo sets logo null and deletes old path after DB ok`
5. `publish without file only updates DB`

Example for (2):

```ts
it("does not update DB when logo upload fails", async () => {
  uploadLogoMock.mockResolvedValue({ ok: false, error: "Arquivo muito grande." })
  const fd = new FormData()
  fd.append("file", new File([new Uint8Array([1])], "a.png", { type: "image/png" }))

  const result = await publishAgencyBrandingAction(
    { branding: { logo: null, accent: null, copy: null } },
    fd
  )

  expect(result).toEqual({
    error: "Não foi possível enviar o logo. Nada foi publicado.",
  })
  expect(updateBrandingMock).not.toHaveBeenCalled()
})
```

- [ ] **Step 2: Run — FAIL** (function missing)

```bash
npm run test -- --run src/domains/agencies/__tests__/actions.test.ts
```

- [ ] **Step 3: Implement `publishAgencyBrandingAction`** in `actions.ts` per contract above. Wire mocks for repository if needed.

- [ ] **Step 4: PASS**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(agencies): publish branding action with B1 logo pipeline"
```

---

### Task 4: LogoUploader becomes draft-only (A1)

**Files:**
- Create: `src/components/settings/logo-draft.ts` (optional pure helpers)
- Modify: `src/components/settings/logo-uploader.tsx`
- Modify: `src/components/settings/__tests__/logo-uploader.test.tsx`

**New props shape:**

```ts
type LogoUploaderProps = {
  /** Currently displayed logo URL (published or blob preview). */
  displayUrl: string | null
  onFileSelected: (file: File) => void
  onRemove: () => void
  disabled?: boolean
  pending?: boolean // parent publish in flight
}
```

- No imports of `uploadAgencyLogoAction` / `removeAgencyLogoAction`.
- On file select: validate type ∈ png/jpeg/webp and size ≤ 524288 on client; if invalid, set local error string; else `onFileSelected(file)`.
- On remove: `onRemove()` only.
- Show `displayUrl` in `<img>` when set.

- [ ] **Step 1: Rewrite tests first**

```ts
it("calls onFileSelected with the file and does not call upload actions", async () => {
  const onFileSelected = vi.fn()
  // mock domains/agencies/actions and assert upload never called
  render(
    <LogoUploader
      displayUrl={null}
      onFileSelected={onFileSelected}
      onRemove={() => {}}
    />
  )
  // pick file via input
  expect(onFileSelected).toHaveBeenCalled()
  expect(uploadMock).not.toHaveBeenCalled()
})

it("calls onRemove without calling removeAgencyLogoAction", async () => {
  const onRemove = vi.fn()
  render(
    <LogoUploader
      displayUrl="https://example.com/logo.png"
      onFileSelected={() => {}}
      onRemove={onRemove}
    />
  )
  await user.click(screen.getByTestId("logo-remove"))
  expect(onRemove).toHaveBeenCalled()
  expect(removeMock).not.toHaveBeenCalled()
})
```

- [ ] **Step 2: FAIL / update implementation until PASS**

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor(settings): logo uploader draft-only without storage actions"
```

---

### Task 5: AgencyBrandingForm wires publish + microcopy (PR1 complete)

**Files:**
- Modify: `src/components/settings/agency-branding-form.tsx`
- Modify: `src/components/settings/__tests__/agency-branding-form.a11y.test.tsx` (and add behavior tests in same file or `agency-branding-form.test.tsx`)

**State:**

```ts
type LogoDraft =
  | { kind: "unchanged" }
  | { kind: "file"; file: File; previewUrl: string }
  | { kind: "removed" }
  | { kind: "uploaded-pending-db"; logo: Logo }

const [branding, setBranding] = useState(initialBranding)
const [lastPublished, setLastPublished] = useState(initialBranding)
const [logoDraft, setLogoDraft] = useState<LogoDraft>({ kind: "unchanged" })
```

**Derived display logo for preview:**

```ts
function resolvePreviewLogo(branding: PublicBranding, draft: LogoDraft): Logo | null {
  if (draft.kind === "removed") return null
  if (draft.kind === "file") return { value: draft.previewUrl, storagePath: null }
  if (draft.kind === "uploaded-pending-db") return draft.logo
  return branding.logo ?? null
}
```

**Save:**

```ts
const onSave = () => {
  startTransition(async () => {
    const fd =
      logoDraft.kind === "file"
        ? (() => {
            const f = new FormData()
            f.append("file", logoDraft.file)
            return f
          })()
        : undefined

    const brandingPayload: PublicBranding = {
      ...branding,
      logo:
        logoDraft.kind === "uploaded-pending-db"
          ? logoDraft.logo
          : logoDraft.kind === "removed"
            ? null
            : branding.logo ?? null,
    }

    const result = await publishAgencyBrandingAction(
      {
        branding: brandingPayload,
        removeLogo: logoDraft.kind === "removed",
      },
      fd
    )

    if ("error" in result) {
      setErrorMsg(result.error)
      if (result.uploadedLogo) {
        setLogoDraft({ kind: "uploaded-pending-db", logo: result.uploadedLogo })
        setBranding((b) => ({ ...b, logo: result.uploadedLogo! }))
      }
      return
    }
    if (logoDraft.kind === "file") URL.revokeObjectURL(logoDraft.previewUrl)
    setBranding(result.branding)
    setLastPublished(result.branding)
    setLogoDraft({ kind: "unchanged" })
    setIsDirty(false)
    setSavedFlash(true)
    // timeout clear flash as today
  })
}
```

**Discard:** revoke file URL; `setBranding(lastPublished)`; `setLogoDraft({ kind: "unchanged" })`; clear error.

**Microcopy:** paragraph near save:  
`Alterações no link público só valem depois de Salvar.`

**Dirty:** true if logoDraft ≠ unchanged OR branding deep-diff from lastPublished (for simplicity: keep boolean flipped on any edit; discard/save clear it). Prefer explicit: set dirty on every mutator; clear only on successful save/discard.

**Color extract:** on file select, call `extractDominantColor(previewUrl)` with blob URL (CORS-free for blob).

- [ ] **Step 1: Tests**

```ts
it("does not call upload on file select; calls publish on save with FormData", async () => { ... })
it("shows publish helper microcopy", () => {
  expect(screen.getByText(/só valem depois de Salvar/i)).toBeInTheDocument()
})
```

Mock `publishAgencyBrandingAction` instead of update/upload/remove.

- [ ] **Step 2: Implement form wiring**

- [ ] **Step 3: Full settings test suite green**

```bash
npm run test -- --run src/components/settings src/domains/agencies
```

- [ ] **Step 4: Commit (closes PR1 logically)**

```bash
git commit -m "feat(settings): draft logo publish flow and public-link microcopy"
```

---

### Task 6: `lastPublished` discard honesty (C1 baseline)

**Files:**
- Modify: `src/components/settings/agency-branding-form.tsx`
- Modify tests

(If Task 5 already sets `lastPublished` on save, this task only hardens tests.)

- [ ] **Step 1: Failing test**

```ts
it("after successful save, discard restores post-save branding not initial props", async () => {
  publishMock.mockResolvedValue({
    ok: true,
    branding: {
      logo: null,
      accent: { bg: "#111111", fg: "#FFFFFF" },
      copy: { success: "Custom", closed: null, deadline_passed: null },
    },
  })
  // render with initial accent null
  // change accent / copy, save
  // change copy again to "Other"
  // click Descartar
  // success field value is "Custom" not empty/initial
})
```

- [ ] **Step 2: Implement until PASS** (ensure discard uses `lastPublished`, not `initialBranding`)

- [ ] **Step 3: Commit**

```bash
git commit -m "fix(settings): discard restores last published branding"
```

---

### Task 7: `useUnsavedChangesGuard` hook (C1)

**Files:**
- Create: `src/hooks/use-unsaved-changes-guard.ts`
- Create: `src/hooks/__tests__/use-unsaved-changes-guard.test.ts`

```ts
const CONFIRM_MESSAGE =
  "Há alterações que ainda não foram publicadas no link dos viajantes. Sair sem salvar?"

export function useUnsavedChangesGuard(isDirty: boolean) {
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    if (!isDirty) return
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return
      const href = anchor.getAttribute("href")
      if (!href || href.startsWith("#")) return
      // external / new tab
      if (anchor.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      let url: URL
      try {
        url = new URL(href, window.location.origin)
      } catch {
        return
      }
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname) return
      const ok = window.confirm(CONFIRM_MESSAGE)
      if (!ok) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [isDirty])
}
```

- [ ] **Step 1: Tests with jsdom**

```ts
it("registers beforeunload prevention when dirty", () => { /* same pattern as trip-settings-form.test */ })
it("when dirty, canceling confirm prevents anchor navigation", () => {
  vi.spyOn(window, "confirm").mockReturnValue(false)
  // render harness component that uses the hook with isDirty true
  // click <a href="/dashboard">
  // expect preventDefault path / confirm called with CONFIRM_MESSAGE
})
it("when pristine, does not call confirm on link click", () => { ... })
```

- [ ] **Step 2: Implement + PASS + commit**

```bash
git commit -m "feat: unsaved changes guard for SPA navigation and unload"
```

---

### Task 8: Wire guard into AgencyBrandingForm (PR2 complete)

**Files:**
- Modify: `src/components/settings/agency-branding-form.tsx` — call `useUnsavedChangesGuard(isDirty)`; remove duplicated beforeunload effect if fully replaced.

- [ ] **Step 1: Test form calls confirm message constant (integration smoke)** or rely on hook unit tests + form still has dirty beforeunload via hook.

- [ ] **Step 2: Wire hook; remove old beforeunload-only effect**

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(settings): block SPA leave while branding draft is dirty"
```

---

### Task 9: Wire D1 defaults into editor + preview + public (PR3)

**Files:**
- Modify: `src/components/settings/messages-editor.tsx` — accept `agencyName: string`; placeholders from `defaultSuccessMessage(agencyName)` etc.
- Modify: `src/components/settings/mock-public-form.tsx` — use domain defaults; remove local DEFAULT_MESSAGES success string divergence
- Modify: `src/components/trips/public-interest-form.tsx` — `messages?.success ?? defaultSuccessMessage(trip.agencies?.name ?? "")`
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` — closed/deadline via defaults
- Modify: related tests (`messages-editor.test.tsx`, `public-interest-form.test.tsx`)

- [ ] **Step 1: Failing test in messages-editor**

```ts
it("uses canonical success placeholder with agency name", () => {
  render(
    <MessagesEditor
      agencyName="R4 Agency"
      value={{ success: null, closed: null, deadline_passed: null }}
      onChange={() => {}}
    />
  )
  expect(screen.getByLabelText(/mensagem de sucesso/i)).toHaveAttribute(
    "placeholder",
    "Interesse enviado para R4 Agency."
  )
})
```

- [ ] **Step 2: Implement all wirings**

- [ ] **Step 3: Ensure public-interest-form test still passes with same string**

- [ ] **Step 4: Commit**

```bash
git commit -m "fix(agencies): unify public message defaults across settings and form"
```

---

### Task 10: Normalize on publish path (server already Task 2)

- [ ] **Step 1: Action test** — publish with `copy.success: "  "` stores null (mock update called with null success)

- [ ] **Step 2: Ensure `publishAgencyBrandingAction` calls `normalizePublicBranding` before Zod**

- [ ] **Step 3: Commit if not already in Task 3**

```bash
git commit -m "fix(agencies): normalize whitespace copy on publish"
```

(Skip empty commit if Task 3 already included normalize.)

---

### Task 11: Preview resolveMessage uses same defaults (PR3 close)

**Files:** `mock-public-form.tsx`

- [ ] **Step 1: Test** — with `copy.success: null` and `agencyName: "X"`, preview success mode shows `defaultSuccessMessage("X")`

- [ ] **Step 2: Implement `resolveMessage` via domain defaults + agencyName prop**

- [ ] **Step 3: Commit**

```bash
git commit -m "fix(settings): preview success empty state matches public form"
```

---

### Task 12: Contrast ratio helper (E2)

**Files:**
- Modify: `src/domains/agencies/services/contrast.ts`
- Modify: `src/domains/agencies/services/__tests__/contrast.test.ts`
- Modify: `src/domains/agencies/index.ts`

```ts
/** WCAG relative luminance 0–1 for #RRGGBB */
export function relativeLuminance(bg: `#${string}`): number { /* extract from computeAccentForeground */ }

export function contrastRatio(fg: `#${string}`, bg: `#${string}`): number {
  const L1 = relativeLuminance(fg)
  const L2 = relativeLuminance(bg)
  const lighter = Math.max(L1, L2)
  const darker = Math.min(L1, L2)
  return (lighter + 0.05) / (darker + 0.05)
}

/** True when pair fails WCAG AA for normal text (4.5:1). */
export function isLowContrastPair(fg: `#${string}`, bg: `#${string}`): boolean {
  return contrastRatio(fg, bg) < 4.5
}
```

Refactor `computeAccentForeground` to use `relativeLuminance` (DRY).

- [ ] **Step 1: Tests**

```ts
it("flags #16A34A with white fg as low contrast for AA text", () => {
  expect(isLowContrastPair("#FFFFFF", "#16A34A")).toBe(true)
})

it("accepts #111111 on #FFCC24", () => {
  expect(isLowContrastPair("#111111", "#FFCC24")).toBe(false)
})
```

- [ ] **Step 2: Implement + PASS + commit**

```bash
git commit -m "feat(agencies): WCAG contrast ratio helper for accent warnings"
```

---

### Task 13: Contrast warning UI (PR4 complete)

**Files:**
- Modify: `src/components/settings/agency-branding-form.tsx` — when `branding.accent` and `isLowContrastPair(fg, bg)`, show:

```tsx
<p role="status" className="text-xs text-muted-foreground">
  Esta cor pode deixar o botão difícil de ler no link público.
</p>
```

near the color picker (not blocking save).

- Optionally soften green swatch: remove hard disable; keep title warning — **E2 prefers honest warning over fake disable**. Change `CURATED_SWATCHES` green `ariaDisabled` to false and rely on form-level warning when selected.

- [ ] **Step 1: Form test**

```ts
it("shows contrast warning for low-contrast accent without disabling save", () => {
  render(
    <AgencyBrandingForm
      agencyId="a"
      agencyName="Test"
      initialBranding={{
        logo: null,
        accent: { bg: "#16A34A", fg: "#FFFFFF" },
        copy: null,
      }}
      canEdit
    />
  )
  expect(
    screen.getByText(/pode deixar o botão difícil de ler/i)
  ).toBeInTheDocument()
  // make dirty somehow or check save exists enabled when dirty
})
```

- [ ] **Step 2: Implement + PASS**

```bash
npm run test -- --run src/components/settings src/domains/agencies src/hooks
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(settings): warn on low-contrast agency accent without blocking save"
```

---

## Dogfood checklist (manual)

After all tasks:

1. Remover logo → **não** salvar → abrir `/f/...` → logo antigo ok  
2. Remover → Descartar → UI com logo antigo; público ok  
3. Editar cor → clicar Dashboard na sidebar → confirm; Cancelar fica  
4. Salvar → editar → Descartar → volta ao pós-save  
5. Sucesso vazio: prévia aba Sucesso = texto do submit real  
6. Accent `#16A34A`: warning visível; Salvar ainda funciona  

---

## Spec coverage matrix

| Spec decision | Tasks |
|---------------|-------|
| A / A1 draft logo | 4, 5 |
| B1 publish order + errors | 3, 5 |
| C1 lastPublished + SPA | 6, 7, 8 |
| D1 defaults + normalize | 1, 2, 9, 10, 11 |
| E2 contrast warn | 12, 13 |
| F1 multi-agency out | — (no task) |
| Microcopy publish | 5 |
| G1 scope limits | honored |

---

## Self-review (plan)

1. **Spec coverage:** All G1 items mapped; no multi-agency/cron/trip-preview tasks.  
2. **Placeholders:** None intentional; SPA uses `window.confirm` (explicit, not TBD).  
3. **Types:** `LogoDraft`, `PublishAgencyBrandingInput`, publish result with optional `uploadedLogo` consistent across Tasks 3–5.  
4. **Risk:** If `updateAgencyBrandingAction` still imported elsewhere, grep and migrate in Task 5.

---

## Execution handoff

Plan complete and saved to `feature-work/agency-settings-consistency/plan.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks  
2. **Inline Execution** — this session with executing-plans checkpoints  

Which approach?
