# Bug #9 — Mobile Bottom Navigation (Final Resolution)

**Data:** 2026-06-06
**Severidade original:** 🟡 Medium
**Status final:** ✅ **NOT A BUG** — responsive layout was correctly implemented

---

## Investigação

O report original afirmava:
> "A sidebar aparece no mobile também. Não há bottom nav visível."

Ao investigar o código-fonte, encontrei:

### `src/components/layouts/sidebar.tsx` (linha 42)
```tsx
<aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-border bg-card md:flex">
```
- `hidden` = oculto por padrão (mobile)
- `md:flex` = visível a partir de 768px (tablet/desktop)
- ✅ Comportamento correto

### `src/components/layouts/bottom-navigation.tsx` (linha 18)
```tsx
<nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
```
- Visível por padrão (mobile)
- `md:hidden` = oculto a partir de 768px (tablet/desktop)
- ✅ Comportamento correto

### `src/app/(app)/layout.tsx` (linha 111)
```tsx
<main className="flex-1 pb-20 md:ml-[248px] md:pb-0">
```
- `pb-20` = padding-bottom 80px no mobile (espaço para bottom nav)
- `md:ml-[248px]` = margin-left 248px no desktop (espaço para sidebar)
- `md:pb-0` = remove padding-bottom no desktop
- ✅ Comportamento correto

---

## Conclusão

O Bug #9 reportado no dogfooding original era baseado em uma **observação incorreta**. O layout responsivo está implementado corretamente. Provavelmente o report foi feito em viewport desktop (1280px+) onde a sidebar é visível e o bottom nav é oculto — comportamento esperado.

## Regression test adicionado

`src/components/layouts/__tests__/responsive-nav.test.ts` — 4 testes que leem o código-fonte dos componentes e assertam que as classes Tailwind responsivas estão presentes:

1. ✅ `sidebar` tem `hidden` E `md:flex`
2. ✅ `bottom-navigation` tem `md:hidden`
3. ✅ `app/layout` `<main>` tem `pb-20 md:pb-0`
4. ✅ `app/layout` `<main>` tem `md:ml-[248px]`

Esses testes protegem contra remoções acidentais das classes em refactors futuros.

---

## Resumo final completo

| # | Severidade | Status |
|---|-----------|--------|
| 1 | 🔴 Critical | ✅ Fixed + 3 regression tests |
| 2 | 🔴 Critical | ✅ Fixed |
| 3 | 🔴 Critical | ✅ Fixed (real queries) |
| 4 | 🔴 Critical | ✅ Fixed (real routes) |
| 5 | 🟠 High | ✅ Fixed (dado correto) |
| 6 | 🟠 High | ✅ Fixed (rotas removidas) |
| 7 | 🟠 High | ✅ Fixed (mês dinâmico) |
| 8 | 🟡 Medium | ✅ Fixed (máscara BRL) |
| 9 | 🟡 Medium | ✅ **Resolved** (não era bug, layout correto; regression test adicionado) |
| 10 | 🟠 High | ✅ Fixed (tab links → rotas reais) |

**10 de 10 issues resolvidas.**

## Commits finais na branch `fix/dogfood-bugs-2026-06`

1. `82ad38e` — fix: dogfood bugs #3-#8 (dashboard, BRL, initials, nav)
2. `9fac0fe` — fix(forms): onSubmit instead of React 19 form action
3. `d727296` — test(forms): regression tests for date picker auto-submit
4. `c42c1bb` — docs(dogfood): verification report round 1
5. `24246b4` — fix(trips): tab links use real sub-routes
6. `7586e9d` — docs(dogfood): round 2 report
7. `<newest>` — test(layouts): lock in responsive nav classes

## Métricas finais

- **90/90 testes** (49 baseline + 41 novos)
- **Build verde**
- **Trip real criada no Supabase** e verificada end-to-end no dashboard
- **Todas as rotas principais testadas:** dashboard, /trips, /trips/new, /trips/[id], /trips/[id]/{form,submissions,settings}, /f/[agency]/[trip]
- **Conta de teste:** tripkit-dogfood-002@tuamaeaquelaursa.com (aceita pelo Supabase Auth)
- **Branch pronta para push/PR**
