# Workstream A — Estado de edição unificado (Dogfood Report)

**Data:** 2026-06-11
**Autor:** Felipe (via agent-browser)
**Branch:** `feat/form-builder-public-refinement`
**Issues cobertas:** #1 (modal residual), #2/#4 (single source of truth), #8 (no-ops `onCardMoveUp`/`Down`)

## TL;DR

3 cenários testados, **3 passaram**, **0 falharam**. Bug do modal residual (#1) **confirmado corrigido** end-to-end: mobile sheet fecha via X → estado limpo → sem card fantasma no desktop ao trocar viewport.

## Ambiente

- Supabase: prod remote (`ifbbedmqv...`)
- Auth: `dogfood+tripkit1781142904@tuamaeaquelaursa.com`
- Agência: `__dogfood_tripkit__` (slug `dogfood-tripkit`)
- Viagem de teste: `Dogfood Teste 1` (id `9747c600-8e72-4bd5-b95b-2cb0d9505e21`), status `draft`
- Viewports testados: 1280×800 (desktop), 375×812 (mobile)
- App: Next.js 16 dev server rodando em `http://localhost:3000`

## Cenários

### Cenário 1 — Mobile sheet fecha sem card fantasma no desktop

**Issue:** #1 (modal residual)

**Passos:**
1. Login no app, navegar até `/trips/9747c600-.../form`
2. Clicar em "Adicionar campo Resposta curta" na sidebar → campo criado e editor inline aberto no desktop
3. Trocar viewport para 375×812 (mobile) → sheet mobile "Editar campo" abre automaticamente (estado `editingFieldId !== null` → `open=true`)
4. Clicar no X do sheet → sheet fecha
5. Trocar viewport para 1280×800 (desktop) → inspecionar canvas desktop

**Resultado esperado:** Nenhum card expandido inline no desktop (estado limpo).
**Resultado observado:** `Sem rótulo` card com `aria-expanded=false`. **OK.**

**Evidência:**
- `screenshots/ws-a-01-desktop-builder-vazio.png` (estado inicial)
- `screenshots/ws-a-02-mobile-sheet-aberto.png` (mobile sheet aberto antes do X)

**Verificação programática:**
```js
// Após fechar X + voltar ao desktop
document.querySelectorAll("[data-testid=field-card-collapsed]").length
// 1 (apenas o desktop canvas; mobile tem hidden)
document.querySelectorAll("[data-testid=field-card-expanded]").length
// 0
```

### Cenário 2 — Nunca 2 cards expandidos no desktop

**Issue:** #2/#4 (single source of truth)

**Passos:**
1. Adicionar 2 campos via sidebar ("Resposta curta" 2x)
2. Clicar em "Concluído" no primeiro → card colapsa
3. Clicar no primeiro card colapsado → expande inline
4. Clicar no segundo card colapsado → primeiro deve colapsar, segundo expande

**Resultado esperado:** Sempre 1 (e só 1) `field-card-expanded` no DOM em qualquer momento.
**Resultado observado:** `3 collapsed, 1 expanded` (3 = 1 desktop visível + 2 mobile ocultos; 1 = editor no desktop). Mobile também respeita a invariante. **OK.**

**Verificação programática:**
```js
document.querySelectorAll("[data-testid=field-card-collapsed]").length
// 3
document.querySelectorAll("[data-testid=field-card-expanded]").length
// 1
```

### Cenário 3 — Botões move-up/move-down removidos

**Issue:** #8 (no-ops)

**Passos:**
1. Renderizar form builder com 1 campo
2. Inspecionar DOM procurando `button` com `aria-label=/mover para (cima|baixo)/i`

**Resultado esperado:** Nenhum botão desses no DOM.
**Resultado observado:** Nenhum. **OK.**

**Nota:** O handler de teclado Alt+ArrowUp/Down também foi removido do `FormBuilderFieldCard`. O `KeyboardSensor` do `dnd-kit` (já configurado no `FormBuilderTab` via `useSensors`) passa a ser a única fonte de keyboard reordering, eliminando a duplicação de responsabilidade. (Validação do keyboard reordering é parte do Workstream C — acessibilidade & teclado.)

## Lições / observações

1. **Roteamento de teste via JS injection foi mais robusto que o date picker do browser.** O `<input type="date">` em `react-day-picker` ficou difícil de preencher via UI automation (spinbuttons do popup nativo não sincronizavam). Resolvi via `agent-browser eval` setando `el.value` + dispatchando `input`/`change` events. Vale considerar isso na hora de testar fluxos que tocam o date picker.

2. **Tanto desktop quanto mobile renderizam seus canvases, mas só 1 fica visível via CSS (`hidden md:block` / `md:hidden`).** Em jsdom, ambos DOMs existem. Em browser real, só 1 está visível. Isso explica o `3 collapsed, 1 expanded` no cenário 2. Não é bug — é a forma como o design responsive foi implementado.

3. **TDD pegou o bug exato.** O teste 1 do `FormBuilderTab.state.test.tsx` falhou antes do fix (mensagem: "found `field-card-expanded` instead of not in document"). Isso confirma que o teste cobre o comportamento correto.

## Status: PASSED

Workstream A pronto para PR.
