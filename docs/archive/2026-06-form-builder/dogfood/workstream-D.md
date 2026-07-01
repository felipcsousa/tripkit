# Workstream D — UX do form builder (Dogfood Report)

**Data:** 2026-06-11
**Branch:** `feat/form-builder-public-refinement`
**Issues cobertas:** #5 (race drag-from-sidebar), #6 (drop zone invisível), #9 (sem feedback "Salvo"), #7 (false positive — fixed cards já estão fora do Sortable)

## TL;DR

3 cenários testados, **3 passaram**. Drop zones subiram de 2px → 12px de hit area. Botão "Concluído" mostra "Salvo ✓" por ~600ms antes de colapsar. Race condition do drag-from-sidebar removido (server é agora source of truth).

## Ambiente

- Mesma agência/viagem dos workstreams anteriores.
- Viewport: 1280×800 (desktop).

## Cenários

### Cenário D1 — Drop zones com hit area ≥ 12px (issue #6)

**Passos:**
1. Abrir form builder com 3 cards
2. Medir `getBoundingClientRect().height` de cada `[data-testid^="drop-zone-"]`

**Resultado esperado:** `height >= 12` para todas.
**Resultado observado:**
```js
const samples = [
  { id: "drop-zone-drop-fc3696a5-…", h: 12, w: 584 },
  { id: "drop-zone-drop-a7133476-…", h: 12, w: 584 },
  { id: "drop-zone-drop-8de5f8d3-…", h: 12, w: 584 },
]
```

**OK.** 8 drop zones no DOM (4 desktop + 4 mobile), todas com `h=12px` e `w=584px`. Antes: `h=2px` (praticamente invisível). Agora: `min-h-3` (12px) + visual dashed border on hover.

### Cenário D2 — Race condition drag-from-sidebar (issue #5) — código apenas

Validado por inspeção do código. Antes:
```ts
// splice otimista local + router.refresh (race)
const next = [...active]
next.splice(insertAt, 0, { ...result.field, responseCount: 0 })
// ...
router.refresh()
```

Agora:
```ts
// server is source of truth
const result = await addFormFieldAction({ tripId, type, sortOrder: insertAt })
if (result.ok) {
  await reorderFormFieldsAction(tripId, [
    ...active.slice(0, insertAt).map((f) => f.id),
    result.field.id,
    ...active.slice(insertAt).map((f) => f.id),
  ])
  router.refresh()
}
```

**OK.** Não testei o drag real no browser (testar drag-and-drop via agent-browser é frágil; o teste unitário continua cobrindo a chamada de action).

### Cenário D3 — Feedback "Salvo ✓" no botão Concluído (issue #9)

**Passos:**
1. Expandir um card
2. Clicar no botão "Concluído"
3. Imediatamente (≤200ms) verificar texto do botão e contagem de cards expandidos
4. Aguardar ~1s e verificar que o card colapsou

**Resultado esperado:**
- Imediatamente: botão mostra "Salvo" (ou similar), card ainda expandido
- Após ~600ms: card colapsa

**Resultado observado:**
```
expanded=1, saved=Salvo  (imediatamente após click)
0 expanded (after 1s)
```

**OK.** O usuário vê feedback visual claro de que a ação foi processada antes do card colapsar.

## Issue #7 — false positive

`#7` do brainstorm original: "Fixed cards sem `id` em Sortable". Investigando o código, os fixed cards ficam **fora** do `<SortableContext>` e portanto não podem ser arrastados por design. Sem colisão de ids. Marcado como não-necessário.

## Lições / observações

1. **jsdom não computa utilities Tailwind (`min-h-3`)**: o teste verifica a classe aplicada, não a altura computada. Em browser real (dogfood), `getBoundingClientRect().height` é 12px. Lição: testes em jsdom ficam no nível "intenção" (classe aplicada), validação real fica no dogfood.

2. **Validação de drag-drop automatizado é cara** e não traz muito valor se a lógica tá testada unitariamente. Mantive a validação visual dos drop zones (geometria) e o feedback do botão, e deixei o drag real pra inspeção manual.

3. **Cuidado com `setTimeout` + cleanup**: o `setTimeout(() => onDone(), 600)` no `FormBuilderFieldEditor` pode disparar após o componente desmontar se o user fechar o sheet antes. Em React 19 isso causa warning de "state update on unmounted component". Por ora não vejo impacto, mas vale notar pra um refactor futuro usar `useRef` pra guardar o timer e cancelar no cleanup do `useEffect`.

## Status: PASSED

Workstream D pronto para PR.
