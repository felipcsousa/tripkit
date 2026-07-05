# Work Journal — form-builder-editorial

Cycle: `form-builder-editorial`
Branch: `feat/form-builder-editorial` (from `feat/editorial-redesign`)
Plan: `./plan.md`

## 2026-07-04 — Plan authored

Grill-me on the 14 open critique items (form-builder `/trips/[tripId]/form`,
score 20/40). 11 questions, 3 resolved by dependency. Decisions locked:

- **A1** Hairline colapsado + Panel só no expandido.
- **A2** Sidebar + sticky mobile só; AddZone removido.
- **A3** Sticky bar = `bg-card` + hairline (sem blur).
- **B1** Extrair `<FieldPalette>`; rail desktop + bottom-sheet mobile.
  Resolve o bug do AddDrawer vazio no mobile (sidebar `hidden md:block`
  não podia ser reusada dentro do drawer).
- **C1** Grip handle dedicado + `sortableKeyboardCoordinates`.
- **D1** Ghost placeholder; onBlur não write; lock-out removido.
- **D2** Confirmar arquivar só quando `responseCount > 0`.
- **E1** Mono nos contadores Arquivados.
- **E2** SheetTitle global: `font-heading` → herdar Manrope.
- **E3** Extender DESIGN.md §2 (adds success/info Named Rules).
- **E4** SheetContent `shadow-lg` → `shadow-md` global.

Non-obvious choices worth flagging:
- E3 **extende** o DESIGN.md em vez de neutrar o AutoSaveIndicator.
  Gap real: §2 não cobria status de operação assíncrona. Verde/azul
  são semanticamente corretos; o sistema que estava incompleto.
- A1 mantém Panel no expandido porque o editor com 5+ inputs É uma
  unidade contida (defensável por DESIGN.md §5), não cardwall.
- C1 move `{...listeners}` E `{...attributes}` pro grip — body fica
  só click target. É o que mata o double-activation no Space.
- B1 deleta FormBuilderSidebar.tsx e FormBuilderAddDrawer.tsx (shim
  durante a migração, removidos no Step 9/10 do task).
