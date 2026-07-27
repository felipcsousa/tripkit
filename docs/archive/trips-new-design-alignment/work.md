# Work journal — trips-new-design-alignment

## Scope (grill locked 2026-07-10)

- Critique A+B only (harden + layout); not C (schema)
- Sections: group labels + spacing (no hairline)
- Required: one copy line; zero dots
- Exits: trail only
- Tokens: surface-scoped; primitives → GitHub #63
- Validation: server fieldErrors → UI only

## Decisions during plan writing

- Banner suppressed when any `fieldErrors` present (detail lives under fields)
- Reuse TripSettingsForm FieldError + aria pattern
- Unify trail icon to ChevronLeft (loading already used it)
- Keep noValidate (dogfood regression)

## Task 7 — Verification (2026-07-10)

Commits `b14d406..HEAD`:

| SHA | Message |
| --- | --- |
| `d9362e0` | feat: wire create-trip fieldErrors with inline a11y recovery |
| `af15e80` | fix: use create-specific error copy on trip create failure |
| `f3c7ceb` | feat: chunk create-trip form into labeled sections without cancel |
| `1f9c2e3` | feat: mono and h-11 on create-trip numeric fields only |
| `83cf317` | fix: unify create-trip back trail touch target and icon |
| `9d6a713` | feat: align create-trip loading skeleton with form layout |

### Commands

1. `npm run test -- --run src/views/trips/new src/app/(app)/trips/new src/domains/trips/__tests__/actions.test.ts`
   - **PASS** — 5 files, 40 tests (904ms)
2. `npm run lint`
   - **PASS** — 0 errors; 27 pre-existing warnings (none introduced by this cycle)
3. `npx tsc --noEmit`
   - **PASS** — exit 0, no diagnostics

No verification fixes required. No verification commit.

## Task 8 — PT-BR validation messages (2026-07-10)

Dogfood of `/trips/new` (PR #65) confirmed inline field errors work but showed
raw English Zod text (`Too small: expected string to have >=2 characters`,
`Invalid input: expected date, received Date`, `Too small: expected number
to be >=1`).

Localized all `createTripGroupSchema` and `updateTripGroupSchema` field-level
messages to PT-BR at the schema level via Zod 4 `{ message: "..." }` params.
No business rules changed (min/max, required/optional, field names all
unchanged). The `FIELD_ERROR_KEY_MAP` in `actions.ts` is untouched —
`zodIssuesToFieldErrors` now passes through PT-BR messages directly.

| SHA | Message |
| --- | --- |
| `32ffbaf` | fix: localize trip-group Zod validation messages to PT-BR |
| `401c98a` | test: update mocked ZodError assertions to PT-BR in action and form tests |

### Messages shipped

- name: "Informe um nome com pelo menos 2 caracteres."
- destination: "Informe um destino com pelo menos 2 caracteres."
- departureDate: "Informe uma data de ida válida."
- returnDate: "Informe uma data de volta válida."
- totalSpots: "Informe pelo menos 1 vaga."
- pricePerPersonCents: "Informe um valor por pessoa maior que zero."
- date order (create): "Data de volta deve ser depois da data de ida." (unchanged)
- date order (update): "A volta precisa ser no mesmo dia ou depois da ida." (unchanged)

### Verification

1. `npm run test -- --run src/domains/trips/__tests__/actions.test.ts src/domains/trips/__tests__/actions-update-settings.test.ts src/domains/trips/__tests__/trip-group-schema.test.ts src/views/trips/new`
   - **PASS** — 5 files, 50 tests
2. `npx eslint` on touched files — **PASS** (0 errors, 2 pre-existing warnings)
3. `npx tsc --noEmit` — **PASS** (0 errors)

