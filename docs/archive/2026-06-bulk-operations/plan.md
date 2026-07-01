# Plano: Bulk Operations na SubmissionsTab (F — R2)

## Resumo (≤120 palavras)

Adicionar multi-select na `SubmissionsTab` (`src/views/trips/manage/submissions/SubmissionsTab.tsx:65-69` hoje só tem `useState` local) e uma action bar inferior que chama o `bulkUpdateSubmissionStatusAction` já existente (`src/domains/leads/actions.ts:274-358`) sobre o RPC atômico `bulk_transition_submission_status` (`supabase/migrations/20260625120000`). O backend está 100% pronto (RPC + schema + action + 7 testes verdes) — só falta a UI. Reduz cliques por transição de ~3 para ≤1.2 (mediana) para leads em lote, destrava `pending_followup` (Engineer vetou nesta entrega por semântica de produto indefinida) e abre caminho para "bulk tag" / "bulk export".

## Não-objetivos

- Sem migração, sem RPC novo, sem schema novo, sem `dynamic` forçado, sem `searchParams` SSR, sem `next/dynamic`.
- Sem ativar `pending_followup` no enum (semântica indefinida — `STATUS_EXTRAS["pending_followup"]` precisa decisão de produto antes; H do discovery R2 vetado pelo Eng).
- Sem mover filtros existentes (`statusFilter`, `sourceFilter`, `query`) para URL — coexistem nesta entrega.
- Sem bulk export CSV/PDF; sem bulk delete; sem tag em lote.
- Sem implementar o handshake `?submission=` do Customer 360 (G do discovery R2) — história separada.
- Sem implementar form builder preview-as-traveler (B da R1).
- Sem `feature_<slug>_used` telemetria (LGPD/consent vetado); `console.info` 30d cobre medição primária.

## Premissas (status pós-R2)

- **P1.** `bulkUpdateSubmissionStatusAction` (`leads/actions.ts:274-358`) chama `selectBulkSubmissionRows`, checa agência única e delega à RPC atômica + insere audit row na mesma transação. Cobertura: 7 testes verdes em `__tests__/actions-bulk.test.ts:59-253`.
- **P2.** `invalidateCustomerAffectedPaths({tripId})` já disparado em `actions.ts:354` pós-mutate. Invalidação de cache tags correta — não precisamos de tag nova, mas verificar se rotas `/travelers/[id]` que mostrem contagens são atingidas.
- **P3.** `SubmissionsTab.tsx` é `"use client"` desde o início desta feature (a página RSC que o hospeda é uma `server-rendered shell` com `SubmissionsTab` como `client island`; a página em si já era client-side antes desta feature — não introduzimos `dynamic = "force-dynamic"`). Action invocations no client via `useTransition` é padrão em `actions.ts` callers.
- **P4.** Decisão de UI: select-all "**visíveis**" (subset do memo `filtered`), não "todos do trip" nem "todos os filtrados sem paginação". Em >200 ids: exibir alerta "limite excedido; selecione menos" + botão "limpar seleção".
- **P5.** Action bar em `md:` (desktop) é inline sticky (não flutuante); em mobile é `<Sheet>` bottom-sheet com `SafeArea`-inset (padrão `receivables-list.tsx:60-77`).
- **P6.** A11y: `role="region"` + `aria-label="Ações em massa"` na barra; feedback de sucesso/erro é apresentado via `feedback.ts` (toast wrapper sanitizado), não via uma `aria-live` region dentro da barra — para evitar interrupção do leitor de tela em ações curtas. Mobile touch targets ≥ 44px; inputs do sub-form (`closed_value_cents` / `loss_reason`) são wrappeados em `<label>` com `min-h-11 min-w-11 md:min-h-9 md:min-w-9`.
- **P7.** Não criar primitiva nova em `src/components/ui/` — manter local em `src/components/trips/submissions-bulk-action-bar.tsx` e `src/components/trips/submissions-bulk-action-bar-mobile.tsx` (cabeçalho/SSR-friendly via Sheet). YAGNI até 2º caller.

## Histórias

### H1 — Multi-select state + checkbox no `<SubmissionRow>`

- **Como** Sandra, agente sênior, **quero** clicar checkbox no card de cada interessado, **para** acumular uma seleção que será enviada em lote.
- **Critérios (Given/When/Then, mensuráveis).**
  - Given `SubmissionsTab` carregada com 10 interessados, when clico na checkbox do card "Maria", then `aria-checked` vira `true` e contador `1` aparece no header da action bar.
  - Given 3 cards selecionados, when clico "Selecionar todos visíveis", then 3 + (visíveis sem filtro) ficam `aria-checked=true`. Quando filtros mudam, "selecionados" mantém apenas os ainda visíveis.
  - Given seleção `>200`, then botão "Marcar contacted" exibe tooltip "Limite excedido; selecione até 200" e `aria-disabled="true"` (não clickável).
- **Arquivos.** `src/views/trips/manage/submissions/SubmissionsTab.tsx` (`selectedIds: Set<string>` + `setSelectedIds`); `src/components/trips/submission-row.tsx` (checkbox `aria-label="Selecionar <nome>"`); `src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx` (≥ 3 testes novos).
- **Testes a escrever antes (RED).**
  - `toggles a single submission selection via checkbox`
  - `select-all adds every visible submission to selection`
  - `changing filters prunes selection to visible only`
  - `selection over 200 shows aria-disabled tooltip`
- **Risco | mitigação.** Checkbox precisa conviver com `onOpen(submission.id)` (drawer abrir) sem disparar ao clicar no checkbox → `event.stopPropagation()` no checkbox; manter `role="row"` no card.
- **Definition of Done.** Testes verdes + lint + accessibility axe pass.

### H2 — `<SubmissionsBulkActionBar>` (desktop inline + mobile Sheet) + integração com a action

- **Como** Sandra, **quero** barra inferior com botões para transições em massa, **para** enviar o lote ao backend em 1 clique.
- **Critérios.**
  - Renderiza quando `selectedIds.size > 0`. Mostra `{N} selecionados`, 4 botões de status (`contacted`, `negotiating`, `won`, `lost`), botão "limpar".
  - Botões chamam `bulkUpdateSubmissionStatusAction({tripId, toStatus, submissionIds: Array.from(selectedIds), metadata: {}})` dentro de `useTransition`.
  - Em sucesso: `setSelectedIds(new Set())` + `router.refresh()` + wrapper `feedback.showSuccess("X leads movidos para Y")` + foco volta para "limpar".
  - Em erro técnico (sanitizado pelo `feedback.ts`): mantém seleção e exibe botão "tentar novamente".
  - Em `?won` ou `?lost` exige `STATUS_EXTRAS[status]` (validação server-side via `validateStatusMetadata`); UI exibe sub-form inline só quando aplicável (`loss_reason` para `lost`).
- **Arquivos.** `src/components/trips/submissions-bulk-action-bar.tsx` (novo, ≤ 120 linhas, padrão `FixedBar` desktop); `src/components/trips/submissions-bulk-action-bar-mobile.tsx` (novo, ≤ 80 linhas, padrão `<Sheet>` bottom); ambos usam `useTransition`.
- **Testes a escrever antes (RED).**
  - `renders 0 selection counter when selection empty`
  - `calls bulkUpdateSubmissionStatusAction with selectedIds on status click`
  - `shows success feedback and clears selection after success`
  - `falls back to retry button on error`
  - `mobile variant uses Sheet (axe a11y)`
- **Risco | mitigação.** Server-action validation rejeita metadata inválida (e.g. `?lost` sem `loss_reason`); UI precisa capturar `ActionState.error` retornado. Wrapper `feedback.ts` já tem `showError` sanitizado — não exibir `error.message`.
- **Definition of Done.** Selection flow de desktop + mobile + 4 status + erro/loading; testes verdes + lint.

### H3 — Telemetria mínima via `console.info` (medição primária)

- **Como** time, **quero** contar quantas bulk transitions acontecem, **para** validar que a métrica primária (`≥40% em lote ≥2`) está subindo.
- **Critérios.**
  - A `bulkUpdateSubmissionStatusAction` emite, no caminho de sucesso (após RPC atômica e antes de `invalidateCustomerAffectedPaths`), UMA string `console.info` no formato `[tripkit.metrics.bulk] <JSON.stringify(payload)>` onde payload inclui `ts`, `count`, `toStatus`, `tripId`, `agencyId`. Justificativa: `console.info(prefix, obj)` usaria `util.inspect` para formatar `obj` — single-quoted strings, unquoted keys — quebrando o `JSON.parse` no agregador.
  - O emit é feito pelo helper `emitBulkMetric(payload)` em `src/domains/leads/metrics.ts` para garantir contrato único entre action e agregador. Constante `BULK_METRIC_PREFIX = "[tripkit.metrics.bulk] "` exportada pelo mesmo módulo e re-importada pelo agregador (zero drift).
  - O agregador `scripts/aggregate-bulk-transitions.mjs` lê stdin, filtra linhas pelo prefixo, parseia o JSON, filtra por `ts >= Date.now() - windowDays * 86400000`, e imprime `{ total, lote_count, lote_pct, by_status, window_days }`.
  - `--days` aceita inteiros positivos (qualquer valor inválido cai para default 30).
- **Arquivos.** `src/domains/leads/metrics.ts` (novo, helper + constante); `src/domains/leads/actions.ts` (call site); `scripts/aggregate-bulk-transitions.mjs` (novo); `src/domains/leads/__tests__/actions-bulk.test.ts` (2 testes, mock `emitBulkMetric`).
- **Risco | mitigação.** `console.info` é ruidoso em produção — aceitar como custo (LGPD-safe: payload não tem PII). Telemetria cheia fica bloqueada até existir base legal + decisão de provedor.
- **Definition of Done.** Métrica rodando sem precisar de provider analytics; LGPD-safe (sem PII).

### H4 — Testes de integração + accessibility axe + dogfood manual

- **Como** time, **quero** cobertura de testes que detecta regressão de regressão futura, **para** não perdermos a feature em refator.
- **Critérios.**
  - Testes E2E-like no `SubmissionsTab.interactions.test.tsx`: fluxo completo `selecionar 3 → bulk contacted → success → refresh dispara → cards mostram novo status`.
  - Snapshot test do `<SubmissionsBulkActionBar>` em 3 estados: vazio, com 1, com 5; mobile (375px viewport) e desktop (1280px).
  - Axe a11y (`vitest-axe`): cada estado passa com `0 violations`.
  - Dogfood script em `.dogfood/sessions/bulk-transitions/` (relatório `.md` + screenshots 3 estados).
- **Arquivos.** `__tests__/SubmissionsTab.interactions.test.tsx` (+ 4 testes); `__tests__/submissions-bulk-action-bar.test.tsx` (snapshot + axe, novo); `.dogfood/sessions/bulk-transitions/report.md` (novo).
- **Testes a escrever antes (RED).**
  - integration test selecting 3 and bulk-transitioning
  - snapshot empty / single / multiple on desktop and mobile
  - axe a11y no critical violations per state
- **Definition of Done.** Cobertura ≥ 75% l/s/f, ≥ 70% b na área tocada; axe sem violations; dogfood verde.

## Ordem proposta

**H1 → H2 → H3 → H4.** Sequencial porque H2 consome state de H1; H3 é instrumentation lateral (não bloqueia); H4 fecha o ciclo.

Branches:
- `feature/submissions-bulk-h1-multiselect`
- `feature/submissions-bulk-h2-action-bar`
- `feature/submissions-bulk-h3-metric`
- `feature/submissions-bulk-h4-tests-dogfood`

Cada branch abre PR próprio com seu DoD. Após merge de H1+H2+H3, H4 cobre retroativamente.

## Critérios globais de Done

- [ ] `npm run check` (lint + typecheck + tests) verde.
- [ ] `npm run test:coverage` ≥ 75% l/s/f, ≥ 70% b na área tocada (incluindo `submissions-tab.interactions.test.tsx`).
- [ ] Axe a11y sem violations (mobile + desktop, 3 estados).
- [ ] PR review aprovado por backend/RLS (H2 — segurança do input vindo do client) + design/UX (H1, H2, mobile pattern).
- [ ] CHANGELOG atualizado com entrada `2026-07-XX-bulk-transitions.md`.
- [ ] `scripts/aggregate-bulk-transitions.mjs` rodável: `printf '[tripkit.metrics.bulk] {...}\n' | node scripts/aggregate-bulk-transitions.mjs` produz JSON com `{total, lote_count, lote_pct, by_status, window_days}`.
- [ ] Dogfood manual com pelo menos 1 sessão real (3 transições bulk registradas) — relatório em `.dogfood/sessions/bulk-transitions/report.md`.
- [ ] Nenhuma `feature_<slug>_used` introduzida.
- [ ] Sem TODO novo sem ticket.
- [ ] Sem regressão em `smoke:rls` (RLS em `payment_installments`+`trip_submissions` inalterada).

## Riscos & gatilhos de aborto

- **Backend dormindo falha em staging** (RPC `bulk_transition_submission_status` retorna erro intermitente): bloquear, abrir investigação da migration que define o RPC em separado.
- **UX de Sheet mobile confunde com o bottom-nav AGENTS.md §"Mobile UX"** ("nunca empilhar 2 fixed elements"): se bar mobile conflitar, voltar para inline no desktop E bar flutuante no mobile acima do bottom-nav com offset `bottom-16`.
- **`feedback.ts` não sanitiza novo erro do action**: se mensagem vazar `error.message`, bloquear merge até `bulkUpdateSubmissionStatusAction` retornar string estática.
- **`pending_followup` precisa entrar antes da próxima release**: se negócio pressionar, abrir história à parte (Drift: H do discovery R2). Fora deste PR.
- **Multi-agency invariant violado em ação futura**: `bulkUpdateSubmissionStatusAction` faz `throw Error` se `agencies.size !== 1` após o pre-flight check. Não capturar com `try/catch` ao redor da chamada do `emitBulkMetric` — o fail-loud é desejado. Caso uma exceção escape do wrapper `runAction`, viraria `GENERIC_ERROR` e a métrica não seria emitida — acceptable degradation.
