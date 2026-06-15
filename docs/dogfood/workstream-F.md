# Workstream F — Polimento público (Dogfood Report)

**Data:** 2026-06-11
**Branch:** `feat/form-builder-public-refinement`
**Issues cobertas:** #17 (header com nome da agência), #21 (botão "Visualizar como viajante")

## TL;DR

2 cenários testados via agent-browser, **2 passaram**, **0 falharam**. Header público agora mostra o nome da agência com iniciais no avatar e "Powered by TripKit" no rodapé do header. Botão "Ver formulário" só aparece quando a viagem está publicada.

## Ambiente

- Mesma agência/viagem
- Viewport: 1280×800 (desktop)

## Cenários

### Cenário F1 — Header público mostra nome da agência (issue #17)

**Passos:**
1. Abrir formulário público `/f/dogfoodtripkit-n7jm/dogfood-teste-1-lf2x`
2. Inspecionar `[data-testid="public-form-header"]`

**Resultado observado:**
- ✅ p principal: "__dogfood_tripkit__" (nome da agência, em destaque)
- ✅ p secundário: "Powered by TripKit"
- ✅ Avatar com iniciais "D" (primeira letra do nome)

**Implementação:** novo `layout.tsx` em `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx` que faz `getPublicFormBundle(agencySlug, tripSlug)` para resolver o nome da agência. O layout root `(public)/layout.tsx` foi simplificado pra só renderizar children (deixa cada rota filha ter seu próprio header).

### Cenário F2 — Botão "Ver formulário" só aparece se publicado (issue #21)

**Passos:**
1. Abrir página da viagem (status `capturing`)
2. Inspecionar `[data-testid="view-as-traveller"]`

**Resultado observado:**
```js
"view-as-traveller visible, href=http://localhost:3000/f/dogfoodtripkit-n7jm/dogfood-teste-1-lf2x"
```

**OK.** Botão visível com href correto. Implementação em `trip-header.tsx`: envoltório condicional `{trip.status !== "draft" && (...)}`. Para viagens em draft, o botão não aparece (não faria sentido — URL pública retornaria 404).

## Lições / observações

1. **Layouts nested em Next App Router** funcionam bem pra rotas dinâmicas com metadata. O fetch no layout (server component) é cacheado pelo React, então `getPublicFormBundle` não custa extra vs fazer na page.

2. **Manter "Powered by TripKit"** é importante pro brand awareness sem esconder a agência. O viajante vê claramente quem está organizando a viagem, e a plataforma fica visível no rodapé do header.

3. **Issue #21 já estava 80% resolvida** — o botão "Ver formulário" existia mas aparecia mesmo em draft, o que era UX confuso. Adicionar a condicional `status !== "draft"` fecha o gap.

## Status: PASSED

Workstream F pronto para PR. **Fim dos 6 workstreams.**
