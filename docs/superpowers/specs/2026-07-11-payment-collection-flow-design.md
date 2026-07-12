# Payment Collection Flow Design

**Status:** Locked

## Context

The lead drawer rendered every payment-plan installment as a card alongside
three summary chips. On a mobile drawer this made the schedule compete with
the collection action. The same financial action also had two safety models:
the Receivables page asked for confirmation while the drawer recorded payment
immediately.

TripKit operators need to identify the next collection action in seconds,
then record it safely. The drawer is contextual to one lead; Receivables is
the agency collection cockpit.

## Decision

### Receivables

Receivables is the current collection queue by default.

- The collection-list heading states its scope: overdue installments and
  installments due in the selected period.
- Sorting remains operational: overdue first, then due today, then the
  nearest future due date.
- Future commitments are reached through an explicit schedule/period view;
  they do not dilute the current collection queue.
- Recording payment always opens a confirmation surface that identifies the
  traveler, trip, installment number, amount, due date, and payment method.

### Lead Drawer

The active-plan section gives one lead-specific next step instead of
reproducing a full Receivables list.

- Replace the three summary chips with `Saldo a receber` as the dominant
  value and a compact progress line such as `0 de 3 parcelas recebidas ·
  R$ 480.000 contratado`.
- Show one `Próxima cobrança`, selected by the shared collection priority:
  overdue, then due today, then nearest future pending installment.
- Its action is `Registrar pagamento` and opens the same confirmation surface
  used by Receivables. It never records a payment directly.
- `Ver cronograma (N parcelas)` progressively reveals a linear,
  hairline-divided schedule. Pending rows are visible first; paid rows are
  collapsed under a history disclosure by default.
- A settled plan shows `Plano quitado` and leaves payment history available
  through the same disclosure.

### Shared Rules

- One payment-registration surface owns confirmation and mutation.
- Payment priority is deterministic: overdue > due today > nearest pending
  future due date.
- Paid installments never compete visually with pending work.
- The drawer has a contextual accessible name, including the traveler name.
- Repeated lead-specific CTAs include the target in their accessible label.
- Truncated traveler and trip names retain their full accessible name.

## Alternatives Rejected

### Full schedule in both surfaces

This keeps all information immediately visible, but turns the narrow drawer
into a duplicate and denser version of Receivables. It does not answer what
the operator should do now.

### Drawer that only links to Receivables

This removes density but forces a context switch from the lead who originated
the sale. Operators should be able to complete the safe, singular collection
action without losing that context.

## UX States

| State | Drawer | Receivables |
| --- | --- | --- |
| Overdue pending installment | Shows it as `Próxima cobrança` with overdue context | Appears first in the collection queue |
| Due today | Shows it as `Próxima cobrança` | Appears after overdue work |
| Only future pending installments | Shows nearest future installment | Appears in the selected period/schedule |
| All installments paid | Shows `Plano quitado` and collapsed history | Does not appear as collectible |
| Payment registration | Opens shared confirmation; refreshes on success | Opens shared confirmation; refreshes on success |
| No plan | Retains current won-without-plan callout | Retains current no-plan queue |

## Validation

- Unit-test priority selection for overdue, due-today, future-only, and
  settled plans.
- Component-test the drawer summary, progressive schedule disclosure, and
  confirmation trigger.
- Component-test shared confirmation from both entry points.
- Add accessibility tests for drawer labeling and contextual CTA names.
- Verify narrow mobile and desktop behavior with an authenticated browser
  session before completion.
