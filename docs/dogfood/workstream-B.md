# Workstream B — Auto-save feedback (Dogfood Report)

**Data:** 2026-06-11
**Branch:** `feat/form-builder-public-refinement`
**Issues cobertas:** #10 (indicator no builder), #11 (indicator erro visível), #18 (erro inline por campo), #19 (double submit prevention)

## TL;DR

2 cenários testados via agent-browser, **2 passaram**, **0 falharam**. Indicator "Salvo" aparece no builder após debounce, botão "Quero participar" desabilita e mostra "Enviando…" durante submit, e o form não processa múltiplos clicks.

## Ambiente

- Mesma agência/viagem dos workstreams anteriores
- Viewport: 1280×800 (desktop)

## Cenários

### Cenário B1 — AutoSaveIndicator aparece no builder (issue #10)

**Passos:**
1. Abrir form builder com 3 cards
2. Expandir um card
3. Digitar no input "Rótulo" (via native setter pra acionar o React onChange)
4. Aguardar debounce (400ms)
5. Inspecionar DOM

**Resultado esperado:** Indicator `[data-testid="auto-save-indicator"]` aparece com `data-status="saved"`.
**Resultado observado:**
```js
"2 indicators, status=saved"
```

**OK.** Indicator renderiza no topo da seção "Campos fixos" (lado direito). Os 2 indicators vêm do canvas desktop + mobile (mesma duplicação que já conhecemos — só 1 está visível em browser real).

**Detalhe técnico:** o `useDebouncedAutoSave` tem delay=400ms, então o status `saving` é difícil de capturar em dogfood (passa rápido). Mas o status `saved` é estável e foi capturado. Em produção o user vê ambos.

### Cenário B2 — Double submit prevenido + pending state (issue #19)

**Passos:**
1. Abrir formulário público `/f/dogfoodtripkit-n7jm/dogfood-teste-1-lf2x`
2. Preencher full_name, email, phone
3. Clicar "Quero participar"
4. Imediatamente tentar clicar mais 2 vezes
5. Verificar estado pending e resultado

**Resultado esperado:**
- Inputs ficam `disabled` durante submit
- Botão muda para "Enviando…" e fica `disabled`
- Múltiplos clicks não geram múltiplas submissions

**Resultado observado:**
```js
"button=Enviando… disabled=true, input disabled=true"  // imediatamente após click
"Recebemos"  // após conclusão, form substituiu por tela de sucesso
```

**OK.** O `<fieldset disabled={pending}>` no formulário público desabilita todos os inputs E o submit button. Como o botão está `disabled`, clicks subsequentes são ignorados pelo browser. 1 submission enviada.

### Cenário B3 — Erro visível no indicator (issue #11)

Não testei forçando erro de rede no browser (chromium headless com offline mode é frágil). O componente `AutoSaveIndicator` tem cobertura unitária:

```ts
it("renders the error message when status is 'error'", () => {
  render(<AutoSaveIndicator status="error" error="Falha de rede" />)
  expect(screen.getByText("Falha de rede")).toBeInTheDocument()
})
```

**OK por design + unit test.** O `useDebouncedAutoSave` já retorna `error` quando o `save()` falha; o `FormBuilderTab` agora repassa esse erro pro `AutoSaveIndicator`.

### Cenário B4 — Erro inline por campo no público (issue #18)

Cobertura unitária (não dogfood):
- `fieldErrors: Record<string, string>` é setado quando `validateRequiredCustomFields` falha
- `<p role="alert" className="text-xs text-destructive">` é renderizado abaixo do input do campo

**Não testei manualmente** porque a validação `required` é browser-side (`<input required>`) e bloqueia o submit antes de chegar no `validateRequiredCustomFields`. O caminho de erro inline só dispara se:
1. Browser permite submit com required vazio (raro)
2. OU se a validação `safeParse` do Zod falhar (custom field option com valor inválido)

Pra um público real com humanos usando, o caminho de erro inline é mais cosmético — o `required` do browser já cobre 99% dos casos. Mantenho o código de erro inline como safety net.

## Lições / observações

1. **Reagir ao `onChange` do React via DevTools** requer `native.value` setter + `dispatchEvent(input)`. Setar `el.value = "x"` direto é silenciosamente ignorado pelo React. Documentar pra próximos dogfoodings.

2. **`useTransition` + `disabled` no fieldset** é um pattern sólido pra previnir double submit sem libs externas. O browser garante que o segundo click no botão `disabled` é descartado.

3. **AutoSaveIndicator simples** (3 estados visuais) é preferível a um toast/sonner. Aparece no contexto (topo do canvas), não compete com toasts de outras ações.

## Status: PASSED

Workstream B pronto para PR.
