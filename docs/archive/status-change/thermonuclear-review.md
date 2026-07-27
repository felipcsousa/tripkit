# Thermo-Nuclear Code Quality Review — status-change

**Branch:** felipcsousa/status-change
**Verdict:** REQUEST_CHANGES
**Summary:** The branch meaningfully improves the UI surface: the legacy terminal Sheet is gone, drawer/list now share one confirmation surface, metadata collection is consistently enforced, and the target test slice is green (`npm run test -- src/components/leads src/components/trips src/domains/leads` → 68 files / 641 tests passed). The remaining problem is structural, not cosmetic: revenue-exit archive is still split across client and server, and `confirmArchive=1` currently means "trust the client to archive later" rather than "perform the archived transition safely." That leaves the most important invariant in this feature outside the canonical layer and preserves a partial-update failure mode the refactor should have deleted. I would not ship this as-is; the right code-judo move is to make status-exit-with-plan one server-owned operation and let the controller become a thin intent/confirm UI.

## Findings (priority order)

### P1 — `confirmArchive=1` bypasses the safety guard without archiving
- **What**
  - `LeadStatusTransitionController.submit()` sets `confirmArchive=1` when `needsArchive(target)` is true, then calls `updateSubmissionStatusAction()`, then separately calls `archiveActivePaymentPlanForSubmissionAction()` (`src/components/leads/lead-status-transition-controller.tsx:105-124`).
  - `updateSubmissionStatusAction()` treats `confirmArchive=1` as permission to skip `assertNoPaymentPlansBlockStatusChange()` and then runs the status RPC only (`src/domains/leads/actions.ts:375-401`, `463-475`).
  - If the second action fails, the test suite explicitly allows a success toast after an archive error (`src/components/leads/__tests__/lead-status-transition-controller.test.tsx:224-239`). A direct caller can also set `confirmArchive=1` and never archive at all.
- **Why it matters**
  - This is the central invariant of the status-change unification: leaving revenue with an active plan must not orphan the plan. The current implementation only blocks the unconfirmed path; the confirmed path is still non-atomic and client-enforced.
  - It also leaves `actions.ts` and the UI with a muddy contract: `confirmArchive` sounds like a command, but the server interprets it as an attestation. That is exactly the kind of boundary leak that will regress when another surface calls the action.
- **Suggested fix (concrete)**
  - Collapse this into a server-owned operation: `updateSubmissionStatusAction` should, when leaving revenue and `confirmArchive=1`, archive the active plan as part of the same server-side path before returning success. Prefer a single DB RPC / domain service that transitions status + archives the active plan in one transaction; if a same-transaction RPC is too large for this PR, at least move the archive call into the server action and make failures return `{ ok: false }` so the UI cannot show success while the plan remains active.
  - Then delete `archiveActivePaymentPlanForSubmissionAction` from `LeadStatusTransitionController`; it should only submit `{ toStatus, metadata, confirmArchive }` and react to one result. Update tests so archive failure is not a success state.

### P1 — `LeadStatusTransitionController` mixes four responsibilities and keeps the hard policy in UI
- **What**
  - The controller renders a dropdown, decides which confirmation mode is needed, builds `FormData`, calls two domains' server actions, maps result to toasts, performs archive recovery, and owns the modal state (`src/components/leads/lead-status-transition-controller.tsx:67-235`).
  - The policy `hasActivePaymentPlan && isRevenueStatus(currentStatus) && !isRevenueStatus(target)` exists only in this client component for confirmed UX, while the server has a partial duplicate for blocking unconfirmed exits (`src/components/leads/lead-status-transition-controller.tsx:86-92`; `src/domains/leads/actions.ts:375-401`).
- **Why it matters**
  - The abstraction earns its keep as a shared UI entry point, but it is doing too much. Because the policy is not modeled as a server-side transition contract, the UI has to know payments details and carries the dual-action partial-update path.
  - This makes future surfaces choose between importing the controller wholesale or reimplementing the same policy. That is a shotgun-surgery smell waiting to happen.
- **Suggested fix (concrete)**
  - Keep the controller, but make it boring: menu intent → derive a single pending transition descriptor → render confirmation if needed → call one status action. Move mutation orchestration into a small server/domain helper such as `transitionSubmissionStatusWithSideEffects({ submissionId, toStatus, metadata, confirmArchive })` behind `updateSubmissionStatusAction`.
  - If you want a local UI simplification too, model `pending` as `{ target, requiresTerminalMetadata, requiresArchiveConfirm }` instead of `terminal | revenue_exit`; that gives one state shape and one submit path, with the confirm body varying by those two booleans.

### P2 — `actions.ts` gained another in-line special-case branch in an already busy action
- **What**
  - `updateSubmissionStatusAction()` now has metadata parsing, revenue-exit safety, payment-plan parsing, won-with-plan orchestration, generic RPC dispatch, and invalidation in one long function (`src/domains/leads/actions.ts:320-478`). The new revenue-exit branch is inserted in the middle of a payment-plan comment block and adds another repository lookup/control-flow island (`src/domains/leads/actions.ts:370-402`).
- **Why it matters**
  - The behavior is understandable today, but this is how server actions become procedural junk drawers: each new business invariant is another `if` glued between validation and RPC. The code already has a payments guard service; the single-lead archive-confirm policy should be a named operation, not an embedded branch.
- **Suggested fix (concrete)**
  - Extract a focused helper before this grows further, for example:
    - `loadStatusTransitionContext(submissionId)`
    - `enforceRevenueExitPolicy({ currentStatus, toStatus, agencyId, confirmArchive })`
    - `executeStatusTransition({ submissionId, toStatus, metadata, paymentPlan, confirmArchive })`
  - Better: make the helper that enforces `confirmArchive` also execute the archive side-effect server-side (P1), so the branch disappears from the action body instead of merely being moved.

### P2 — `hasActivePaymentPlan?: boolean = false` hides the unknown state
- **What**
  - `LeadStatusTransitionController` accepts an optional `hasActivePaymentPlan` and defaults missing data to `false` (`src/components/leads/lead-status-transition-controller.tsx:39`, `71`). The list row intentionally passes `false` because it does not know plan state (`src/components/trips/submission-row.tsx:92-104`).
- **Why it matters**
  - The default is convenient but semantically wrong: unknown and no-active-plan are different states. The server guard catches active-plan exits, but the UI experience silently degrades to an error toast instead of an explicit confirmation whenever a caller lacks the flag or forgets to pass it.
  - This is a type-boundary smell. The most sensitive transition in the flow should not depend on an optional boolean whose absence means "pretend safe."
- **Suggested fix (concrete)**
  - Replace the prop with an explicit state, e.g. `activePlanState: "active" | "none" | "unknown"`. Drawer passes `active`/`none`; list passes `unknown` and can show a deliberate message or route the user to the drawer when the server returns the guard error.
  - At minimum, remove the default and require all callers to pass the flag explicitly, so future call sites must confront the policy.

### P2 — Confirmation state can be collapsed into one transition model
- **What**
  - There are two modal branches: `TerminalTransitionConfirm` for terminal transitions and an inline `ResponsiveConfirm` for revenue-exit-only transitions (`src/components/leads/lead-status-transition-controller.tsx:189-233`). `TerminalTransitionConfirm` has its own duplicate archive warning copy (`src/components/leads/terminal-transition-confirm.tsx:96-100`).
- **Why it matters**
  - This is much cleaner than the pre-branch dual Sheet implementation, but the new model still encodes "terminal" and "revenue exit" as separate phases instead of orthogonal requirements. That is why the controller needs two confirm render paths and two confirm handlers.
- **Suggested fix (concrete)**
  - Introduce a small `StatusTransitionConfirm` surface that accepts `target`, `requiresArchiveConfirm`, and optional terminal metadata requirements. For intermediate revenue exit it renders warning + confirm; for terminal revenue exit it renders warning + fields; for terminal-only it renders fields. That collapses the state machine without bringing back the old Sheet divergence.

## Missed code-judo opportunities

1. **Make archive a server-owned side effect and delete a whole client branch.** The cleanest solution is not a better `confirmArchive` flag; it is one canonical transition operation that owns status update, history, active-plan archive, and invalidation. That would remove the payment action import from the controller, remove archive-failure toast ambiguity, and make direct callers safe.
2. **Model transition requirements, not UI phases.** A tiny descriptor (`target`, `terminalKind`, `requiresArchive`) would make the controller more obvious than the current `terminal | revenue_exit` union and would prevent the next special case from adding a third modal branch.
3. **Keep `updateSubmissionStatusAction` shallow.** This action is under 1k lines, but it is already the convergence point for several lead/payment policies. The next refactor should carve out named transition-policy helpers before adding any new status behavior.

## What's solid

- The branch removes the old dual terminal UI and deletes `lead-status-change-dropdown.tsx`, `revenue-exit-confirm-dialog.tsx`, and `terminal-transition-confirmation-sheet.tsx`, which is a real simplification.
- `TerminalTransitionConfirm` is direct and testable; it uses `ResponsiveConfirm`, enforces terminal metadata, keeps the corrected hospitality copy, and removes the success CTA violation.
- Drawer and row consumption are now small and easy to scan.
- The server-side block for unconfirmed revenue exit is a necessary safety net, and the tests cover the important blocking cases.
- File-size discipline is acceptable: no changed source file crosses the 1k-line bar (`actions.ts` is 684 lines; new controller/confirm files are 236/206 lines).

## Approval bar checklist

- **Structural simplification / code judo:** **FAIL** — shared UI is simpler, but the biggest simplification (server-owned archive + one action result) is still missed.
- **No file pushed under 1k → over 1k:** **PASS** — no source file crosses 1k lines.
- **No random spaghetti growth:** **FAIL** — `updateSubmissionStatusAction` gained another embedded business-policy branch, and archive policy remains split between UI and server.
- **Design cleaner, not merely working:** **FAIL** — behavior works in the happy path, but the partial archive design keeps the core invariant fragile.
- **Direct boring maintainable code over magic:** **MIXED** — the UI code is mostly boring; `confirmArchive` as a client attestation is too implicit for the invariant it represents.
- **Type/boundary cleanliness:** **FAIL** — optional `hasActivePaymentPlan` defaults unknown to false, and the controller imports payments actions for a lead status transition.
- **Logic in canonical layer / reuse helpers:** **FAIL** — active-plan archive belongs behind the server/domain transition boundary, not as a second client-side action.
- **Atomicity / sequential update smell:** **FAIL** — status update then archive remains non-atomic, and the test suite currently blesses success after archive failure.

**Verification run:** `npm run test -- src/components/leads src/components/trips src/domains/leads` passed (68 files, 641 tests).
