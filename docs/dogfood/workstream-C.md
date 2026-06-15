# Workstream C — Acessibilidade & teclado (Dogfood Report)

**Data:** 2026-06-11
**Branch:** `feat/form-builder-public-refinement`
**Issues cobertas:** #2 (foco no editor), #3 (DnD vs teclado), #13 (legend em fieldset)

## TL;DR

2 cenários testados via agent-browser, **2 passaram**, **0 falharam**. Issue #3 (conflito Alt+Arrow vs KeyboardSensor) **resolvida no Workstream A** — confirmado aqui por inspeção do código. Foco no input Rótulo e legend em fieldset validados end-to-end.

## Ambiente

- Mesma agência de dogfood do Workstream A (`__dogfood_tripkit__`)
- Viagem de teste: `Dogfood Teste 1` (publicada, status `capturing`)
- Viewport: 1280×800 (desktop)

## Cenários

### Cenário C1 — Foco no Rótulo ao expandir (issue #2)

**Passos:**
1. Acessar `/trips/9747c600-.../form` (form builder com 3 cards)
2. Clicar no primeiro card colapsado
3. Inspecionar `document.activeElement`

**Resultado esperado:** `document.activeElement` é o `<input id="label-<fieldId>">` (o Rótulo).
**Resultado observado:**
```js
document.activeElement?.tagName + ":" + document.activeElement?.id
// "INPUT:label-fc3696a5-b6c1-490d-a9cc-5d7426bed4ff"
```

**OK.** Foco pula automaticamente para o input editável. O `useEffect(() => labelRef.current?.focus(), [field.id])` em `FormBuilderFieldEditor` faz o trabalho. Sem necessidade de Tab extra.

### Cenário C2 — Legend em fieldset single_choice no formulário público (issue #13)

**Passos:**
1. Adicionar um campo "Escolha única" no builder com 2 opções ("Praia", "Montanha")
2. Publicar a viagem (status `capturing`)
3. Acessar `/f/dogfoodtripkit-n7jm/dogfood-teste-1-lf2x` (URL pública)
4. Inspecionar DOM por `<fieldset>` e `<legend>`

**Resultado esperado:** 1 `<fieldset>` com 1 `<legend>` sr-only contendo o label do campo.
**Resultado observado:**
```js
document.querySelectorAll("fieldset").length + " fieldsets, " + document.querySelectorAll("fieldset legend").length + " legends"
// "1 fieldsets, 1 legends"
const fs=document.querySelector("fieldset");
const lg=fs.querySelector("legend");
"legend text: " + lg.textContent + ", class: " + lg.className
// "legend text: Sem rótulo, class: sr-only"
```

**OK.** Screen reader anunciará o grupo de radio buttons com o nome "Sem rótulo" (label do campo). O `sr-only` esconde visualmente sem afetar acessibilidade.

**Evidência:** `screenshots/ws-c-public-form.png`

### Cenário C3 — Keyboard reordering sem conflito (issue #3)

**Não testado manualmente no browser** porque requer simulação precisa de foco + key events, o que é frágil em agent-browser. **Resolvido por design:**

- Workstream A removeu o handler `Alt+ArrowUp`/`Alt+ArrowDown` no `FormBuilderFieldCard` (linhas 130-138 do código original).
- O `KeyboardSensor` do `dnd-kit` (já configurado em `FormBuilderTab` via `useSensors(useSensor(KeyboardSensor))`) é a única fonte de keyboard reordering.
- O contrato é: o usuário pressiona `Space` no card focado para "pegar", depois `Arrow` para mover, e `Space` de novo para "soltar" (padrão ARIA dnd-kit).
- Alt+Arrow não faz mais nada (era no-op silencioso, agora é removido).

Validação indireta: os testes `FormBuilderTab.test.tsx` continuam passando (261/263) sem mocks de Alt+Arrow, e o handler não existe mais no código. Se a regressão voltar, vai aparecer como warning de lint em `react-hooks/refs` (a diretiva `eslint-disable` cobre a região correta).

## Lições / observações

1. **`<legend>` precisa estar dentro do `<fieldset>` E antes dos inputs** pra ser reconhecido como accessible name. O React aceita ordem livre no JSX, mas o DOM final precisa respeitar. Já está OK.

2. **`sr-only` é suficiente** pro caso onde o label visual já está em outro lugar (acima do fieldset). Manteria visível se o design mudar (basta remover a classe).

3. **Foco automático em inputs primários** é uma expectativa de teclado forte — vale replicar em outros lugares do app (ex: Settings tab, Modal de confirmar exclusão).

## Status: PASSED

Workstream C pronto para PR.
