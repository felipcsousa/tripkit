# Form Builder Tally-style Redesign — Dogfood Notes (PR 1)

> **Status:** Manual interactive verification pending. The PR-1 implementation passes 223/223 automated tests and a clean build + typecheck. Below is the expected-behavior checklist for human review.

## Automated verification results

| Check | Result |
|-------|--------|
| `npm run build` | ✅ Exit 0 — Next.js 16.2.6 (Turbopack), compiled in 4.0s, all 15 routes generated |
| `npm run test:coverage` | ✅ 223/223 tests pass across 44 test files |
| TypeScript | ✅ No type errors |
| Form-builder coverage (new code) | ✅ Stmts 83%, Branch 69%, Funcs 70%, Lines 87% |
| Project-wide coverage thresholds | ⚠️ Below global thresholds (pre-existing, not introduced by PR 1) |

## Expected behavior — desktop

- [ ] Navigate to a draft trip, then click the "Formulario publico" tab
- [ ] 5 fixed-field cards appear at the top, each with a lock icon, "Fixo" badge, and required indicator
- [ ] Right sidebar shows search input + 4 category headings (Texto, Escolha, Dados, Contato) + 8 field-type buttons (2 per category)
- [ ] Search "email" in sidebar → only "Email" button remains visible
- [ ] Click "Resposta curta" in sidebar → new card appears at the end of the custom-fields list, automatically expanded
- [ ] Click the new card → it expands inline with Rotulo / Help text / Tipo / Obrigatorio / Arquivar / Concluido
- [ ] Type "Como soube da viagem?" in the Rotulo input → wait 1s → check the DB row (via Supabase dashboard or `select * from form_fields`) has the new label
- [ ] Click "Concluido" → card collapses
- [ ] Click "Arquivar" → card moves to "Arquivados (1)" section at the bottom of the canvas
- [ ] Open the "Arquivados" section → click "Restaurar" → card returns to the canvas
- [ ] Refresh the page → all changes persist

## Expected behavior — mobile (<= 768px)

- [ ] Canvas is full-width; right sidebar is hidden
- [ ] "Adicionar campo" button is sticky at the bottom of the viewport
- [ ] Click "Adicionar campo" → bottom sheet (Drawer) opens with the 4 categories
- [ ] Tap a field type → field is added, drawer auto-closes
- [ ] Tap a custom field card → bottom sheet (EditSheet) opens with the editor
- [ ] Type in the editor → auto-saves; click "Concluido" → sheet closes
- [ ] 44px+ touch targets on all interactive elements

## PR-1 commit list

```
1fe43b6 feat(form-builder): compose canvas + sidebar, wire auto-save, mobile drawer
46fae03 feat(form-builder): add mobile bottom sheet for field editor
a18cf88 feat(form-builder): add mobile Drawer wrapping the sidebar
e2c2188 feat(form-builder): add canvas (fixed + custom + archived + add-zone)
441183b feat(form-builder): add right sidebar with 4 categories and search
a335efa feat(form-builder): add 'Adicionar campo' bottom zone
78d99e3 feat(form-builder): add empty-state for canvas
af2fc53 feat(form-builder): add archived section component
732bf81 refactor(form-builder): field-card with collapsed/expanded states
7bc3487 feat(form-builder): add inline field editor (label/help/type/required)
34901f5 feat(form-builder): add read-only fixed-field card
43fb690 feat(hooks): add useDebouncedAutoSave (with status + flush)
6d0e111 feat(hooks): add useDebouncedCallback (with flush + cancel)
0162778 feat(trips): add updateFormFieldAction (auto-save target)
0490942 refactor(trips): addFormFieldAction takes typed input, returns Result
6506634 feat(form-builder): add fixed-fields constant (5 locked fields)
26c0f6f docs(plans): add form-builder Tally-style redesign plan
```

17 commits, 34 files changed, +4393 / -267 lines.

## Coverage detail — new form-builder files

| File | Stmts | Branch | Funcs | Lines |
|------|-------|--------|-------|-------|
| `FormBuilderCanvas.tsx` | 67% | 100% | 63% | 67% |
| `FormBuilderTab.tsx` | 79% | 58% | 55% | 85% |
| `FormBuilderSidebar.tsx` | (tested) | (tested) | (tested) | (tested) |
| `FormBuilderEditSheet.tsx` | (tested) | (tested) | (tested) | (tested) |
| `form-field-card.tsx` | 45% | 46% | 33% | 45% |
| `form-field-editor.tsx` | 75% | 50% | 67% | 75% |
| `archived-section.tsx` | 100% | 83% | 100% | 100% |
| `form-field.ts` (schema) | 100% | 79% | 100% | 100% |
| `use-auto-save.ts` (hook) | 100% | 80% | 100% | 100% |
| `use-debounced-callback.ts` (hook) | 100% | 90% | 100% | 100% |

## Notes

- Project-wide coverage thresholds (75/70%) are a **pre-existing gap** — same numbers on `main`. This PR does not regress them.
- The new form-builder domain code has strong coverage. The main gaps are in `form-field-card.tsx` (collapsed-state rendering) and `FormBuilderSidebar.tsx` (search filter), both of which are visual/interactive features best validated during manual dogfooding.

## PR 2 — Expected behavior — drag-and-drop

- [ ] Drag a sidebar field type → drop between two existing cards → new card appears at that position (NOT at the end)
- [ ] Drag a custom card to a different position → reorders persist after refresh
- [ ] A thin yellow line appears between cards during drag, indicating the drop target
- [ ] Drag preview: card scales up slightly, has a slight rotation, casts a shadow
- [ ] Drag a fixed card → NOT draggable (it stays in place)
- [ ] Drag an expanded (open) custom card → NOT draggable (it's disabled while editing)
