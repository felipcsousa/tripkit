# PR 3 — Polish: visual, mobile, accessibility

## What

Final polish pass on the Form Builder Tally-style redesign (PR 1 + PR 2):
- Dotted background on the canvas (matches the reference image)
- Editor expand animation (fade + slide)
- Accessibility audit: ARIA attributes, vitest-axe integration, 2 a11y tests
- Mobile polish: 44px touch target on "Adicionar campo", bottom-nav clearance via `bottom-16`
- Documentation: Form Builder IA section added to AGENTS.md, Form Builder subsection added to README.md
- Fix: vitest-axe type declaration for Vitest 4 + matcher registration in setup file

## Why

Completes the locked IA from the grill-me session and brings the form builder to production-quality polish.

## How

- Files changed:
  - `src/app/globals.css`
  - `src/components/trips/form-builder-field-card.tsx`
  - `src/components/trips/form-builder-add-zone.tsx`
  - `src/views/trips/manage/form-builder/FormBuilderCanvas.tsx`
  - `src/components/trips/__tests__/form-builder-field-card.a11y.test.tsx`
  - `src/vitest-axe.d.ts`
  - `vitest.setup.ts`
  - `AGENTS.md`
  - `README.md`
- New components: none
- New dependencies: none (vitest-axe was already added in PR 2)
- New server actions: none
- New tests: 2 a11y tests

## Screenshots

(To be added by human reviewer via PR comment.)

## Test plan

- [x] `npm run check` green (0 errors, 15 pre-existing warnings)
- [x] `npm run test:coverage` runs (pre-existing coverage gap, not regressed)
- [x] `npm run build` green
- [x] 227/227 tests pass
- [x] 2/2 a11y tests pass
- [ ] Manual: visual matches the reference image (with warm palette)
- [ ] Manual: mobile flow is fluid (Drawer opens, bottom sheet opens, 44px touch targets, no bottom nav overlap)
- [ ] Manual: keyboard tab between cards, Enter to expand, Esc to close (browser default), Alt+↑/↓ to reorder
- [ ] Manual: screen reader announces field type, label, required, help text

## Decision reference

Locked decisions 1-13 in `docs/plans/2026-06-07-form-builder-tally-redesign.md`. This PR adds no new architectural decisions — only visual + a11y + docs polish.

## Cumulative PR 1+2+3 stats

- **Total commits**: 31
- **Files changed**: 46
- **Tests**: 227/227 passing
