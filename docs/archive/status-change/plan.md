# Lead Status-Change Flow Unification — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unificar drawer + lista num único cérebro de mudança de status, com confirmações hospitality (`ResponsiveConfirm`), metadata terminal sempre obrigatória, e pós-Ganho com peso editorial de problema.

**Architecture:** Um módulo de UI de transição (`LeadStatusTransitionController` + `TerminalTransitionConfirm`) concentra estados `idle | terminal | revenue_exit`, coleta metadata (`closed_value_cents` / `loss_reason`), arquiva plano quando necessário e chama `updateSubmissionStatusAction`. Drawer e lista só disparam intent. Copy e tokens seguem `docs/design.md` (dark react CTA, Success só em toast, terracota em “sem plano”).

**Tech Stack:** Next.js App Router, React client components, Vitest + Testing Library, `ResponsiveConfirm`, `InsightCallout`, domain `@/domains/leads` + `@/domains/payments`.

**Cycle:** `status-change` · branch `felipcsousa/status-change`  
**Origin:** `$impeccable critique` 2026-07-10 (score 25/40; 2×P0, 2×P1, 2×P2)  
**Tone locked:** hospitality / concierge  
**Scope locked:** P0–P2 em sequência  

**Grill?** Não — ver § Decisions locked. Spec formal de design doc **não** é pré-requisito; este plan + critique snapshot bastam.

---

## Decisions locked (no grill)

| # | Decision | Lock |
|---|----------|------|
| D1 | Uma implementação de confirmação terminal | `TerminalTransitionConfirm` em `ResponsiveConfirm`; deletar Sheet embutido do dropdown e o Sheet “hack” da lista |
| D2 | CTA “Marcar como Ganho” | `variant="dark"` (react). Nunca `success` |
| D3 | CTA “Marcar como Perdido” | `variant="destructive-solid"` em confirm |
| D4 | Copy irreversibilidade | Remover “Esta ação não pode ser desfeita.” Substituir por: “O valor e o motivo ficam no histórico; você pode corrigir o status depois se precisar.” |
| D5 | Toast de sucesso | Sempre `` `${firstName} movido para ${statusLabel(to)}` `` — nunca key crua |
| D6 | Subject label | **Primeiro nome** em títulos de confirm (hospitality); `aria-label` pode incluir full name se homônimos forem risco em bulk |
| D7 | Labels de campo | Manrope group label `text-sm font-medium text-muted-foreground` (não uppercase tracked eyebrow) |
| D8 | Preview valor | Live mono `R$ …` quando `closedCents > 0` (já na lista; levar para o shared) |
| D9 | Revenue exit + target terminal | **Uma** superfície: body = aviso de arquivamento **+** campos terminal se target é `won`/`lost` |
| D10 | “Ganho sem plano” | `InsightCallout` (terracota) + mono valor + CTA dark/yellow create “Criar plano” (yellow = create na superfície pós-win) |
| D11 | Lista sem flag de plano ativo | Se `hasActivePaymentPlan` desconhecido: tentar transição; se action/RPC falhar ou se no futuro a list item expuser flag, usar o mesmo controller. **Neste ciclo:** drawer passa `hasActivePaymentPlan` real; lista passa `false` **e** o server deve bloquear saída de revenue com plano ativo sem archive explícito (Task 2) **ou** a action aceita `archiveActivePlan: true` no FormData. Preferência: flag opcional no FormData + archive na mesma action path do client após confirm. |
| D12 | Nested mobile | Sem Sheet+`md:!` centering. Só `ResponsiveConfirm` (bottom sheet mobile / dialog desktop). Menu dropdown permanece. |
| D13 | Fora de escopo | Bulk bar (já usa terminal sheet — migrar no Task 6 se barato; senão follow-up); won-with-plan-in-same-dialog (já existe path de paymentPlan no action — não forçar no drawer default); teclado shortcuts |

### Residual (defaults, não grill)

- **R1 — Archive na action vs duas actions:** manter padrão atual do drawer (`updateSubmissionStatusAction` + `archiveActivePaymentPlanForSubmissionAction`) no controller; não mexer no RPC neste ciclo a menos que o server block exija.
- **R2 — Lista + plano ativo:** se a list row não souber do plano, operador pode orphanar. Mitigação mínima Task 2: server error estática amigável se plano ativo e saída de revenue sem `confirmArchive=1`. UI lista mostra toast e sugere abrir o lead.

---

## File map

| File | Role |
|------|------|
| `src/components/leads/terminal-transition-confirm.tsx` | **Create** — confirmação terminal + campos (won/lost) em `ResponsiveConfirm` |
| `src/components/leads/lead-status-transition-controller.tsx` | **Create** — estado da máquina de transição; orquestra terminal / revenue_exit / submit |
| `src/components/leads/terminal-transition-confirmation-sheet.tsx` | **Delete** após migração (ou thin re-export 1 PR e remover no task final) |
| `src/components/trips/lead-status-change-dropdown.tsx` | **Simplify** — só menu + delega ao controller (ou some e vira props no controller) |
| `src/components/trips/revenue-exit-confirm-dialog.tsx` | **Fold** into controller flow ou body compartilhado; pode virar copy-only helper |
| `src/components/trips/submissions-drawer.tsx` | Wire controller; remove `confirmRevenueExit` ad-hoc / toast bug |
| `src/components/trips/submission-row.tsx` | Wire controller; remove sheet local |
| `src/components/trips/lead-payment-plan-section.tsx` | `NoPlanPanel` → `InsightCallout` |
| `src/components/trips/submissions-bulk-action-bar.tsx` | Migrate terminal confirm se usar o sheet antigo |
| `src/domains/leads/actions.ts` | Opcional: aceitar `confirmArchive` / bloquear orphan |
| Tests | Atualizar mocks de sheet → confirm; novos testes do controller |

---

## State machine (controller)

```
idle
  │ pick intermediate → submit({ metadata: {} })
  │ pick won/lost
  │   ├─ hasActivePaymentPlan && leaving revenue → revenue_exit_with_fields
  │   └─ else → terminal
  │ pick intermediate while in revenue + hasActivePlan → revenue_exit (no terminal fields)
  │
terminal | revenue_exit*
  │ cancel → idle
  │ confirm(valid metadata) → submitting → success toast + onComplete | error toast → stay
```

`leaving revenue` = `isRevenueStatus(current) && !isRevenueStatus(target)`.

---

### Task 1: `TerminalTransitionConfirm` (shared surface)

**Files:**
- Create: `src/components/leads/terminal-transition-confirm.tsx`
- Create: `src/components/leads/__tests__/terminal-transition-confirm.test.tsx`
- Keep old sheet tests green until Task 5 by temporary re-export **or** update tests in this task if replacing in place.

**Props (locked):**

```ts
type TerminalTransitionConfirmProps = {
  open: boolean
  targetStatus: "won" | "lost"
  subjectLabel: string // first name
  /** When true, show archive-plan warning above the terminal fields */
  revenueExitWarning?: boolean
  busy?: boolean
  onCancel: () => void
  onConfirm: (metadata: TerminalTransitionMetadata) => void | Promise<void>
}
```

Copy locked:
- Title: `Marcar {subjectLabel} como {statusLabel(target)}?`
- Description: `O valor e o motivo ficam no histórico; você pode corrigir o status depois se precisar.`
- Revenue warning (when flag): `Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será arquivado. Pagamentos já registrados serão mantidos.`
- Won field label: `Valor fechado (R$)` — `text-sm font-medium text-muted-foreground`
- Lost field label: `Motivo da perda` — same label class
- Primary won: `Button variant="dark"` text `Marcar como Ganho`
- Primary lost: `Button variant="destructive-solid"` text `Marcar como Perdido`
- Cancel: ghost

- [ ] **Step 1: Write failing tests**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TerminalTransitionConfirm } from "../terminal-transition-confirm"

afterEach(cleanup)

describe("TerminalTransitionConfirm", () => {
  it("won: requires positive value, previews mono BRL, confirms cents", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="won"
        subjectLabel="Maria"
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByText(/histórico/i)).toBeInTheDocument()
    expect(screen.queryByText(/não pode ser desfeita/i)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    const preview = screen.getByText(/R\$\s*1\.500,00/)
    expect(preview.className).toMatch(/font-mono/)
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    expect(onConfirm).toHaveBeenCalledWith({ closed_value_cents: 150000 })
    const primary = screen.getByRole("button", { name: /marcar como ganho/i })
    expect(primary.className).not.toMatch(/success/)
  })

  it("lost: blocks until reason; revenue warning when flagged", async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup()
    render(
      <TerminalTransitionConfirm
        open
        targetStatus="lost"
        subjectLabel="Maria"
        revenueExitWarning
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    )
    expect(screen.getByText(/plano será arquivado/i)).toBeInTheDocument()
    const select = screen.getByRole("combobox", { name: /motivo da perda/i })
    fireEvent.blur(select)
    expect(await screen.findByText(/selecione um motivo/i)).toBeInTheDocument()
    await user.selectOptions(select, "price")
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    expect(onConfirm).toHaveBeenCalledWith({ loss_reason: "price" })
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm run test -- src/components/leads/__tests__/terminal-transition-confirm.test.tsx
```

- [ ] **Step 3: Implement component** using `ResponsiveConfirm`, `ResponsiveConfirmBody`, `ResponsiveConfirmFooter`, `Input` or mono input, native `select` matching current options from `LOSS_REASON_VALUES` / `lossReasonLabel`, validation parity with existing sheet (`brlToCents`, `MAX_CLOSED_CENTS = 100_000_000`), `busy` disables cancel/confirm and blocks `onOpenChange` close.

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add src/components/leads/terminal-transition-confirm.tsx \
  src/components/leads/__tests__/terminal-transition-confirm.test.tsx
git commit -m "feat(leads): shared TerminalTransitionConfirm on ResponsiveConfirm"
```

---

### Task 2: `LeadStatusTransitionController` (orchestrator)

**Files:**
- Create: `src/components/leads/lead-status-transition-controller.tsx`
- Create: `src/components/leads/__tests__/lead-status-transition-controller.test.tsx`
- Optionally thin-wrap intermediate-only confirm for revenue exit without terminal fields (reuse same `ResponsiveConfirm` with footer only).

**Props:**

```ts
type LeadStatusTransitionControllerProps = {
  submissionId: string
  travelerFirstName: string
  currentStatus: SubmissionStatus
  hasActivePaymentPlan?: boolean
  /** Menu trigger rendering */
  triggerClassName: string
  triggerAriaLabel: string
  triggerContent: React.ReactNode
  align?: "start" | "end"
  onComplete?: () => void | Promise<void>
  /** Stages offered in menu; default all except current */
  stages?: SubmissionStatus[]
}
```

Behavior:
1. Menu lists stages ≠ current with `Mover para {statusLabel}`.
2. Intermediate + no revenue exit → call action with `{}` immediately.
3. Terminal without revenue exit → open `TerminalTransitionConfirm`.
4. Leaving revenue with `hasActivePaymentPlan` → open confirm with `revenueExitWarning` (and terminal fields if target won/lost; if intermediate target, confirm só com warning + Confirmar).
5. On confirm success: if archive needed, call `archiveActivePaymentPlanForSubmissionAction` after successful status update (same order as today’s drawer: status first, then archive — **preserve** to avoid changing backend contracts; document in work.md if order is revisited).
6. Toast via D5; errors via `showError`.

- [ ] **Step 1: Failing tests** — mock actions + feedback:

```tsx
// cases:
// 1) intermediate → update called once with metadata {}
// 2) won without plan → confirm collects cents → update
// 3) won WITH plan → intermediate target shows archive warning, no loss_reason field
// 4) won WITH plan → lost requires loss_reason AND archive action called after status ok
// 5) toast uses statusLabel not raw key
// 6) busy blocks dismiss
```

- [ ] **Step 2: Implement controller**

- [ ] **Step 3: Green tests + commit**

```bash
git commit -m "feat(leads): LeadStatusTransitionController for status transitions"
```

---

### Task 3: Wire drawer — delete ad-hoc exit path

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/lead-status-change-dropdown.tsx` — either delete and use controller directly in drawer, or make dropdown a thin re-export of controller (prefer **delete** if no other consumers)
- Modify/delete: `src/components/trips/revenue-exit-confirm-dialog.tsx` if fully absorbed
- Update: `src/components/trips/__tests__/lead-status-change-dropdown.test.tsx` (eyebrow tests move to TerminalTransitionConfirm / controller)

- [ ] **Step 1: Replace Panel action**

```tsx
action={
  <LeadStatusTransitionController
    submissionId={submission.id}
    travelerFirstName={firstName}
    currentStatus={currentStatus}
    hasActivePaymentPlan={!!paymentPlanBundle?.activePlan}
    triggerClassName={buttonVariants({ variant: "dark", size: "sm" })}
    triggerAriaLabel="Mudar status"
    triggerContent="Mudar status"
    align="end"
    onComplete={refetch}
  />
}
```

- [ ] **Step 2: Remove** `pendingExit`, `confirmRevenueExit`, `RevenueExitConfirmDialog` mount, and the toast that used raw `target`.

- [ ] **Step 3: Update drawer/status tests** — revenue exit from won still archives; lost still requires reason; no raw toast.

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor(trips): drawer uses shared status transition controller"
```

---

### Task 4: Wire list row

**Files:**
- Modify: `src/components/trips/submission-row.tsx`
- Modify: `src/components/trips/__tests__/submission-row.test.tsx`

- [ ] **Step 1: Replace** local menu + `TerminalTransitionConfirmationSheet` with `LeadStatusTransitionController` inside the kebab (or keep kebab menu items calling controller methods — simplest: controller owns its own dropdown trigger as ghost icon with `MoreHorizontal` only for “mais ações” that also include status… **Prefer:** keep row kebab; extract only the status submenu items into shared helper **or** nest controller with custom trigger = ghost MoreHorizontal and put only status moves there (WhatsApp stays separate).

Locked UX for row:
- Keep WhatsApp button.
- Keep kebab “Mais ações” with only status moves (current behavior) → controller trigger = that kebab.

```tsx
<LeadStatusTransitionController
  submissionId={submission.id}
  travelerFirstName={t.full_name.split(" ")[0] ?? t.full_name}
  currentStatus={status}
  hasActivePaymentPlan={false} // list has no plan signal this cycle
  triggerClassName={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "min-h-11 ...")}
  triggerAriaLabel="Mais ações"
  triggerContent={<MoreHorizontal className="size-4" />}
  onComplete={() => router.refresh()}
/>
```

- [ ] **Step 2: Update mocks** in submission-row tests from sheet → controller or integration-level.

- [ ] **Step 3: Commit**

```bash
git commit -m "refactor(trips): submission row uses shared status transition controller"
```

---

### Task 5: Delete legacy sheet + migrate bulk

**Files:**
- Delete: `src/components/leads/terminal-transition-confirmation-sheet.tsx`
- Delete/update: `src/components/leads/__tests__/terminal-transition-confirmation-sheet.test.tsx` (replace with confirm tests if not already)
- Modify: `src/components/trips/submissions-bulk-action-bar.tsx` + tests to import `TerminalTransitionConfirm`

- [ ] **Step 1: rg** for `TerminalTransitionConfirmationSheet` — zero references

- [ ] **Step 2: Bulk bar** uses new confirm with same props contract (`subjectLabel` e.g. `3 leads selecionados`)

- [ ] **Step 3: Full test pass** for affected packages

```bash
npm run test -- src/components/leads src/components/trips
```

- [ ] **Step 4: Commit**

```bash
git commit -m "refactor(leads): remove legacy terminal transition Sheet"
```

---

### Task 6: Hospitality polish — Success Rule + copy already in confirm; toast audit

**Files:**
- Grep: `variant=\"success\"` in status-change paths — must be zero on CTAs
- Grep: `não pode ser desfeita`
- Grep: toast without `statusLabel`
- Stepper: add `font-mono` to relative time in `lead-drawer-status-stepper.tsx`

- [ ] **Step 1: Failing test** if any success CTA remains on confirm primary

- [ ] **Step 2: Fix mono on stepper times**

```tsx
<span className="font-mono text-[10px] text-muted-foreground tabular-nums">
```

- [ ] **Step 3: Commit**

```bash
git commit -m "fix(leads): hospitality CTAs and mono status times"
```

---

### Task 7: “Ganho sem plano” → InsightCallout

**Files:**
- Modify: `src/components/trips/lead-payment-plan-section.tsx` (`NoPlanPanel`)
- Modify: `src/components/trips/__tests__/lead-payment-plan-section.test.tsx`

- [ ] **Step 1: Update test expectations**

```tsx
// was: panel title "Ganho sem plano"
// now: InsightCallout label "Atenção", headline includes mono closed value when totalCents > 0
expect(screen.getByText(/atenção/i)).toBeInTheDocument()
expect(screen.getByRole("button", { name: /criar plano/i })).toBeInTheDocument()
```

- [ ] **Step 2: Implement**

```tsx
function NoPlanPanel({ flush, canCreatePlan, totalCents, onCreatePlan }) {
  // when showForm → keep PaymentPlanForm inside Panel or plain section
  // when !showForm:
  return (
    <InsightCallout
      label="Atenção"
      headline={
        totalCents > 0 ? (
          <>
            Ganho sem plano ·{" "}
            <span className="font-mono tabular-nums">R$ {fmtBRL(totalCents)}</span>
          </>
        ) : (
          "Ganho sem plano"
        )
      }
      action={
        canCreatePlan ? (
          <Button size="sm" onClick={() => setShowForm(true)} className="min-h-11 md:min-h-9">
            Criar plano
          </Button>
        ) : undefined
      }
    >
      Crie o plano para acompanhar vencimentos e baixas.
    </InsightCallout>
  )
}
```

Note: `InsightCallout` is not a `Panel` — drop `flush` Panel wrapper for empty state; when form open, use `Panel title="Plano de pagamento"` or keep form card.

- [ ] **Step 3: Green + commit**

```bash
git commit -m "feat(trips): terracota callout for won-without-plan in drawer"
```

---

### Task 8: Server safety net (orphan plan)

**Files:**
- Modify: `src/domains/leads/actions.ts` (`updateSubmissionStatusAction`)
- Modify: payments guard usage for **single** submission
- Tests under `src/domains/leads/` or actions tests

Behavior locked:
- When target leaves revenue status and submission has active plan:
  - If FormData `confirmArchive` !== `"1"`, return static error: `"Este lead tem plano ativo. Abra o lead e confirme a saída de Ganho."`
  - If `confirmArchive === "1"`, allow status update; controller still calls archive action after (or archive inside action if cleaner — **prefer controller keep archive call** and server only checks that client attested; better: server archives when flag set).

Minimal safer variant for this cycle:

```ts
// before RPC transition out of revenue:
const needsArchive = /* active plan exists */
if (needsArchive && formData.get("confirmArchive") !== "1") {
  return { ok: false, error: ERRORS.ACTIVE_PLAN_EXIT_REQUIRES_CONFIRM }
}
// after successful transition, if confirmArchive:
await archive...
```

- [ ] **Step 1: Unit/integration test** for blocked exit without flag

- [ ] **Step 2: Controller sets `confirmArchive` when revenueExitWarning path used**

- [ ] **Step 3: Commit**

```bash
git commit -m "fix(leads): block revenue exit with active plan without confirm"
```

---

### Task 9: Verification + critique re-run notes

- [ ] **Step 1: Run quality**

```bash
npm run test -- src/components/leads src/components/trips src/domains/leads
npm run lint
npx tsc --noEmit
```

Expected: all green.

- [ ] **Step 2: Manual dogfood checklist** (Tier 1 scratch only)

1. Drawer: contacted → negotiating (toast label PT)
2. Drawer: → Ganho with valor; primary dark; preview mono
3. Drawer: Criar plano callout terracota
4. Drawer: Ganho+plano → Perdido: warning + motivo; plan archived
5. Drawer: Ganho+plano → Em negociação: warning only
6. Lista: → Perdido with reason
7. Lista: → Ganho with value
8. Mobile width: confirm is bottom sheet, not double Sheet hack

- [ ] **Step 3: Append `feature-work/status-change/work.md`** with any order/archive decisions

- [ ] **Step 4: Optional** re-run `$impeccable critique` on the same target; target score ≥ 30

---

## Out of scope / follow-ups

- Bulk revenue-exit with mixed active plans (already blocked server-side)
- Embedding payment plan form inside won confirm
- Making stepper interactive
- Reducing status triple-display (hero + panel + stepper) — P3 polish
- List row knowing `hasActivePaymentPlan` without open drawer (needs list API field)

---

## Spec coverage (critique → tasks)

| Critique item | Task |
|---------------|------|
| P0 metadata bypass on revenue exit | 2, 3, 8 |
| P0 dual terminal UIs | 1, 2, 4, 5 |
| P1 Success Rule CTA | 1, 6 |
| P1 false irreversibility + toast keys | 1, 2, 3 |
| P2 Ganho sem plano motif | 7 |
| P2 nested Sheet hack | 1, 5 |

Placeholder scan: none intentional.  
Type names: `TerminalTransitionConfirm`, `LeadStatusTransitionController`, `TerminalTransitionMetadata` (existing domain type).

---

## Execution handoff

Plan saved to `feature-work/status-change/plan.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task + review between tasks  
2. **Inline Execution** — this session with `executing-plans` and checkpoints  

Which approach?
