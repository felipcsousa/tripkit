# feat(form-builder): drag-and-drop and reorder (PR 2)

## Summary

This PR adds drag-and-drop interaction to the form builder canvas. Builders can now reorder custom fields by dragging cards up and down, drag new field types from the sidebar directly onto the canvas, and see a visual drop indicator line between cards. The implementation uses `@dnd-kit/core` and `@dnd-kit/sortable` for accessible, touch-friendly reordering. A dogfood checklist is included for manual browser verification.

## Commits

| SHA | Message |
|-----|---------|
| `133490b` | chore(deps): add @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities |
| `1835d84` | feat(form-builder): make canvas custom cards sortable via @dnd-kit |
| `c18cc92` | feat(form-builder): drag-from-sidebar and drag-to-reorder |
| `3b54471` | feat(form-builder): drop indicator line between cards |
| `3ad2257` | docs(dogfood): add PR 2 expected behavior checklist |
| `8669453` | fix(form-builder): avoid duplicate role/tabIndex from sortable.attributes spread |

## Verification

- Lint: pass (0 errors, 15 pre-existing warnings)
- Typecheck: pass
- Tests: 225/225 pass (46 test files)
- Build: pass
- Coverage thresholds: not met (pre-existing gap, not introduced by this PR)
  - Statements: 39.1% (threshold 75%)
  - Branches: 33.57% (threshold 70%)
  - Functions: 32.75% (threshold 75%)
  - Lines: 40.82% (threshold 75%)

## How to verify

See the dogfood checklist at [`docs/.dogfood/form-builder-redesign-2026-06.md`](./form-builder-redesign-2026-06.md) for step-by-step manual testing instructions.

## Reference

Plan: [`docs/plans/2026-06-07-form-builder-tally-redesign.md`](../plans/2026-06-07-form-builder-tally-redesign.md)
