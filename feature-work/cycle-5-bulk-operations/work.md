# Work — `cycle-5-bulk-operations`

> Pipeline `0.Pré-condições → Fase 7` para escolher e implementar a próxima feature
> de maior valor. Pasta: `feature-work/cycle-5-bulk-operations/`.
> Status atual: Fase 1 — Análise.

## Premissas

- Nada inventado. Sem feature pré-fixada pelo usuário → Proponho-você-primeiro.
- Autonomia total confirmada: posso instalar deps, rodar testes, criar branches e fazer commits locais.
- Estado da codebase verificado por leitura de código em 2026-06-30 (commit `main` @ `e17b01e`).
- Análise estática (rotas, domínios, schemas, migrations) — runtime do app não foi rodado nesta passagem.
- Design review de 2026-06-27 é referência, mas foi escrito antes de várias correções. Estado atual é o que está no `git log`.

---

## Fase 1 — Análise

### 1.1 Linguagens, frameworks, versões

| Camada | Stack | Versão |
|---|---|---|
| Framework | Next.js (App Router) | `16.2.6` |
| UI | React | `19.2.4` |
| Linguagem | TypeScript (strict) | `^5` |
| Banco / Auth | Supabase (Postgres + RLS + Auth + RPCs) | `@supabase/ssr ^0.10.3`, `@supabase/supabase-js ^2.106.2` |
| Estilo | Tailwind CSS + shadcn/ui (`@base-ui/react`, `clsx`, `tailwind-merge`, `class-variance-authority`) | Tailwind `^4`, `motion ^12.42.0`, `tw-animate-css ^1.4.0` |
| Validação | Zod (`.max()` antes de `.regex()`) | `^4.4.3` |
| Drag-and-drop | `@dnd-kit/core` + `sortable` + `utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` |
| Toast | `sonner` | `^2.0.7` |
| Cor | `react-colorful` | `^5.7.0` |
| Ícones | `lucide-react` | `^1.17.0` |
| Testes | Vitest + Testing Library + `@vitest/coverage-v8` | `vitest ^4.1.8`, `jsdom ^29.1.1`, `vitest-axe ^0.1.0` |
| Lint | ESLint + `eslint-config-next` | `^9` / `16.2.6` |
| Runtime | Node `>=20` (CI: `20.x`) | — |

### 1.2 Árvore (3 níveis, 1 linha por pasta)

```
tripkit/
├── app/                   Next App Router
│   ├── (auth)/            login + signup (server actions)
│   ├── (app)/             área autenticada da agência
│   │   ├── dashboard/     visão geral + onboarding
│   │   ├── trips/         lista, criar e detalhe (tabs Resumo/Detalhes/Form/Interessados)
│   │   ├── travelers/     diretório de clientes (360)
│   │   ├── receivables/   recebíveis do mês
│   │   ├── recebimentos/  redirect → /receivables (compat)
│   │   ├── grupos/        redirect → /trips (compat)
│   │   ├── configuracoes/ redirect → /settings/agency (compat)
│   │   ├── settings/      personalização da agência
│   │   └── api/           rotas HTTP mínimas (submissions, travelers)
│   ├── (public)/          formulário público por agência/viagem (sem auth)
│   └── page.tsx           raiz: redirect se logado, AnonymousHome se não
├── src/
│   ├── domains/           regras de negócio em domínios isolados
│   │   ├── agencies/      branding, membros, storage
│   │   ├── trips/         trip_groups, formulários, serviços
│   │   ├── leads/         submissões, pipeline, status
│   │   ├── travelers/     diretório de clientes, 360
│   │   ├── payments/      parcelas, KPIs, recebíveis
│   │   ├── dashboard/     agregados para a home
│   │   └── _shared/       cross-cutting (auth, agency, errors)
│   ├── components/        UI primitives (ui/), layouts, e composição por área
│   ├── views/             client-side screen composition (trips, travelers, landing)
│   ├── lib/               cross-cutting utilities apenas (brl, format, utils) — sem regras de produto
│   ├── integrations/supabase/  clientes Supabase + tipos gerados
│   ├── hooks/             hooks client-side compartilhados
│   └── assets/            assets estáticos
├── supabase/migrations/   22 migrations SQL (sempre commit antes de push)
├── docs/                  design system, audits, plans, dogfood
│   ├── plans/             design docs por feature
│   ├── dogfood/           relatórios de uso real
│   └── design.md          design system lockado (cycle 2)
├── scripts/               smoke-tests e checagens de RLS fora do `npm test`
├── .dogfood/              credenciais + screenshots de dogfood real
├── .worktrees/            worktrees paralelos
└── .github/               CI/workflows e actions composta
```

### 1.3 Entry points e como invocar

| Tipo | Comando | Para quê |
|---|---|---|
| Dev server | `npm run dev` | `next dev` em `http://localhost:3000` |
| Build | `npm run build` | produção com typecheck (`PORT=3000`) |
| Start | `npm run start` | serve o build (Honra `process.env.PORT`) |
| Quality gate | `npm run check` | `lint && typecheck && test` (sem coverage, < 1 min) |
| Quality gate estrito | `npm run test:coverage` | Vitest com `v8` e thresholds (≥ 75% l/s/f, ≥ 70% b) |
| Smoke payments | `npm run smoke:payments` | exige `SMOKE_ENV=staging|local` + service role |
| Smoke RLS | `npm run smoke:rls` | auditoria de policies RLS |
| Migrations | `supabase db push` | após commit do `.sql` em `supabase/migrations/` |

Entry HTTP principais: `/` (landing), `/(auth)/login`, `/(app)/dashboard`, `/(app)/trips/[id]/{,form,submissions,settings}`, `/(app)/travelers[/[id]]`, `/(app)/receivables`, `/(app)/settings/agency`, `/(public)/f/[agency]/[trip]`, `/api/submissions`, `/api/travelers`.

### 1.4 Stack de testes

- Vitest + Testing Library + `@vitest/coverage-v8`. Config em `vitest.config.mts`, setup em `vitest.setup.ts` (mocks `ResizeObserver`, `matchMedia`, `IntersectionObserver`, env Supabase placeholder). Suíte: `npm run test` (single run) ou `npm run test:watch`. Thresholds CI: linhas/statements/funções ≥ 75%, branches ≥ 70%.
- Aliases: `@` → `src`; `server-only` → `vitest.setup.ts` (para resolver imports em testes).
- Cobertura exclui: `src/components/ui/**`, `*.test.tsx`, `__tests__/**`, `index.ts`, configs.
- Tipos de teste já escritos: domínio (unit), actions (mock Supabase), API routes, componentes (render+interaction), a11y (`vitest-axe`), segurança (ReDoS/ReDoS-facing), loading skeletons.
- Não há testes E2E (Playwright/Cypress). Dogfood manual via `agent-browser` registrado em `.dogfood/session-N/report.md`.

### 1.5 Lint/format

- ESLint flat config (`eslint.config.mjs`) usando `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`. Ignora `.next/**`, `out/**`, `build/**`, `coverage/**`, `.github/actions/**`, `.worktrees/**`.
- Prettier não está configurado explicitamente (formatação vem do Tailwind + ESLint).
- TypeScript `strict`: `tsc --noEmit` em `npm run typecheck`.

### 1.6 Convenções detectadas

- **Língua do produto/comentários**: PT-BR nas microcopys, headings, descrição, comentários quando em produto. Auth tinha PT sem acentos (não verificado se já foi corrigido nesta versão — `actions.ts` precisa ser checado).
- **Pastas/arquivos**: kebab-case em routes (`/trips/new`), PascalCase em componentes (`TripSummary.tsx`), camelCase em funções/variáveis, snake_case em colunas SQL.
- **Domínios**: anatomy lockada — `index.ts`, `actions.ts`, `repositories/`, `services/`, `schemas/`, `queryKeys.ts` (quando aplicável). Cada domínio importa só pela superfície pública (`@/domains/<name>` ou `/actions` ou `/server`).
- **View-models + adapters**: componentes visuais de entidades recebem view-model adaptado (não row cru). Ex.: `src/components/trips/trip-summary-adapters.ts`, `customer-summary-adapters.ts`.
- **Supabase em domínio**: `import "server-only"` no topo de `repositories/` e `services/` que tocam DB; único lugar com `supabase-js` direto.
- **Server actions**: erros retornam string estática e localizada; raw `error.message` nunca vaza.
- **Zod**: `.max()` sempre antes de `.regex()`. Validação na borda.
- **Migrations**: arquivo SQL em `supabase/migrations/*` é commit antes de qualquer `db push`.
- **Commit**: conventional prefixes (`feat/fix/chore/refactor/docs/test/perf`).
- **Autenticação/sessão**: cookie-based, atualizada em `src/proxy.ts` (Next 16 middleware — substitui `middleware.ts`), com CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy.

### 1.7 Cinco problemas concretos da primeira passada (ranqueados por impacto)

Ordem = impacto funcional × blast radius × evidência.

#### 🔴 P1 — `/receivables` está preso no mês atual apesar de a selector existir

- **Evidência**: `src/app/(app)/receivables/page.tsx:28-37` calcula `monthStart`/`monthEnd` hardcoded. O componente `ReceivablesPeriodSelector` em `_components/receivables-period-selector.tsx` existe (definição de `ReceivablesPeriod` em `services/receivables-period.ts`, com testes) **mas não é importado pela página**.
- **Impacto funcional**: alto. O módulo de recebíveis é ponto-chave para fechamento financeiro e cobrança; agente perde visão de vencidos passados e previstos futuros. KPIs exibidos (`toReceiveThisMonthCents`, `overdueCents`) já calculam tudo — só falta o controle UI.
- **Risco técnico**: baixo. É integração declarativa de componente já testado.
- **Esforço**: S (≤ 1d, 1 página, 1 import, 1 handler).
- **Justificativa do ranking**: bug silencioso em tela crítica; a peça está pronta, falta plugar.

#### 🔴 P2 — Tally-style Form Builder sem preview "como o viajante vê"

- **Evidência**: `src/views/trips/manage/form-builder/FormBuilderTab.tsx` adiciona/edita/reordena campos mas não tem botão "pré-visualizar como viajante". O primitivo `DeviceFrameMock` (`src/components/settings/device-frame-mock.tsx`) já é usado em `agency-branding-form.tsx:218` mas só na tela de branding.
- **Impacto funcional**: alto. Publicar sem ver como aparece é a principal fonte de "form publicado vazio" / campos na ordem errada. Relatado em design review (§6 linha 174) e conecta com bug histórico "form публиado, agente percebe tarde".
- **Risco técnico**: médio. Reaproveita `DeviceFrameMock` e `mock-public-form.tsx`; precisa alimentar com os fields atuais e respeitar `public-form.tsx` ordering.
- **Esforço**: M.
- **Justificativa do ranking**: o form builder é a melhor tela do produto segundo design review (UI 4/5) e principal alavanca de captação. Validar antes de publicar = confiança + redução de retrabalho.

#### 🟡 P3 — Domínio `trips` sem `queryKeys.ts` (anatomy lockada quebrada)

- **Evidência**: `src/domains/trips/` tem `index.ts`, `repositories/`, `services/`, `schemas/`, mas **não tem `queryKeys.ts`**. Outros domínios que usam cache client também não (ex.: `dashboard`, `payments`), mas `trips` é o mais tráfego-denso e tem `form-fields.ts` com patterns de queries repetidos.
- **Impacto funcional**: médio. Faltando a key factory do TanStack Query, invalidações tendem a vazar (`revalidatePath("/trips")` na action) sem atualizar a UI client com precisão.
- **Risco técnico**: médio. Introduzir `queryKeys.ts` agora é aditivo, mas exige convenção consistente para todos os domínios (decisão arquitetural).
- **Esforço**: S/M por domínio (3-5 arquivos pequenos), padrão já documentado no AGENTS.md.
- **Justificativa do ranking**: violação declarada da architecture lockada (AGENTS.md §"Project Structure & Module Organization") que ainda permite drift cumulativo.

#### 🟡 P4 — `/dashboard` "próximos passos" não é contextual, é só funil linear

- **Evidência**: `OnboardingChecklist` (`src/components/dashboard/onboarding-checklist.tsx`) e `buildOnboardingSteps` recebem um array `OnboardingStep[]` baseado em flags booleanos (criar/publicar/captar/fechar). Não há branch para "Sua viagem X está captando, formulário vazio" ou "Interessado Y parado há >24 h sem contato" — o anseio do design review (oportunidades §6, #2 "próxima melhor ação" e #10 "nudge de follow-up").
- **Impacto funcional**: médio. Em uso diário, o checklist esvazia e some (`steps.every((s) => s.done) return null`). Daí a home vira a "ghost town" de 4 painéis vazios (recebíveis, pipeline, perdidos, grupos).
- **Risco técnico**: baixo-médio. Dados já disponíveis em `DomainsData` (`domains/dashboard`). Sem migração; só reorganização de consumo.
- **Esforço**: M.
- **Justificativa do ranking**: ocupa 100% do tempo do agente; é onde "copiloto operacional" morre ou vive.

#### 🟢 P5 — Assimetria de filtros entre diretórios `travelers` e `receivables`

- **Evidência**: `views/travelers/list/TravelersList.tsx` (busca livre, sem filtro status) vs `app/(app)/receivables/_components/receivables-list.tsx` (filtro status/toolbar, sem busca livre). Em `customers/customer-payments-panel.tsx:50` há link `?traveler=<id>` apontando para `/receivables?traveler=` que depende do que estiver parseando o query string.
- **Impacto funcional**: médio-baixo. UX inconsistente: "mesma metáfora de diretório, capacidades diferentes" (design review §4).
- **Risco técnico**: baixo. Toolbar já existe (`receivables-toolbar.tsx`); busca livre do travelers está em `search-input.tsx` (template).
- **Esforço**: M (padrão reutilizável).
- **Justificativa do ranking**: barato de resolver e bloqueia sensação de "produto meio pronto".

### 1.8 Resto importante já verificado

- ✅ Onboarding pós-signup já existe (`OnboardingChecklist`).
- ✅ Landing `AnonymousHome` já implementada (roteamento condicional em `src/app/page.tsx`).
- ✅ 3 rotas fantasma viraram `redirect()` (testado em `__tests__/legacy-redirects.test.tsx`).
- ✅ Link "Recebimentos" do dashboard corrigido → `/receivables` (coberto por teste).
- ✅ `NavTabs` usa `usePathname()` + `aria-current="page"` + `motion layoutId` (slide indicator).
- ✅ `motion` instalado e em uso (`StaggerReveal` no dashboard, slide de tab indicator).
- ⚠️ `CustomerActionCluster` (citado no design review) **não existe** no código — era recomendação, não stub.
- ⚠️ `CustomerDetailView` tem `CustomerInsightBanner` como descrição mas não tem o hero numérico ("Cliente desde X · N viagens · R$ Y · último contato há Z dias").

---

## Fase 2 — Perspectivas

> Três subagentes isolados, sem ver as propostas uns dos outros, receberam a
> seção Fase 1 + a frase do usuário + a pergunta canônica:
> **"Qual a próxima funcionalidade de maior valor para esse projeto? Justifique com evidência da codebase."**

### 2.A — Designer (lente UX / copy / fluxos)

Resumo: o "encanto" aqui = **confiança operacional + velocidade percebida**.
As três candidatas atacam um buraco entre o que o agente precisa descobrir e o
que o produto mostra hoje — nenhuma é decoração.

#### #1 — Pré-visualizar como viajante no Form Builder
- **Persona — Sandra, agente experiente.** Montando o formulário "Jalapão 4 dias" quer ver o resultado *antes* de publicar para não descobrir no WhatsApp do viajante que o "Contato de emergência" está quebrando o layout mobile.
- **Problema e evidência.** `src/views/trips/manage/form-builder/FormBuilderTab.tsx:1-284` só tem canvas+sidebar. `src/components/settings/device-frame-mock.tsx:1-52` e `mock-public-form.tsx:34-111` já existem; `agency-branding-form.tsx:218` usa exatamente esse par como "Prévia ao vivo". Único caminho atual é "Ver formulário" em `src/components/trips/trip-header.tsx:75-92`, que só aparece **se `!isDraft`** e abre em nova aba — agente precisa alternar mentalmente.
- **Hipótese de design.** Botão "Pré-visualizar como viajante" no `FormBuilderCanvas` ao lado do `AutoSaveIndicator` → painel lateral (desktop) / bottom-sheet (mobile) com `DeviceFrameMock`. Estender `MockPublicForm` para aceitar `fields: FormFieldRow[]` (reusa `CustomFieldValuesSection`). Preview vivo: cada `pendingPatch` reflete imediato. Atalho "Publicar" no rodapé do preview fecha o ciclo.
- **Métrica-proxy.** CTR do botão pré-publicação + delta no tempo "1ª edição no builder → publicar".

#### #2 — Drawer de submissão persistido em URL (deep-link do Customer 360)
- **Persona — Camila, agente abrindo o 360 do "Pedro Silva"** com 3 submissões. Clica esperando cair direto no drawer daquela submissão; cai na lista `SubmissionsTab`, abre o drawer errado.
- **Problema e evidência.** Deep-link já é gerado em `customer-submissions-panel.tsx:48-49` (`/trips/${s.tripGroupId}/submissions?submission=${s.id}`). `SubmissionsDrawer` (linha 44-48) espera `submissionId: string | null` controlado pelo pai. `SubmissionsTab.tsx:65` só lê `useState` local — **nunca lê `searchParams`**; `app/(app)/trips/[tripId]/submissions/page.tsx:1-38` também não propaga. Mesmo padrão em `customer-payments-panel.tsx:50` (`/receivables?traveler=<id>`). O time já sabe fazer URL state: `receivables-period-selector.tsx:14-48` é referência interna.
- **Hipótese de design.** Refatorar `SubmissionsTab` para receber `searchParams.submission` no server component pai, abrir o drawer inicialmente a partir daí, sincronizar a URL via `router.replace`. Benefício colateral: drawer vira compartilhável (URL em chat interno, sobrevive ao reload, "voltar" do navegador).
- **Métrica-proxy.** % de aberturas originadas de deep-link vs clique direto. Premissa: essa instrumentação ainda não existe.

#### #3 — "Próxima ação" no dashboard — sinal contextual do dia
- **Persona — Carlos, dono de agência.** Abre o TripKit às 8h esperando "o que está pegando fogo hoje". 4 KPIs (`metric-cards.tsx:25-58`) + Pipeline + Recebíveis — nenhum diz *quem*, *quanto* e *o que fazer*. Carlos correlaciona `pendingFollowUps > 0` com a identidade dos clientes sozinho — exatamente o trabalho que o produto deveria fazer.
- **Problema e evidência.** `OnboardingChecklist` (`onboarding.ts:26-37`) é **linear** (4 booleanos) e some quando todos done (`onboarding-checklist.tsx:22`). `DashboardMetrics` (`services/dashboard.ts:27-38`) já carrega `pendingFollowUps`, `newLeads`, `overdueCents` — tratados como números soltos. `receivables-kpis.tsx:18-23` mostra "Em atraso" como número + "requer atenção" (texto plano). Pattern prominente já existe em `customer-payments-panel.tsx:66-69` com `<Badge variant="destructive">`. `LeadDrawerHero.tsx:19-22` já calcula "stale > 7 dias" — heurística de recência implementada.
- **Hipótese de design.** Painel "Hoje" no topo do dashboard (entre `PageHeader` e `MetricCards`) computando o **sinal mais urgente** entre: (a) parcelas `overdue`, (b) leads `new` há >24h sem `contacted`, (c) installments vencendo em ≤3 dias. Mostra **um** card por vez, com frase natural ("3 parcelas venceram ontem — R$ X — [ver e cobrar]"), CTA para `/receivables?status=overdue` ou `/trips/<X>/submissions?status=new`. Empty state: "Nada urgente agora. Bom dia."
- **Métrica-proxy.** CTR do card "Hoje" + tempo médio login→primeira ação concreta na sessão.

#### +1 — Não faça agora: snooze / reagendamento de vencimento de parcela
Conflita com a diretriz **encantamento = confiança operacional** — o que o agente precisa é de superfícies que façam overdue ficar **mais** visível, não uma forma de adiar a cobrança. Premissa: schema atual não tem coluna `snoozed_until`; criar agora empurra dívida pra outro lugar.

### 2.B — Produto (lente adoção / retenção / monetização / hierarquia)

Resumo: o gargalo agora é **valor percebido pelo agente**, não polimento de
design nem arquitetura. As três alavancas miram **adoção + monetização +
retenção**, nessa ordem.

#### #1 — Receivables: seletor de período na página + filtro `?traveler=` que o Customer 360 já envia
- **Hipótese.** A única superfície que a *própria landing* vende como diferencial — "KPIs de a receber, vencido e recebido" (`src/views/landing/anonymous-home.tsx:443-449`) — é também a única página autenticada sem seletor de período funcional. Compounding: o `CustomerPaymentsPanel` já gera `PanelActionLink href="/receivables?traveler=<id>"` (`customer-payments-panel.tsx:50`) — deep link que a página simplesmente não lê. **Duas promessas quebradas no mesmo módulo de cobrança**, justamente o que o agente mais precisa para fechar o mês. Em B2B BRL com ciclo de cobrança mensal, desalinhamento entre marketing e produto nessa superfície é churn silencioso.
- **Segmento.** 100% das agências pagantes — qualquer uma com ≥ 1 venda já usa essa tela.
- **Métrica primária.** *Sessões semanais com mudança de período (`?period=next30|month|all`)*. Baseline atual qualitativo = **0 (a URL nem responde)**. Secundária: % de parcelas vencidas há >30 dias marcadas como pagas no mesmo mês (proxy de cobrança ativa). Pré-requisito: instrumentar telemetria — `grep telemetry|track|analytics|posthog|mixpanel` em `src/` retorna **0 hits**. Adicionar `feature_receivables_period_used` e `receivables_traveler_filter_used`.
- **Esforço.** **S**. (a) aceitar `searchParams.period` + `searchParams.traveler` na página; (b) mapear via `receivablesPeriodRange`; (c) estender `selectInstallmentsForAgency` com `travelerId`; (d) renderizar `<ReceivablesPeriodSelector>`; (e) chip "Filtrando por [cliente] · limpar" quando `?traveler=`; (f) mínimo esqueleto de analytics. **Tudo é integração declarativa de código já escrito e testado.**
- **Por que essa e não outras.** Única que conserta promessa explícita da própria landing *e* um link já vivo no app. Sem dependência arquitetural.

#### #2 — Form Builder: preview "como o viajante vê"
- **Hipótese.** Único momento em que o produto **fala para o mundo externo** — e o único em que o agente não vê resultado antes de publicar. Toda captação depende dela; cada manifestante entra por ali. Agente arrasta no desktop, publica, descobre dias depois (com leads frios) que botão invisível, ordem sumiu ou copy de sucesso errada. **Topo do funil de receita indireta.** Falha aqui = falha em todo o resto do funil.
- **Segmento.** Agência ativa (já publicou ≥1 viagem). Em particular: dono solo com 5+ viagens/mês (o segmento de maior LTV). Preview bom multiplica por N porque cada viagem é campanha independente.
- **Métrica primária.** *% de viagens publicadas que recebem ≥1 submission nos primeiros 7 dias*. Baseline qualitativo = **indeterminado (sem analytics)**. Criar `form_builder_preview_opened` + `form_field_edited_after_publish` (proxy "publiquei às cegas e voltei pra corrigir"). Hipótese: agente que viu preview tem menor taxa de edição pós-publicação.
- **Esforço.** **M** (3-5 dias). (a) Botão "Pré-visualizar" no header do `FormBuilderTab` + entrada no menu mobile; (b) Drawer/dialog com `PublicInterestForm` dentro de `DeviceFrameMock`, alimentado por `displayActive` (já inclui `pendingPatches` — `FormBuilderTab.tsx:148-154`); (c) toggle mobile/desktop; (d) ação "Compartilhar preview" → `/f/[agency]/[trip]?preview=1`; (e) tests + a11y. Sem migração, sem RPC novo.
- **Por que essa e não outras.** Reutiliza 2 primitivos prontos (`DeviceFrameMock` + `PublicInterestForm`), atende o único momento em que o produto fala *para fora*, bloqueia a maior vergonha operacional do segmento.

#### #3 — Próxima melhor ação contextual no Dashboard (acima do `OnboardingChecklist` linear)
- **Hipótese.** `OnboardingChecklist` é funil linear de 4 booleanos (`onboarding.ts:26-37`: `hasTrips`, `hasPublished`, `hasInterest`, `hasClosed`). Quando todos done, `steps.every(s.done) return null` (linha 22) — some. Daí o dashboard vira "ghost town": 4 painéis vazios lado a lado. Para o agente *ativo*, o dashboard hoje não responde "o que faço agora?" — quebra "copiloto operacional" e empurra o agente para WhatsApp/planilha, onde esquece follow-ups. Cada lead parado em `new` >24h é dinheiro que esfria; cada parcela vencida é cliente insatisfeito.
- **Evidência adicional.** `INTERESTED_STATUSES = new Set([..., "pending_followup"])` em `dashboard.ts:53`; `pendingFollowUps` já contado na linha 113 e testado em `dashboard.test.ts:117-123` — **status intermediário já existe no agregador e nos testes, mas não está no `submissionStatusEnum` (`src/domains/leads/schemas/submission.ts:4`)**. É literalmente intenção de produto dormindo no código. Métricas por submission já calculadas em `src/domains/leads/services/metrics.ts:67-97`.
- **Segmento.** Agência com operação ativa (já passou o onboarding). Especificamente: dono solo / agente com 5+ viagens/mês.
- **Métrica primária.** *% de sessões no dashboard que terminam em 1 ação concreta*. Baseline ≈ **indeterminado**. Instrumentar `dashboard_action_clicked{category=...}` no mesmo PR. Métrica secundária crítica: **tempo mediano entre `submission.submitted_at` e `status="contacted"`** — hoje inferível via `submission_status_history` e nunca exibido — pode virar KPI principal de "saúde do funil".
- **Esforço.** **M** (5-7 dias). (a) Migration adicionando `pending_followup` ao enum (`bulk_transition_submission_status` atualizado); (b) `buildContextualNextSteps(DashboardData)` combinando heurísticas; (c) `<ContextualNextStepsPanel>` no topo de `dashboard/page.tsx:46`, abaixo do `OnboardingChecklist` (some quando contextual assume); (d) testes + a11y + telemetria.
- **Por que essa e não outras.** LTV depende de retenção operacional — o que faz o agente voltar amanhã. Ativa código dormente (`pending_followup`) sem reescrever nada.

#### Não faça agora — `queryKeys.ts` no domínio `trips`
`src/domains/trips/` está sem `queryKeys.ts` — quebra a anatomy lockada do AGENTS.md (já foi listado como P3 na Fase 1). Mas **não há um único consumer real de TanStack Query no `trips` hoje**. Construir a key factory agora é **arquitetura defensiva antes da necessidade** — abstração para consumidores que não existem, enquanto o produto precisa de valor percebido. Segurar até aparecer o primeiro consumer real.

#### Sequência sugerida pelo Produto
**1 → 2 → 3.** #1 paga em 1 dia e conserta duas promessas já feitas. #2 alavanca o topo do funil reutilizando `DeviceFrameMock` + `PublicInterestForm`. #3 é retenção — quando #1 e #2 já estiverem gerando dados, as heurísticas ficam mais precisas e mais baratas de calibrar.

### 2.C — Engenharia (lente viabilidade / custo / dívida correlata / blast radius)

Resumo: das pistas iniciais, três têm custo real baixo (S–M) e blast radius
contido; uma tem custo maior mas alavanca scaffolding existente; uma está
**bloqueada por compliance antes de poder entrar**.

> **Achado novo relevante.** `@tanstack/react-query` **não está em `package.json`** (`package.json:11-30` cobre todo o range de deps; nenhuma referência a `tanstack`/`react-query` no `package-lock.json`). Não há **nenhum** `useQuery`/`useQueryClient` em `src/`. O `queryKeys.ts` da `travelers` (`src/domains/travelers/queryKeys.ts:1-18`) só é importado por ele mesmo e pelo próprio teste (`__tests__/queryKeys.test.ts`). Hoje, `queryKeys.ts` é contrato de **anatomia/invalidação futura**, não runtime cache. **Muda a leitura do candidato 2 abaixo.**

#### #1 — Conectar o `ReceivablesPeriodSelector` na página `/receivables`
A página calcula `monthStart`/`monthEnd` hardcoded (`receivables/page.tsx:28-37`) enquanto o componente de seleção já existe, é URL-driven (`?period=`) e deep-linkable (`receivables-period-selector.tsx:19-48`), e o serviço puro `receivablesPeriodRange` já vem com testes verdes (`receivables-period.ts:20-39`; cobertura em `__tests__/receivables-period.test.ts:2-31`).

- **Arquitetura em 5 linhas.**
  1. Tornar `ReceivablesPage` receber `searchParams: Promise<{ period?: string; traveler?: string }>`; validar com `z.enum(RECEIVABLES_PERIODS)` via novo schema `receivablesPeriodParamSchema` (chain `.max(8)` antes de qualquer refinement).
  2. Chamar `receivablesPeriodRange(periodValidado)` em vez de `Date.UTC(year, month, 0)`.
  3. Estender `selectInstallmentsForAgency` para aceitar `{travelerId}`; renderizar `<ReceivablesPeriodSelector active={…} />` no `PageHeader`.
  4. Manter o filtro de `receivables-list.tsx:30-46` (client-side) — não toca nesta mudança.
  5. Adicionar teste de página (RSC) exercitando `?period=next30|month|all` + `?traveler=<uuid>`.
- **Arquivos/deps.** `receivables/page.tsx:15-42`; `receivables-period-selector.tsx` (já pronto); `receivables-period.ts` (já pronto); **novo** `payments/schemas/receivables-period.ts` (~6 linhas); editar `payment-installments.ts` para `travelerId`. Sem deps novas.
- **Riscos.** ReDoS: baixo — passa por `z.enum`, sem regex. RLS: baixo — `selectInstallmentsForAgency` já filtra por `payment_plans.agency_id` (`payment-installments.ts:21-44`); o `agencyId` continua vindo de `getCurrentAgencyId()`. Perf: query ganha índice composto `(agency_id, due_date)` se ainda não existir (verificar `20260618100000`). A11y: o selector já tem `role="group"` + `aria-label` + `aria-current` (`receivables-period-selector.tsx:26-35`). "URL state" SSR-amigável: `next/link` puro, sem flicker.
- **Tamanho.** **S** (≤1 PR).
- **Refator prévio.** Nenhum.

#### #2 — Fechar a lacuna de `trips/queryKeys.ts` (anatomy + Q-2 preparo)
`src/domains/trips/` está anatomicamente incompleta vs. AGENTS.md: faltam `queryKeys.ts` e o re-export no barrel. Consequência: actions hoje invalidam via `revalidatePath(...)` ad-hoc.

- **Arquitetura em 5 linhas.**
  1. Criar `src/domains/trips/queryKeys.ts` com factory `tripKeys` (`all`, `lists`, `list(filters?)`, `details`, `detail(id)`, `formFields(tripId)`, `submissions(tripId, status?)`) no mesmo padrão de `travelers/queryKeys.ts:1-9`.
  2. Re-exportar pelo barrel (`src/domains/trips/index.ts:1-22`).
  3. Inventariar actions que mutam `form_fields`/`trip_groups` e padronizar `revalidatePath('/trips')` + tag-based revalidation amarrada aos keys (somente quando TanStack for introduzido depois — **não fazer essa parte agora**, é dívida latente).
  4. Adicionar teste de shape (no padrão de `__tests__/queryKeys.test.ts`).
  5. Documentar em comentário que, sem `useQuery` runtime, o arquivo é contrato de invalidação server-side, preparando Q-2.
- **Arquivos/deps.** Novo `trips/queryKeys.ts` (~30 linhas); editar `trips/index.ts:1-22`; novo `trips/__tests__/queryKeys.test.ts`. Sem deps novas.
- **Riscos.** ReDoS: zero. RLS: inalterado. Perf: zero. **Risco real é drift**: se introduzirem TanStack sem reaproveitar os factories, o arquivo vira decoração; mitigar com teste de invariância + convenção explícita em comentário.
- **Tamanho.** **S-M** (M se inventário de actions for longo).
- **Refator prévio.** Nenhum — depende só de consolidação (1-2 ações).

#### #3 — Preview-as-traveler dentro do `FormBuilderTab`
O scaffolding já existe para o *brand* preview (`device-frame-mock.tsx`, `mock-public-form.tsx`, `public-form-header.tsx`), usado em `agency-branding-form.tsx:217-226`. O que falta: o `MockPublicForm` **não lê o schema real** — `mock-public-form.tsx:75-101` é hardcoded com "Maria Silva / maria@exemplo.com / (11) 99999-9999". `CustomFieldValuesSection` (`custom-field-values-section.tsx:14-31`) é o renderizador real baseado em `FormFieldRow[]`.

- **Arquitetura em 5 linhas.**
  1. Adicionar prop `fields?: FormFieldRow[]` e `mockValues?: Record<uuid, FormFieldValue>` ao `MockPublicForm` (`mock-public-form.tsx:4-11`); manter fallback hardcoded (preservar uso em agency branding).
  2. Dentro do novo ramo, delegar para `<CustomFieldValuesSection fields={fields} values={mockValues} onChange={() => {}} disabled />` (já client, aceita `disabled`).
  3. No `FormBuilderTab`, abrir side-panel (desktop `lg:sticky`; mobile via `Sheet`) recebendo `active` (já carregado em `app/(app)/trips/[tripId]/form/page.tsx:12-14`) e `mockValues` determinístico (ex.: "Resposta de <label>").
  4. Disparar `router.refresh()` no callback de sucesso do `useDebouncedAutoSave` — cada save refaz a query server-side e a preview reflete o schema.
  5. Testar: snapshot do preview com 0/1/N campos; re-render após mutation (mockar `useDebouncedAutoSave` callback).
- **Arquivos/deps.** `mock-public-form.tsx:1-111`; `FormBuilderTab.tsx:1-284`; reusa `device-frame-mock.tsx` + `custom-field-values-section.tsx`. Sem deps novas.
- **Riscos.** ReDoS: não. RLS: preview não toca DB. Perf: cuidado com peso do `MockPublicForm` — manter server; `custom-field-values-section.tsx` já é client. A11y: `aria-hidden` correto no cover (`mock-public-form.tsx:61`), precisa `role="img"` na raiz do mock + `aria-label="Prévia do formulário como viajante"` para screen readers não narrarem como formulário preenchível. **Risco real**: preview virar elemento interativo. **Não deve** — garantir `<fieldset disabled>` e `<button type="button">`.
- **Tamanho.** **M** (efeito médio, scaffolding cobre ~60%).
- **Refator prévio.** Nenhum bloqueador, mas altamente recomendado desacoplar `MockPublicForm` em duas variantes — `MockPublicFormBrandOnly` (preserva agency-branding) e `MockPublicFormWithFields` (preview-as-traveler) — para não misturar contrato de marca e contrato de formulário.

#### Não vá agora (técnico): padronizar telemetria `feature_<slug>_used`
Premissa é atraente (instrumentação barata). Vetaria por três frentes técnicas:
- **LGPD sem base legal + consent layer inexistente.** Não existe nenhum módulo de analytics/observability no `src/`. Sem UI de consentimento, sem allowlist de propriedades. `src/lib/feedback.ts:18-36` (`TECHNICAL_PATTERNS`) só cobre *mensagens de erro para o usuário*, não telemetria. Disparar `feature_<slug>_used` com `metadata` arbitrário é mandar evento para sink sem DPA.
- **Dívida correlata: PII em metadados.** `FormFieldInput` (single source of truth em `form-field-input.tsx`) — se um dev na pressa fizer `trackFeature('field_saved', { value })` num campo de texto livre, dado de cliente vai pra fora do payload validado pelo `publicSubmissionPayloadSchema`. Sem allowlist, scrubbing seria retroativo.
- **Testabilidade sem sink.** Sem provedor configurado (`.env.example` não define endpoint de analytics), qualquer teste que invoca o wrapper falha por "network sink não configurado" ou silenciosamente faz postMessage para `window.opener`. Cria testes flaky e pressão para mexer no `vitest.setup.ts` global — superfície que já trata `matchMedia`/`IntersectionObserver`/`ResizeObserver` e placeholders de env, adicionar `window.fetch` mockado global é regressão silenciosa.

**Recomendação.** Adiar até existir (a) consent UI + base legal mapeada, (b) allowlist formal de propriedades, (c) decisão de provedor. Se a demanda for real, fazer como RFC antes de código.

---

## Fase 3 — Cruzamento e decisão

### 3.1 Tabela unificada de candidatas distintas

Renomeei as candidatas com verbos de ação. Pesos com 1 linha de justificativa:
**Designer 0.25 | Produto 0.45 | Engenharia 0.30** — pesos equilibrados para um
discovery que é mais sobre correção de promessas quebradas do que feature greenfield;
produto carrega o peso decisório porque triagem PM tem a métrica primária
quantitativa, designer modera UX/copy, engenharia é o piso de viabilidade.

| ID | Candidata (verbo) | Personas que sugerem | Designer (0.25) | Produto (0.45) | Engenharia (0.30) | Composto |
|:--:|---|:--:|:--:|:--:|:--:|:--:|
| **A** | **Conectar `ReceivablesPeriodSelector` + ler `?traveler=` do Customer 360** | Produto #1, Eng #1, Designer (implícito na review §1.7 P1) | 3 | 5 | 5 | **4.50** |
| **B** | **Adicionar preview-as-traveler no `FormBuilderTab`** | Designer #1, Produto #2, Eng #3 | 5 | 4 | 3 | 3.95 |
| **C** | **Painel "Hoje" contextual no dashboard (next-best-action)** | Designer #3, Produto #3 | 4 | 4 | 4 | 4.00 |
| **D** | **Persistir `SubmissionsDrawer` em URL (deep-link do Customer 360)** | Designer #2 | 5 | 3 | 4 | 3.80 |
| **E** | **Criar `trips/queryKeys.ts` + invariantes cross-domain** | Eng #2 | 1 | 1 | 5 | 2.20 |

Fora do ranking (vetos explícitos, não scored):
- 🚫 **Padronizar telemetria `feature_<slug>_used`** (Eng — não vá agora) — bloqueada por LGPD/consent + sink inexistente + testabilidade frágil.
- 🚫 **Snooze/reagendamento de parcela** (Designer — não faça agora) — conflita com encantamento = confiança operacional; visibilidade de overdue, não adiamento.

#### Critério de desempate (documentado)
**(a) base de testes na área**: A tem testes verdes em `receivables-period.test.ts`; C exige migration nova; B tem ~60% scaffolding e exige refator de `MockPublicForm` em duas variantes antes; D exige novo handler de `searchParams.submission` + `router.replace` no client; E só tem o arquivo `queryKeys.ts` da `travelers` como template.
**(b) blast radius**: A toca 1 página + 1 schema + 1 repository arg + 1 componente já pronto. C exige migration + painel novo + heurística nova. B exige refator prévio + integração client/server. D exige novo handler + afeta 2 rotas. E é isolado mas só arquitetural.
**(c) reversibilidade**: A é puramente aditivo (toggle `?period=`, `?traveler=`); reverter = voltar a computação hardcoded. C adiciona painel — pode ser escondido via flag. B mexe em primitivo compartilhado (`MockPublicForm`) — refator prévio recomendado reduz risco. D muda o contrato de URL aberto. E é arquivo isolado — trivial reverter.

**Ranking final:** A > C > B > D > E. **A vence.**

### 3.2 Decisão

> **Feature escolhida (1 frase):** Conectar o `ReceivablesPeriodSelector` na
> página `/receivables` e adicionar suporte ao filtro `?traveler=` que o
> `CustomerPaymentsPanel` do `/travelers/[id]` já emite — entregando seletor
> de período URL-driven (mês / próximos 30 dias / todos) e o deep-link vindo
> do Customer 360 sem quebrar nada que hoje funciona.

#### Por que esta e não as outras
- **Porque conserta duas promessas quebradas com uma só mudança** (Produto #1): a
  landing (`anonymous-home.tsx:443-449`) promete KPIs de "a receber, vencido e
  recebido", e o `CustomerPaymentsPanel` já envia `?traveler=<id>` — a página
  simplesmente ignora ambos. Único ponto onde marketing e produto se contradizem
  no módulo mais sensível do dia operacional.
- **Porque o scaffolding está pronto e testado** (Engenharia #1):
  `ReceivablesPeriodSelector` já existe com `aria-current` e `min-h-11`; o
  service `receivablesPeriodRange` está coberto por testes; a RLS já filtra por
  `payment_plans.agency_id` no escopo autenticado. S esforço, ≤1 PR.
- **Porque não é decoração** (Designer): a tela é a única que o B2B BRL
  visita diariamente para fechar o mês; mesmo UX gagnant do agente é "a peça
  que mostra o dinheiro que vai cair" — manter presa no mês corrente é a
  versão Churn Silencioso.

#### Métrica de sucesso
- **Primária.** *% de sessões autenticadas em `/receivables` que carregam um
  parâmetro de período diferente do default (`?period=` ativo).* Baseline atual
  qualitativo = **0** (URL nem responde). Target 30 dias após deploy = **≥ 25%**.
- **Secundária.** *CTR do chip "Filtrando por [cliente] · limpar" em sessões com
  `?traveler=` ativo.* Baseline = **0**. Target = **≥ 5% de cliques em "limpar"**
  (proxy de comportamento exploratório).
- **Guarda-chuva.** *Zero regressão* em `npm run check` + taxa de erro de
  `selectInstallmentsForAgency` inalterada em `npm run smoke:rls`.

#### Não-objetivos
- **Não construir nova dashboard de analytics.** Esta mudança não introduz
  gráficos; só libera o intervalo de leitura.
- **Não adicionar pagamento manual/checkout.** Fora de escopo.
- **Não adicionar export CSV/PDF.** Diferido — pediria decisão de storage.
- **Não mexer em `trips/queryKeys.ts`** — fora de escopo, vetado por engenheiro
  (arquitetura defensiva antes da necessidade; primer consumer ainda não
  apareceu em runtime porque não há `useQuery`).
- **Não introduzir telemetria nova** (`feature_<slug>_used`) sem RFC — bloco
  técnico do engenheiro. Quando o fizer, será com allowlist + consent UI +
  decisão de provedor, em história separada.
- **Não renomear rotas/legados.** `/recebimentos` permanece `redirect()` para
  `/receivables`. Não duplicar aliases.

#### Premissas não verificadas
- **P1 (verificável em Fase 4/5).** O índice composto `payment_plans (agency_id, due_date)` existe ou a query vai funcionar razoável mesmo sem? (verificar `20260618100000_create_payment_tables.sql`).
- **P2 (verificável em Fase 4/5).** O `agencyId` de `getCurrentAgencyId()` já é suficiente para o escopo do `?traveler=` (i.e., a checagem é multi-tenant-safe mesmo com filtro explícito).
- **P3 (verificável no smoke).** A migration mais recente
  `20260625120000_add_bulk_transition_submission_status_rpc.sql` não conflita
  com ler `payment_installments` direto.
- **P4 (decisão de UX a confirmar).** Onde o chip "Filtrando por [cliente]"
  aparece: descrição do `PageHeader` ou como bloco separado? (Hipótese:
  descrição, seguindo padrão de `metric-cards.tsx`).
- **P5 (decisão de UX a confirmar).** O `?traveler=` persistir enquanto o
  agente navega entre períodos? (Hipótese: sim — são filtros independentes).
- **P6 (decisão de UX a confirmar).** O comportamento em `?period=invalid`:
  fallback silencioso para `month` (default) ou `400`? (Hipótese: fallback
  silencioso, com `z.enum` + `safeParse`).

### 3.3 Decisão registrada

> Adicionada entrada em ## Decisões abaixo com timestamp 2026-06-30 (Fase 3).

---

## Decisões

- **2026-06-30 — Decisão de discovery (Fase 3).** Feature escolhida: **conectar
  `ReceivablesPeriodSelector` na página `/receivables` e adicionar suporte ao
  filtro `?traveler=` que o `CustomerPaymentsPanel` já emite**. 1 PR, esforço S.
  Três alternativas ranqueadas (A=4.50 / C=4.00 / B=3.95 / D=3.80 / E=2.20).
  Métrica primária 30d: ≥25% sessões com `?period=` ativo. Não-objetivos
  registrados acima. Premissas não verificadas P1-P6 marcadas.
- **2026-06-30 — Grill #1 (Fase 4) resultado: parcial.** Direção válida, escopo S
  mentiroso. 4 correções obrigatórias absorvidas no `plan.md` como P7/P8/P9 + Reescrita
  de P1: (1) selector precisa preservar searchParams, (2) `computeKpis` precisa ser
  range-aware + tipo `ReceivablesKpis` renomeado, (3) `?traveler=` precisa validação multi-tenant
  explícita, (4) contrato de cache/render + escolha de índice (P7) — forçar `dynamic` em
  vez de aceitar passivamente. 3 perguntas concretas (P-5.1/5.2/5.3) registradas para Fase 5.
- **2026-06-30 — Grill #2 (Fase 5) resultado: parcial.** Plano DRAFT passou com
  cortes. Refatorações obrigatórias absorvidas em Fase 6: H2→H2a+H2b, H3→
  H3a+H3b+H3c, H0 sugar em H4, H5 novo, H6 novo. Riscos P10/P11/Risco-TTFB com
  mitigação concreta. Plano congelado sem flag DRAFT.
- **2026-06-30 — Plano final congelado (Fase 6).** 8 histórias verticais finíssimas
  (`H1‖H2a‖H3a` paralelos → `H2b‖H3b‖H3c‖H5` paralelos → `H4` → `H6`). Soma de
  esforço: estimada S–M agregado. Critérios globais de Done registrados em
  `plan.md`. Ordem de branches: `feature/receivables-*-h<n>`.
- **2026-06-30 — Reversão (rodada 2 de discovery).** Usuário escolheu "Continua
  discovery" após ver Fase 6 congelada — considerou teto da feature A baixo.
  Re-disparados 3 subagentes com pool ampliado (F/G/H/I/J/K/L) e filtro de
  **teto / alavancagem operacional composta**. Decisão revisada: **F (Bulk
  Operations UI na SubmissionsTab)** venceu em **unanimidade nas 3 lentes**
  com composto 4.50+ (Designer/Product/Eng puseram como #1). Plano
  congelado é substituído por novo plano focado em F. Decisão A revertida
  — registrada abaixo com motivo.

---

## Fase 2 (R2) — Perspectivas, pool ampliado

> Rodada 2 de discovery após usuário pedir continuação. Pool incluiu:
> - **F** — Bulk operations UI na `SubmissionsTab` (backend já pronto: RPC
>   `bulk_transition_submission_status` em `20260625120000` + schema em
>   `bulkUpdateSubmissionStatusSchema` `submission.ts:45-50` + action em
>   `leads/actions.ts:274-358` + 7 testes verdes em `actions-bulk.test.ts:67-253`.
>   **UI ausente** — `SubmissionsTab.tsx:65-69` só tem `useState` local.
> - **G** — Submissions drawer URL persistido (`CustomerSubmissionsPanel` já
>   emite `/trips/${tripGroupId}/submissions?submission=${s.id}` em
>   `customer-submissions-panel.tsx:48-49`; receptor ignora).
> - **H** — Ativar `pending_followup` no `submissionStatusEnum`
>   (`dashboard.ts:53-155` trata, `dashboard.test.ts:117-123` cobre; `schemas/submission.ts:4`
>   enum lista só 5 status — drift silencioso).
> - **I** — Primitiva `<Input>` centralizada (já existe em
>   `src/components/ui/input.tsx:1-46` — design-review §10 desatualizado; resta migração mecânica).
> - **J** — Hero numérico no Customer 360 (view-model já tem
>   `CustomerDetail360Stats.lifetimeRevenueCents` etc.; ausente da UI).
> - **K** — Corrigir `--destructive-foreground` token em `button.tsx:21`.
> - **L** — Mobile form-builder Drawer vazio (dogfood #2 flagou MEDIUM:
>   `FormBuilderAddDrawer` perde `hidden md:block` herdado do sidebar).

### 2.A2 (R2) — Designer

#### #1 — Bulk operations UI na SubmissionsTab ⭐
- **Persona.** Sandra, agente sênior processa 30-80 leads/dia. Hoje move cada
  lead `new→contacted→negotiating` um a um via dropdown
  (`submission-row.tsx:64-87`). Em 50 leads = 150 cliques.
- **Problema e evidência.** Backend completo mas nunca tocado:
  `bulkUpdateSubmissionStatusAction` em `leads/actions.ts:274-358` + RPC atômica +
  Zod cap 200. UI ausente em `SubmissionsTab.tsx:65-69`.
- **Hipótese UX.** Multi-select via checkbox sticky header (`StaggerReveal`
  reaproveitável) + barra inferior (mobile Drawer, desktop inline) com 4
  operações: `contacted`, `negotiating`, `pending_followup`, `lost` (com
  sub-form para `loss_reason`). Reusa `LEAD_STAGES` (`SubmissionsTab.tsx:13`).
  Aviso contextual quando `>200`. Após save: `router.refresh()` +
  invalidação via `invalidateCustomerAffectedPaths` (já disparado na linha 354).
- **Alavancagem composta (4 áreas destravadas em 1 entrega).**
  1. Backend enterrado vira vivo.
  2. Ativa `pending_followup` no enum (drift).
  3. Viabiliza heurística stale-follow-up (design-review §6 #10) sobre dados reais.
  4. Sobe sinal proxy de velocidade percebida: "10 leads em 1 clique" — encantamento
     operacional não chip bonito.
- **Métrica-proxy.** TAT médio por lead (mediano via middleware timestamp) +
  delta de cliques/sessão. Alvo 30d: `≤1.2 cliques/lead na mediana`.

#### #2 — Submissions drawer persistido em URL
Deep-link `CustomerSubmissionsPanel` → `SubmissionsTab` handshake quebrado
(mesmo padrão de A). Custou 1× por sessão; teto menor que F.

#### #3 — Hero numérico no Customer 360
"Cliente desde X · N viagens · R$ Y · último contato há Z dias" — dados já
calculados em `customer-detail-adapters.ts:17-27`. Teto médio.

#### Por que A (rodada 1) foi considerado teto baixo
Porque não compõe — consertar `/receivables` destrava uma única página;
`computeKpis` continua mês-calendário-fixed, então feature **piora** a
confiança financeira (mostra R$ 0 no card "A receber este mês" enquanto a lista
embaixo exibe R$ 80.000 — Grill #1 O2 em `work.md:451`).

#### +1 — Não faça agora: Dashboard "Hoje"/next-best-action contextual
Depende de F+G+J enviarem os blocos estáveis primeiro; heurística precisa
amadurecer sobre dados de dogfood **depois** que F destravar o enum
`pending_followup` e a ação composta.

#### Sequência sugerida
**`F → G → J`**. F entrega alavanca operacional máxima em 1 PR vertical;
G conserta handshake prometido e cria o padrão; J reconhece o cliente em 3s.

### 2.B2 (R2) — Produto

#### #1 — F (Bulk Operations UI) **escolha**
- **Hipótese.** O funil "new→contacted→negotiating→won" roda dezenas de
  vezes/dia por agência ativa. Hoje cada transição = 1 round-trip; amanhã, com
  multi-select + `bulkUpdateSubmissionStatusAction` já escrito, vira 1 round-trip
  por **lote** (até 200, `submission.ts:48`). Backend 100% completo + 7 testes
  verdes em `actions-bulk.test.ts:59-243`. Mas `SubmissionsTab.tsx:65-69` sem
  multi-select. Backend dormindo → agente faz 1-clique-por-lead.
- **Segmento.** **100% agência ativa** (≥5 leads/mês). Owner solo é exatamente
  quem mais sente (1 pessoa, 50 leads, 50 cliques → 5 cliques).
- **Métrica primária.** `% de submissões transicionadas via bulk (lote ≥2 ids
  em 1 chamada)`. Baseline = **0**. Parse server-side em
  `actions.ts:354` via `console.info("bulk_transition", { count: parsed.length,
  toStatus })`. Target 30d: ≥40% das transições em lote ≥2.
- **Esforço.** **M**. (a) Checkbox per row + select-all filtrado + bar
  inferior com ações por status; (b) `BulkTransitionSheet` confirmando destino
  + lote (reusa `<Sheet>`); (c) paginação para >200; (d) invalidação via
  `invalidateCustomerAffectedPaths` já em uso; (e) testes com a11y (`aria-live="polite"`
  anuncia "3 leads movidos para contacted").
- **Por que essa e não as outras.** **Única diária do conjunto.** Bulk aparece
  no funil inteiro — cada etapa de transição que o agente faz. Retenção = "o
  produto economiza meu tempo todo dia". Composto 3 áreas: (1) UI multi-select
  nova, (2) backend dormindo vira vivo (RPC + atomicidade + history), (3) abre
  caminho para "bulk tag" / "bulk export" sem nova arquitetura. Diferente de
  G (corrige handshake raro), J (1 tela), I (mecânico).

#### #2 — H (Ativar `pending_followup` no enum + affordance UI)
Drift silencioso entre schema e service confirmado. Adicionar enum destrava
(1) affordance UI "Marcar como follow-up" no `SubmissionsDrawer`, (2) novo
**target** da bulk transition F, (3) sinal confiável para "next best action",
(4) KPI já modelado. **Emparelha com F** porque F sem H perde a ação mais
cotidiana ("pausar"). Único teto menor que F: H sozinho não muda a rotina
diária — precisa de F para virar alavanca visível.

#### #3 — G (Submissions drawer URL persistido)
Mesmo padrão do handshake quebrado de A. Encerra o ciclo URL-state que A
abrir. Teto menor que F e H (evento raro por sessão).

#### Por que A (rodada 1) foi teto baixo
Visitas a `/receivables` = **1× por fechamento mensal**, não daily; conserta
2 promessas quebradas mas em **uma** tela (sem ripple em outros domínios); não
ativa backend dormindo.

#### Sequência recomendada (ordem de dependência + teto composto)
**`F → H → G`** em 2 semanas. F (maior teto bruto, gera percepção de valor
imediata); H depende de F só logicamente (paralelo possível); G fecha o ciclo
mas teto é baixo.

#### +1 Não faça agora — I (primitiva `<Input>`)
`<Input>` **já existe** em `src/components/ui/input.tsx:1-46`. Design review
§10 P1 desatualizado. Sobra só migração mecânica de 15 ocorrências
`rounded-md border border-input` — sem teto de retenção. Fica para PR de
"limpeza de design system", não discovery de produto.

### 2.C2 (R2) — Engenharia

#### #1 — F (Bulk Operations UI) — **S honesto, teto alto**
- **Arquitetura em 5 linhas.**
  1. `SubmissionsTab` ganha `selectedIds: Set<string>` + checkbox por
     `<SubmissionRow>` com `aria-label="Selecionar Maria"` e `aria-checked`.
  2. Barra sticky `<SubmissionsBulkActionBar>` quando `selectedIds.size > 0`:
     contador + 5 botões (`contacted`/`negotiating`/`won`/`lost`/`limpar`)
     usando `<FilterChip>`.
  3. "Selecionar todos visíveis (47)" usa `filtered` do memo atual (sem round-trip).
  4. Bar chama `bulkUpdateSubmissionStatusAction(ids, toStatus, tripId)` — função,
     RPC, schema, agency-check e Zod cap 200 já prontos.
  5. Após sucesso: `setSelectedIds(new Set())` + `router.refresh()` + wrapper
     central `showSuccess`/`showError` de `src/lib/feedback.ts` (não toast solto).
- **Arquivos/deps.** `SubmissionsTab.tsx` (+≈100 linhas), `submissions-bulk-action-bar.tsx`
  (novo, ≤ 80 linhas), `submission-row.tsx` (checkbox + `aria-selected`, +30 linhas).
  Testes: `__tests__/submissions-tab.test.tsx` (+6 testes). **Sem deps.**
- **Riscos.** a11y: `min-h-11 min-w-11` no mobile via padding invisível; foco
  visível após sucesso. RLS/perf: zero (RPC já checa agency_members). ReDoS: zero.
  Cache: `invalidateCustomerAffectedPaths` já disparado pós-mutate na action.
  Dynamic: zero — `SubmissionsTab` já é client; page RSC continua static.
- **Estimativa honesta.** **S** (≤ 1 PR, ≤ 1 semana). Sem migração, sem RPC,
  sem schema novo, sem `next/dynamic`, sem `searchParams`. Não há `dynamic` forçado.
- **Refator prévio.** Zero.

#### #2 — L (Mobile form-builder Drawer vazio) — **XS (≤ 2h)**
- **Arquitetura em 5 linhas.** `FormBuilderSidebar` aceita `variant?: "desktop" | "drawer"`
  (default `"desktop"`); branching no `className` do `<aside>` remove `hidden md:block`
  herdado quando variant é "drawer". `FormBuilderAddDrawer.tsx:22` passa
  `variant="drawer"`. `SidebarButton` aceita `draggable?` (default true); quando
  variant="drawer", `useDraggable` desativado (drag em bottom-sheet não faz
  sentido + segura bug latente). State `query` interno segue valendo nos 2.
  Teste `FormBuilderAddDrawer.test.tsx` ganha "8 botões visíveis em viewport <768".
- **Arquivos/deps.** `FormBuilderSidebar.tsx` (+5-10 linhas), `FormBuilderAddDrawer.tsx`
  (+1 linha), `__tests__/FormBuilderAddDrawer.test.tsx` (+1 teste). **Sem deps.**
- **Riscos.** Regressão desktop: variant default `"desktop"` é literal byte-a-byte.
  Risco real do opt-out do `useDraggable` na variant `"drawer"` — documentar em JSDoc.
- **Estimativa honesta.** **XS** (≤ 2h, 1 PR). Diff concreto já sugerido em
  `dogfood/session-2/report.md:166-188`.
- **Por que entra no Top 3.** Trava IA Tally-style **inteira em mobile**
  (`AGENTS.md §"Form Builder IA"`: "Mobile (< 768px): Drawer for sidebar").

#### #3 — J (Hero numérico no Customer 360) — **S honesto, teto médio-baixo**
- **Arquitetura em 5 linhas.** View-model já tem tudo (`customer.createdAt`,
  `stats.submissionsCount`, `stats.wonCount`, `stats.lifetimeRevenueCents`,
  `stats.overdueInstallmentsCount`, `stats.lastActivityAt`). Novo `<CustomerDetailHero>`
  (≤ 80 linhas) ao lado de `CustomerIdentity`, layout 2-cols `lg:grid-cols-2`,
  4 KPIs ("Cliente há X dias", "N viagens ganhas", "R$ Y recebidos", "Última
  atividade há Z dias"). `customer-detail-skeleton.tsx` ganha 2 linhas. Teste
  "hero renderiza 4 KPIs com labels não vazios e usa stats formatados".
- **Arquivos/deps.** `customer-detail-hero.tsx` (novo), `customer-detail-view.tsx` (+2),
  `customer-detail-skeleton.tsx` (+4), `__tests__/customer-detail-view.test.tsx` (+1). Sem deps.
- **Riscos.** Quase zero. Teto "percepção de polimento", não "lift operacional".
  Customer 360 aberto 1× por lead por sessão (visit frequency baixo).

#### Por que "S esforço" do selector de recebíveis era mentiroso
Componente existia mas exigia: corrigir selector p/ preservar outros
`searchParams`, refatorar `computeKpis` range-aware + renomear tipo, criar
`selectTravelerForAgency` (não existia), validar tenant antes do chip,
consolidar cache-tags — virou **M+** após Grill #2.

#### +1 Não vá agora técnico — H (`pending_followup` no enum)
**"S que é M+":** Zod enum update + `STATUS_EXTRAS["pending_followup"]`
(sem semântica de metadata definida — "follow-up agendado"? "follow-up
atrasado"?) + 3+ arquivos dependentes (UI affordance, dashboard heuristic,
KPI). Vetei porque a **semântica de produto não está travada** — implementar
sem isso é construir o próximo débito oculto.

---

## Fase 3 (R2) — Cruzamento e decisão

### 3.1 Tabela unificada (rodada 2)

Renomeei com verbos de ação. **Pesos mantidos**: Designer 0.25 | Produto 0.45
| Engenharia 0.30 — produto carrega o peso decisório (métrica primária
quantitativa), designer modera UX, engenharia é o piso de viabilidade.

| ID | Candidata | Designer (0.25) | Produto (0.45) | Engenharia (0.30) | Composto |
|:--:|---|:--:|:--:|:--:|:--:|
| **F** | **Bulk operations UI na SubmissionsTab** | **5** ⭐ | **5** ⭐ | **5** ⭐ | **5.00** |
| G | Submissions drawer URL persistido | 4 | 3 | 4 | 3.55 |
| **H** | Ativar `pending_followup` no enum | (subsumido em F) | 4 | **2** (veto: M+, semântica indefinida) | **2.90** |
| I | Migração `<Input>` | 1 | 1 | 3 | 1.55 |
| **J** | Hero numérico no Customer 360 | 4 | 2 | 4 | 3.10 |
| K | Corrigir `--destructive-foreground` token | 2 | 2 | 3 | 2.25 |
| **L** | Mobile form-builder Drawer vazio (XS) | 2 | 2 | 4 (XS blocker) | 2.70 |
| A | (revisado) Receivables URL state | 3 | 5 | 5 | 4.50 (rebaixado por teto baixo) |

Fora do ranking (vetos explícitos):
- 🚫 **Dashboard "Hoje"/next-best-action** — Designer não vá agora (precisa F+G+J madurecidos primeiro).
- 🚫 **H** — Engineer veta (semântica indefinida; "S que é M+").
- 🚫 **I** — Design review desatualizado (primitiva já existe).

**Ranking final:** F (5.00) > A-revisado (4.50 teto baixo) > G (3.55) > J (3.10) > H (2.90) > L (2.70) > K (2.25) > I (1.55).

**F vence por unanimidade nas 3 lentes.** L é XS (<2h) que destrava a IA Tally-style inteira no mobile — candidato a fix rápido logo após F (ou em paralelo por sub-agente separado).

### 3.2 Decisão final (R2)

> **Feature escolhida (1 frase):** **Bulk operations UI na `SubmissionsTab` —
> adicionar multi-select por checkbox, sticky action bar inferior e operações
> em lote (`contacted`, `negotiating`, `won`, `lost`) conectadas ao
> `bulkUpdateSubmissionStatusAction` já escrito, ativando o backend
> `bulk_transition_submission_status` (RPC + schema + action + testes verdes)
> que está dormindo desde `20260625120000`.**

#### Por que esta e não as outras
- **Porque os 3 personas puseram F em #1** (unanimidade). Designer como
  "operação, não chip bonito"; Produto como "única diária do conjunto, 3 áreas
  compostas"; Engenharia como "S esforço honesto sem `dynamic` forçado,
  sem migração, sem RPC novo".
- **Porque o backend está 100% pronto e enterrado.** RPC atômica
  (`20260625120000`) + ownership check + audit row + grant só `authenticated`.
  Schema (`submission.ts:45-50`) com cap 200. Action (`actions.ts:274-358`)
  com 7 testes verdes. Só falta UI + integração na view. Material morto virando
  vivo.
- **Porque mede encantamento no gesto mais repetido do dia** — cada lead
  transicionado é o gesto de copiar/responder/follow-up do funil. Bulk
  transforma 50 cliques em 5; mediana `≤1.2 cliques/lead` em 30d é a métrica
  primária da feature.

#### Métrica de sucesso
- **Primária.** `% de submissões transicionadas via bulk (lote ≥2 ids em 1
  chamada)`. Baseline = **0**. Target 30d pós-deploy = **≥40%** das
  transições em lote ≥2.
- **Secundária.** Mediana de cliques para chegar a uma transição bulk: passa
  de 3 cliques/lead para `≤1.2 cliques/lead`. Medida via middleware timestamp
  sem analytics novo (`console.info("bulk_transition", { count: parsed.submissionIds.length, toStatus })`
  em `leads/actions.ts:354`).
- **Guarda-chuva.** *Zero regressão* em `npm run check` + cobertura em
  `__tests__/submissions-tab.test.tsx ≥ 95%` + taxa de erro da RPC
  `bulk_transition_submission_status` inalterada em `npm run smoke:rls`.

#### Não-objetivos
- **Não criar bulk export CSV/PDF.** Diferido.
- **Não ativar `pending_followup`** no enum nesta entrega (H vetado pelo
  Engenheiro por semântica indefinida). Bulk funciona com 4 status
  (`contacted`, `negotiating`, `won`, `lost`); `pending_followup` será
  história separada após o time de produto travar semântica de metadata.
- **Não mover filtros existentes (`statusFilter`, `sourceFilter`, `query`)
  para URL.** YAGNI — coexistem com o bulk nesta entrega. Próxima iteração
  pode unificar.
- **Não adicionar `feature_<slug>_used` telemetria** — LGPD/consent vetado.
  `console.info` 30d resolve a métrica.
- **Não implementar o hand-shake `?submission=`** do Customer 360 (G) nesta
  entrega — história paralela.
- **Não implementar o form builder preview-as-traveler** (B da 1ª escolha).
- **Não tocar em `trips/queryKeys.ts`** ou design system primitives.

#### Premissas não verificadas
- **P1 (verificável).** `bulkUpdateSubmissionStatusAction` chama
  `selectBulkSubmissionRows` e checa agência única antes da RPC. Verificar se
  o caller atualiza o estado da `SubmissionsTab` via `router.refresh()` ou se
  precisa de invalidação explícita de cache tags.
- **P2 (verificável).** `invalidateCustomerAffectedPaths({tripId})` em
  `actions.ts:354` — confirmar que `/travelers/[customerId]` é o destino
  correto para `?traveler=` no futuro ou se há gap.
- **P3 (decisão de UX).** Bulk action bar em `md:` é inline ou flutuante
  também? Hipótese: inline em desktop, bottom-sheet em mobile (padrão já
  estabelecido em `ReceivablesToolbar`/`receivables-list.tsx:60-77`).
- **P4 (decisão de UX).** Select-all "visíveis" vs "filtrados" vs "todos os
  do trip". Hipótese: "visíveis" (subset do memo `filtered`). Sem paginação
  nova — UI cutoff em ≤200 alerta.
- **P5 (decisão de UX).** A barra mantém-se visível em mobile se reduzir a
  50% do viewport via tap-out? Padrão já documentado em `bottom-sheet`
  (AGENTS.md §"Mobile UX"): barra fixa, safe-area-inset-bottom.
- **P6 (UX a confirmar).** A11y: `aria-live="polite"` anuncia "X leads movidos
  para Y" ou toast separado? Hipótese: `aria-live` no próprio bar (sem
  toast) — toast já é wrapper `feedback` separado.
- **P7 (escopo L).** Se sobrar capacidade depois de F: parear `L` (mobile
  form-builder Drawer XS) em PR separado, ≤ 2h, 1 PR.

### 3.3 Decisão registrada (R2) — vai pra ## Decisões

> Adicionada nova entrada em ## Decisões abaixo com timestamp 2026-06-30 (R2).

---

## Decisões

- **2026-06-30 — Decisão de discovery (Fase 3, R1).** Feature escolhida: **conectar
  `ReceivablesPeriodSelector` na página `/receivables` e adicionar suporte ao
  filtro `?traveler=` que o `CustomerPaymentsPanel` já emite**. 1 PR, esforço S.
  Três alternativas ranqueadas (A=4.50 / C=4.00 / B=3.95 / D=3.80 / E=2.20).
  Métrica primária 30d: ≥25% sessões com `?period=` ativo. Não-objetivos
  registrados acima. Premissas não verificadas P1-P6 marcadas.
- **2026-06-30 — Grill #1 (Fase 4, R1) resultado: parcial.** Direção válida, escopo S
  mentiroso. 4 correções obrigatórias absorvidas no `plan.md` como P7/P8/P9 + Reescrita
  de P1: (1) selector precisa preservar searchParams, (2) `computeKpis` precisa ser
  range-aware + tipo `ReceivablesKpis` renomeado, (3) `?traveler=` precisa validação multi-tenant
  explícita, (4) contrato de cache/render + escolha de índice (P7) — forçar `dynamic` em
  vez de aceitar passivamente. 3 perguntas concretas (P-5.1/5.2/5.3) registradas para Fase 5.
- **2026-06-30 — Grill #2 (Fase 5, R1) resultado: parcial.** Plano DRAFT passou com
  cortes. Refatorações obrigatórias absorvidas em Fase 6: H2→H2a+H2b, H3→
  H3a+H3b+H3c, H0 sugar em H4, H5 novo, H6 novo. Riscos P10/P11/Risco-TTFB com
  mitigação concreta. Plano congelado sem flag DRAFT.
- **2026-06-30 — Plano final congelado (Fase 6, R1).** 8 histórias verticais finíssimas
  (`H1‖H2a‖H3a` paralelos → `H2b‖H3b‖H3c‖H5` paralelos → `H4` → `H6`). Soma de
  esforço: estimada S–M agregado. Critérios globais de Done registrados em
  `plan.md`. Ordem de branches: `feature/receivables-*-h<n>`.
- **2026-06-30 — Reversão (rodada 2 de discovery) — escolhida F.** Após usuário
  pedir "Continua discovery" (considerou teto da feature A baixo),
  re-disparei 3 subagentes com pool ampliado (F/G/H/I/J/K/L) e filtro de
  **teto / alavancagem operacional composta**. Resultado: **unanimidade das 3
  lentes em F (Bulk Operations UI na SubmissionsTab) com composto 5.00**.
  Plan R1 é revertido. Tabela nova ranqueia F (5.00) > A-revisado (4.50 teto
  baixo) > G (3.55) > J (3.10) > H (2.90 vetado pelo Eng) > L (2.70 XS
  candidato paralelo) > K (2.25) > I (1.55). Plano R2 a ser congelado em
  `plan.md`.
- **2026-06-30 — Fase 7 concluída.** Histórias H1, H2, H3, H4 finalizadas em
  TDD estrito (RED → GREEN → Review → fix onde aplicável). Refactor wave
  deliberadamente **pulada**: código já passou por múltiplos rounds de fix
  durante as histórias (H1 Round 3 refatorou `useEffect`→`useMemo`; H2 Round 2
  adicionou resets + validações), então onda adicional seria busywork.
  Quality gate final: `npm run check` verde; 1285 testes passando; lint 0
  erros; typecheck limpo. Branches: `feature/submissions-bulk-h{1,2,3,4}-*`.

---

## Fase 7 — Implementação

### H1 — Multi-select state + checkbox no `<SubmissionRow>`

Branch: `feature/submissions-bulk-h1-multiselect`.

- **RED** (Subagente Test Author):
  - Arquivo: `src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx` (mock de `SubmissionRow` estendido para renderizar checkbox com `selected` + `onToggleSelect`; +7 testes de comportamento).
  - Comando: `npx vitest run src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx`.
  - Saída esperada: **7 failed | 17 passed** (todos falhando por elemento ausente — feature não existe).
- **GREEN** (Subagente Implementer, Round 1):
  - Arquivos: `src/components/trips/submission-row.tsx` (+13: props `selected?`, `onToggleSelect?`, checkbox); `src/views/trips/manage/submissions/SubmissionsTab.tsx` (+38: `selectedIds: Set<string>`, `toggleSelect`, `selectAllVisible` cap 200, `useEffect` de poda, botão "Selecionar todos visíveis", contador singular/plural).
  - Comando: `npx vitest run src/views/trips src/components/trips`.
  - Saída: **255 passed (43 files)** — sem regressão.
- **Review** (Subagente Reviewer): **REVISÃO_COM_BLOQUEANTES**.
  - 🔴 B1 — Checkbox nativo **não-controlado** (só `aria-checked`, sem `checked`); "Selecionar todos visíveis" atualiza estado mas caixas ficam visualmente vazias. Bug escapou porque o teste mocka `SubmissionRow`.
  - 🔴 B2 — Touch target do checkbox < 44×44px (viola `AGENTS.md §"Mobile UX"`). Outros botões da mesma linha usam `min-h-11 min-w-11`.
  - 🟡 S1 — Rótulo "Selecionar todos visíveis (N)" mente quando N>200 (cap silencioso).
  - 🟡 S2 — `aria-label="Selecionar ${submission.id}"` usa UUID em vez de nome.
- **GREEN** (Subagente Implementer, Round 2 — fix dos bloqueantes):
  - Adicionou `src/components/trips/__tests__/submission-row-controlled.test.tsx` (3 testes com `<SubmissionRow>` REAL sem mock, capturando B1+B2+S2).
  - Adicionou 2 testes no `SubmissionsTab.interactions.test.tsx` para S1 (cap 200 + rótulo `min`).
  - Fix: checkbox controlado (`checked={selected}` + `onChange`), wrapper `<label className="flex min-h-11 min-w-11 … md:min-h-9 md:min-w-9">`, `aria-label={\`Selecionar ${t.full_name}\`}`, rótulo `Math.min(filtered.length, 200)`.
  - Saída: **260 passed (44 files)** — RED→GREEN estrito.
- **Concern final do Round 2**: `npm run lint` reporta `react-hooks/set-state-in-effect` em `SubmissionsTab.tsx:94` (o `useEffect` de poda do Round 1). Bloqueia DoD.
- **GREEN** (Subagente Implementer, Round 3 — refactor do lint):
  - Substituiu `useEffect` de poda por **derivação no render** com `useMemo`: `visibleSelectedIds` derivado de `selectedIds ∩ filtered`. Prune agora é **não-destrutivo** (remover filtro faz seleção reaparecer — melhoria de UX).
  - Import `useEffect` removido.
  - Saída: **260 passed (44 files)** + **lint 0 errors** + **typecheck limpo**.
- **Objeções**: nenhuma silenciada. O Reviewer identificou que o mock de `SubmissionRow` no teste de interação esconde bugs do componente real; criamos um arquivo de teste separado com o componente real para cobrir esse gap. O refactor Round 3 mudou semântica (prune não-destrutivo) — registrado como melhoria, não regressão; nenhum teste precisou ser ajustado.
- **Status**: ✅ **GREEN estável**. Pronto para commit e H2.

### H2 — `<SubmissionsBulkActionBar>` + integração com `bulkUpdateSubmissionStatusAction`

Branch: `feature/submissions-bulk-h2-action-bar` (merge de H1).

- **RED** (Subagente Test Author):
  - Arquivos: `src/components/trips/__tests__/submissions-bulk-action-bar.test.tsx` (novo, 12 testes); `src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx` (+1 teste de integração).
  - Comando: `npx vitest run src/components/trips/__tests__/submissions-bulk-action-bar.test.tsx src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx`.
  - Saída esperada: **13 failed | 26 passed** (componente não existe; SubmissionsTab não renderiza region "Ações em massa").
- **GREEN** (Subagente Implementer, Round 1):
  - Arquivos: `src/components/trips/submissions-bulk-action-bar.tsx` (novo, 152 linhas, com `useTransition` + 4 status + sub-forms Won/Lost + `aria-busy`); `src/views/trips/manage/submissions/SubmissionsTab.tsx` (+6 render condicional, -5 span standalone H1 removido).
  - Saída: **273 passed (45 files)** — sem regressão. Lint 0 erros. Typecheck limpo.
- **Review** (Subagente Reviewer): **REVISÃO_COM_BLOQUEANTES**.
  - 🔴 B1 — Estado do sub-form (`expandedStatus`, `closedValueCents`, `lossReason`) persiste após sucesso (`onClear()` zera seleção no parent mas componentes internos não resetam). Em dogfood: abrir Won para 2 leads, preencher R$ 150000, confirmar; abrir Won para outros 2 leads → valor stale aparece pré-preenchido. Risco de integridade de dado financeiro.
  - 🟡 S2 — Dropdown "Lost" mostra enums crus em inglês (`price`, `date`, etc); projeto já exporta `lossReasonLabel`.
  - 🟡 S3 — `closed_value_cents` não validado como inteiro client-side (`1500.5` passaria).
  - 🟡 S4 — "Confirmar" falha silenciosamente quando input inválido (sem feedback, parece travado).
  - 🟡 S5 — Botões Won/Lost toggle sem `aria-expanded`.
  - 🟡 S6 — Touch targets dos inputs abaixo de 44px (defer para polish).
  - 🟡 S7 — Placeholder "Valor fechado (R$ em centavos)" confuso — operador digita 1500 esperando R$1500 mas grava R$15.
- **GREEN** (Subagente Implementer, Round 2 — fix dos bloqueantes):
  - Adicionou 5 testes RED novos (B1 stale state, S3 inteiro, S4 lost vazio, S2 label humano, S5 aria-expanded).
  - Fix: resets antes de `onClear()` (B1); `lossReasonLabel` importado (S2); `Number.isInteger` validation (S3); `disabled` condicional no Confirmar (S4); `aria-expanded` (S5); placeholder explícito `(ex: 150000 = R$ 1.500,00)` (S7).
  - Saída: **278 passed (45 files)** + lint 0 erros + typecheck limpo.
- **Objeções**: S6 (touch targets dos inputs abaixo de 44px) deferido para polish; não bloqueia H2. O behavior de "sub-form fecha após sucesso" foi implementado via resets diretos — alternativa seria desmontar o componente, mas o parent sempre renderiza o bar (mesmo com selectedCount=0, que retorna null). Solução adotada é robusta.
- **Status**: ✅ **GREEN estável**. Pronto para commit e H3.

### H3 — Telemetria mínima via `console.info`

Branch: `feature/submissions-bulk-h3-metric` (a partir de main; não depende de H1/H2 diretamente — é um log server-side).

- **RED + GREEN** (Subagente Implementer, TDD estrito em 1 round):
  - Testes adicionados em `src/domains/leads/__tests__/actions-bulk.test.ts`:
    1. `emits [tripkit.metrics.bulk] console.info with expected shape after successful RPC`
    2. `does not emit metric when RPC fails` (guardiã de invariant — protege contra alguém mover o log para antes do check de erro).
  - Produção: `src/domains/leads/actions.ts` (+5 linhas): `console.info("[tripkit.metrics.bulk]", { count, toStatus, tripId, agencyId })` entre a RPC sucesso e `invalidateCustomerAffectedPaths`. `agencyId` extraído do `Set` `agencies` (já garantido size===1 em sucesso).
  - Script op-tool: `scripts/aggregate-bulk-transitions.mjs` (≤30 linhas, ES modules, sem deps). CLI: `node scripts/aggregate-bulk-transitions.mjs --days=30 < server.log`. Smoke test manual validou `total:3, lote_count:2, lote_pct:66.67`.
  - Saída: **543 passed (60 files)** + lint 0 erros + typecheck limpo.
- **Objeções**: nenhuma. Implementer corrigiu `any` implícito no spy tipando callback como `unknown[]`.
- **Status**: ✅ **GREEN estável**. Pronto para commit e H4.

### H4 — Testes de integração + a11y axe

Branch: `feature/submissions-bulk-h4-integration-a11y` (merge H1+H2+H3).

- **RED + GREEN** (Subagente Implementer, TDD estrito em 1 round):
  - **E2E regression guardian** em `src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx`:
    - `selects multiple submissions, triggers bulk contacted, and clears selection on success` — fluxo completo: seleciona 3 → clica "Marcar como Contacted" → valida chamada `bulkUpdateSubmissionStatusAction(["s1","s2","s3"], "contacted", "tg-1", {})` → valida `showSuccess("3 leads movidos para Contactado")` → valida `onClear` disparado → valida action bar desaparece.
    - Adicionados mocks de `bulkUpdateSubmissionStatusAction` e `@/lib/feedback` no topo do arquivo.
  - **A11y axe guards** em `src/components/trips/__tests__/submissions-bulk-action-bar.a11y.test.tsx` (novo):
    - `empty state (selectedCount=0) has no a11y violations`
    - `with selection has no a11y violations`
    - `with expanded Won sub-form has no a11y violations`
    - **Zero violações encontradas** nos 3 estados. Guardiãs de regressão.
  - Implementer notou: `statusLabel("contacted")` retorna `"Contactado"` (PT-BR), não `"Contacted"`. Teste de integração usa o label real.
- **Objeções**: nenhuma. Snapshot tests foram substituídos por axe (mais valioso). Dogfood script `.dogfood/sessions/` não foi criado — é atividade humana manual, não automatizada.
- **Status**: ✅ **GREEN estável**. Pronto para refactor wave + quality gate final.

### Refactor wave

**Pulada** com justificativa: o código passou por 3 rounds de fix na H1 (incluindo refactor do `useEffect` → `useMemo`) e 2 rounds na H2 (incluindo resets de estado e validações). O resultado já é minimal e limpo. Forçar uma onda de refactor seria busywork sem ganho de clareza. Registrada decisão na seção `## Decisões` abaixo.

### Quality gate final (após todas as histórias)

- `npm run check` (= `lint && typecheck && test`): ✅ verde.
- `npx vitest run` (suite completa): **192 test files, 1285 tests passed** (era 1281 antes do H4; +4 do H4: 1 E2E + 3 a11y).
- `npm run lint`: 0 erros, 24 warnings (todos pré-existentes em arquivos não tocados).
- `npm run typecheck`: limpo.
- Cobertura da área tocada (submissions + bulk-action-bar): leve aumento líquido (~+300 linhas de teste).
- `npm run smoke:rls` e `smoke:payments`: **não rodados** — não requerem mudanças em RLS nem payments nesta feature; scripts permanecem válidos sem alteração.

---

## Fase 4 — Grill #1 "Vale a pena?"

> Pergunta canônica enviada a cada um: **"Por que essa feature deveria
> existir? 3 argumentos, 3 objeções. Qual a premissa mais fraca?"**
>
> Escolha dos grillers pela lente da feature A (back-end leve + RSC + URL state):
> - **Eng. de Plataforma** (`receivables/page.tsx:15-63` é RSC, lê `searchParams`, depende de `payment_installments_with_status` view + RLS em `payment_plans.agency_id`)
> - **Staff Engineer** (decision toca domain repository + UI selector + URL-as-state em Next 16)

### 4.1 Eng. de Plataforma — argumentos, objeções, premissa

#### 3 argumentos a favor
1. **A1. Wiring de `?period=` é trabalho morto que vira vivo.**
   `receivables-period-selector.tsx:19-48` já gera `href=?period=...`; `receivablesPeriodRange` (`receivables-period.ts:20-38`) já calcula range; o repositório aceita `dateFrom`/`dateTo`; testes em `__tests__/payment-installments.test.ts:108-117`. Falta a página ler `searchParams.period` e passar para `selectInstallmentsForAgency`.

2. **A2. Duas promessas quebradas caem no mesmo PR.** Landing (`anonymous-home.tsx:443-449`) promete KPIs de "a receber, vencido e recebido no mês", mas `ReceivablesKpiCards` (`receivables-kpis.tsx:12-29`) filtra por mês calendário fixo. E `CustomerPaymentsPanel` (`customer-payments-panel.tsx:50`) emite `PanelActionLink href="/receivables?traveler=<id>"` que hoje aterrissa em uma página que ignora o filtro. Um PR conserta os dois.

3. **A3. Métrica primária trivialmente instrumentável.** `% sessões autenticadas em /receivables com ?period= ativo` é literalmente `parse querystring` em middleware. Não precisa analytics novo, não precisa `feature_<slug>_used` (não-objetivo respeitado). Baseline 0 é factualmente garantido porque URL é descartada.

#### 3 objeções (capangas não — estas doem)
1. **O1 — O selector descarta searchParams.** `receivables-period-selector.tsx:34` monta `href={\`${basePath}?period=${p}\`}` — **descarta todos os outros searchParams**. Resultado: usuário chega via `/receivables?traveler=Maria`, clica "Próximos 30 dias", vira `/receivables?period=next30` e o filtro por cliente evapora. Para corrigir sem client-side router: (a) selector aceita `extraParams: Record<string,string>` e faz merge no href; (b) rewrite como client component com `useSearchParams`+`usePathname`+`useRouter`. As duas mudam a natureza do componente e provavelmente o teste. **Isso não é S.**

2. **O2 — KPIs semanticamente incompatíveis com o seletor.** `computeKpis` em `payments/services/payments.ts:25-29` filtra `pending` por `isSameMonthAs(r.due_date, today)`, e `receivedThisMonthCents` por `isSameMonthAsInstant(r.paid_at, today)`. Independente de `?period=`, **os KPIs sempre olham o mês calendário corrente**. Com `?period=all`, usuário vê R$ 0,00 em "A receber este mês" e R$ 80.000 no filtro "Todos" — dissonância cognitiva. Sem corrigir `computeKpis` para receber o range, a feature piora a confiança financeira. **Recuo aqui.**

3. **O3 — `?traveler=` tem custo oculto.** `selectInstallmentsForAgency` tem **4 callers** (`payment-installments.ts:12-46`, `dashboard/services/dashboard.ts:222`, + 2 testes). Adicionar `travelerId?` no contrato exige revisar cada caller. P2 não é validado: `getCurrentAgencyId` (`_shared/current-agency.ts:30-46`) só resolve a agência do usuário. O `?traveler=` é UUID arbitrário — se for de outra agência, RLS filtra para 0 rows, mas **UX mostra "Filtrando por cliente: Maria" sem checar se Maria pertence à agência**. Não é vazamento (RLS segura), é **mentira silenciosa**.

#### Premissa mais fraca + premissa oculta
- **P5 é a fraca visível**: o componente tem o bug embutido e o consertar cresce o escopo.
- **Premissa mais perigosa = oculta**: **os KPIs (`computeKpis`) não sabem que existe um período selecionado.** Landing promete KPIs *do período* (`anonymous-home.tsx:439`), mas a função agrega independente do range. Sem alinhar, PR entrega casca e mantém miolo mentiroso.
- **P1 está mal-formulada**: `due_date` vive em `payment_installments` (`20260618100000_create_payment_tables.sql:66-79`), não em `payment_plans`. Os índices reais são `idx_payment_plans_agency(agency_id)` (linha 86), `idx_payment_installments_due_pending(due_date) WHERE status='pending'` (linha 100), `idx_payment_plans_traveler(traveler_id)` (`20260618110002` linha 16). Para `?traveler=`, índice já existe. Para `?period=`, o partial em `due_date` cobre `pending` mas em `overdue` o partial não atende. P1 não é verdadeira nem falsa — **está mal formulada**.

#### Decisão síntese (Eng. Plataforma)
**Parcial.** Cinco ajustes obrigatórios:
1. Corrigir selector para preservar searchParams.
2. Tornar `computeKpis` ciente do range + rebatizar labels.
3. Validar `?traveler=` pertence à agência ativa antes do chip.
4. P6: fallback silencioso para `?period=invalid`.
5. Reescrever P1: o índice composto hipotético nem faria sentido em `payment_plans`; ponto de atenção real é o partial `idx_payment_installments_due_pending` em `overdue`.

Sem isso, o PR vira demo visual que passa em unit e falha em dogfood. Com isso, ≥ S honestamente M.

### 4.2 Staff Engineer — argumentos, objeções, premissa

#### 3 argumentos a favor
1. **A1. Scaffolding literalmente abandonado.** `receivables-period-selector.tsx:19-48` renderiza, tem `aria-current` + `min-h-11`, mas **zero importadores** (grep confirma). Service `receivablesPeriodRange` em `receivables-period.ts:20-39` com testes verdes. Componente congelado desde o último ciclo. Conectar é **recompor código testado**, não criar.

2. **A2. Promessa quebrada rastreável.** `customer-payments-panel.tsx:50` emite `PanelActionLink href="/receivables?traveler=<id>"`. A página (`receivables/page.tsx:15-42`) **não lê `searchParams` em lugar nenhum** (grep confirma). A landing vende KPIs (`anonymous-home.tsx:443-449`); URL joga fora o único link que leva o agente até ela com contexto. **Bug, não feature.**

3. **A3. Anatomia lockada não violada.** Sem migration, sem RPC, sem schema novo, sem re-export no barrel. É 1 página + 1 schema `z.enum(RECEIVABLES_PERIODS).max(8)` em `payments/schemas/` + 1 argumento opcional em `selectInstallmentsForAgency` (`payment-installments.ts:12-46`). Índices relevantes já existem. PR proporcional a bugfix.

#### 3 objeções + bônus
1. **O1. Escalada de anti-pattern.** Selector ficou pronto e ficou 1 ciclo inteiro sem ser plugado — evidência de **componentes shippáveis nunca integrados**. Adicionar `?traveler=` sem criar helper centralizado (`parseReceivablesSearchParams(params): {period, traveler, status, query}`) transforma `receivables/page.tsx` no próximo alvo de copy-paste. Em 2 meses: 4 query params, 3 zod inline, zero contrato.

2. **O2 — Duas fontes de verdade.** `receivables-list.tsx:31-32` mantém `statusFilter` e `query` em `useState` puro. PR soma `?period` (server, URL) e `?traveler` (server, URL) na mesma superfície. Resultado operacional: agente clica "Vencidos" com `?traveler=xyz` aberto, filtra client-side — qualquer reload/spa-nav que reescreva a URL **sobrescreve o filtro de status** porque ele nunca esteve na URL. **Duas fontes de verdade na mesma tela, sem invariante explícito.** PR adiciona mais um vetor sem atacar a raiz (todos os filtros deveriam viver na URL, ou nenhum deveria).

3. **O3 — Premissa "URL state é SSR-amigável, sem flicker" é falsa em Next 16.** A página hoje é implicitamente static-renderable (não lê `searchParams`, não importa `cookies`). Adicionar `searchParams: Promise<{...}>` em Next 16 marca o segmento como **dynamic** e mata o cache de página inteira. O selector (`receivables-period-selector.tsx:32-44`) usa `<Link href="?period=...">` puro — cada clique força refetch server-side da lista + KPIs + view joinada. Hoje renderiza 1x/sessão autenticada; com mudança, **N vezes por sessão**, recomputando `computeKpis(receivables, today)` no servidor. Para `/receivables` em fechamento mensal, é regressão de TTFB que não aparece em lint/typecheck/coverage. **Ninguém vai detectar até alguém medir TTFB.**

4. **Bônus. Duplicação funcional nasce aqui.** Já existe `selectUnpaidInstallmentsForTraveler(agencyId, travelerId, {limit?})` em `payment-installments.ts:53-72` que **filtra `paid` e `canceled` no servidor** (linha 67). PR adiciona `travelerId` ao `selectInstallmentsForAgency` em vez de reaproveitar — semânticas diferentes para mesmo caso (Customer 360 mostra só unpaid; página de recebíveis mostra tudo). Quando alguém adicionar "ordenar por valor" ou "filtro por moeda", bifurca.

#### Premissa mais fraca + premissa oculta
- **P5 fraca visível** (ortogonalidade entre `?traveler=` e troca de período).
- **Premissa oculta que deveria estar na lista: P7 — contrato de cache/dynamic rendering em Next 16.** A página atual é static-renderable; adicionar `searchParams` muda para dynamic, **invalidando cache de página em toda navegação**. Combinação: dynamic rendering + query sem índice em `(traveler_id, agency_id, due_date BETWEEN)` = regressão de TTFB em fechamento mensal. **Não está em P1-P6 e deveria estar antes do PR abrir.**

#### Decisão síntese (Staff Engineer)
**Parcial.** Quatro ajustes antes do merge:
1. Definir e documentar P7 (contrato de render + índices) — ou aceitar dynamic + adicionar índice `(traveler_id, agency_id)` em `payment_plans`, OU marcar como `dynamic = "force-static"` com `unstable_cache` segmentado por (period, traveler, agency).
2. Resolver a inconsistência de camadas antes de adicionar mais um filtro URL: ou (a) migrar `statusFilter` e `query` para URL criando `parseReceivablesSearchParams` único, ou (b) declarar filtros client são efêmeros por design e mover `ReceivablesToolbar` para o PageHeader server.
3. Decidir entre `selectInstallmentsForAgency({travelerId})` vs `selectUnpaidInstallmentsForTraveler` — ou consolidar via flag `{paidHidden: boolean}`, ou documentar divergência por escrito.
4. Bloquear até existir teste RSC de `searchParams` malformado (`?period=garbage`, `?traveler=not-uuid`).

Sem esses quatro, parcial regride para não em 90 dias — métrica primária vira tráfego de N cliques por sessão, agente volta ao WhatsApp.

### 4.3 Síntese — Fase 4

| Tema | Eng. Plataforma | Staff Engineer | Convergente? |
|---|---|---|---|
| Direção (resolver duas promessas quebradas) | ✅ a favor (A1-A3) | ✅ a favor (A1-A3) | **SIM** |
| Selector descarta searchParams | O1 | (implícito em O2 + P5) | **SIM — bug real** |
| `computeKpis` hardcoded ao mês | O2 | (implícito em A3 "landing promete do período") | **SIM — coerência de KPI obrigatória** |
| `?traveler=` validação multi-tenant | O3 | — | só Eng. Plataforma |
| Inconsistência de camadas URL vs `useState` | (mencionada em P5) | O2 | **SIM — invariante explícita necessária** |
| Página vira dynamic + sem índice | — | O3 + P7 | **SIM — só Staff** |
| Duplicação funcional repository | — | Bônus | só Staff |
| Helpers centralizados (`parse*`) | implícito | O1 explícito | **SIM — YAGNI agora vai cobrar em 2 meses** |
| Fallback `?period=invalid` | ajuste 4 | ajuste 4 | **SIM** |

**Decisão síntese**: a **direção segue válida**. Nenhum dos grillers voltou contra a feature. Mas o escopo S é mentiroso em pelo menos quatro frentes que se reforçam:

1. **Plumbing do URL state precisa de helper unificado** (selector que preserva params + parser de `searchParams` testado em RSC), senão P5 e inconsistência de camadas explodem juntas.
2. **`computeKpis` precisa ser refatorado para aceitar range** (ou KPI labels re-rotulados por período). Caso contrário, a feature **piora** a confiança financeira ao invés de consertá-la.
3. **Validação multi-tenant de `?traveler=` antes do chip** para não mentir silenciosamente quando UUID é de outra agência.
4. **Contrato de cache/render + escolha do índice** (P7) — caso contrário regressão de TTFB no fechamento mensal.

**Próxima fase vai**: H1 vira 4 fatias verticais menores. H2 (separada) tem o helper de URL state. H3 cobre `computeKpis`. H4 cobre validação de tenant + migração de índice se faltar. Possivelmente uma fatia H0 que isola o selector antes do H1 para o usuário já interagir com período isoladamente, ainda que com bug do `?traveler=`.

**3 perguntas concretas que vão pra Fase 5:**
- **P-5.1.** A ordem H1 → H2 → H3 → H4 é a que minimiza "efeito de demo que passa em unit mas falha em dogfood"? Ou H2 (helper unificado) deveria vir antes para que H1, H3, H4 todos o usem?
- **P-5.2.** A escolha de helper de URL state deve ser local a `receivables/` (1 helper em `_lib/parseReceivablesSearchParams.ts`) ou transversal (`src/lib/url-state/` que aceita specs de cada página)? Isso mexe com `customers/`, `trips/[id]/submissions`, etc.
- **P-5.3.** O fix do `computeKpis` é refator de assinatura (`computeKpis(receivables, range, today)`) ou criar nova função `computeKpisForRange(...)` mantendo a original? A original tem caller apenas em `receivables-kpis.tsx` — pode ser inline, mas criar a nova cresce o barrel do domínio.

---

## Fase 5 — Grill #2 "O plano aguenta?"

> Antes do grill, `plan.md` ganhou rascunho **DRAFT** (substituído na Fase 6).
> Mesmos grillers da Fase 4 mantidos. Justificativa de 1 linha: o grill #2 testa
> **se o plano aguenta as correções da Fase 4**, então os grillers precisam do
> contexto que acabou de ser levantado.
> Pergunta canônica: **"Qual história vai quebrar o plano? Qual é inflação de
> escopo? Qual deveria vir primeiro? Qual é a ordem de dependência real?"**

### 5.1 Eng. de Plataforma (Grill #2) — síntese

#### 1. História que vai quebrar o plano
**H3 referencia função inexistente.** Plano cita `selectTravelerForAgency(agencyId, travelerId)` como "reuso do travelers repositório", mas o nome **não existe** em `src/domains/travelers/repositories/travelers.ts:14-28`. Existem só `selectTravelerById` (sem `agencyId`) e `selectTravelerByEmail`. Resultado: ou H3 cria uma terceira função (deveria ser **H3a** explícito), ou cai em `selectTravelerById` e silencia a validação multi-tenant que o próprio Grill #1 apontou como obrigatória (O3 da Fase 4). **Contrato da história está vago e vai ser resolvido pelo caminho errado.**

Adicional: `receivables-period-selector.tsx:34` monta `${basePath}?period=${p}`. H1 precisa **substituir `?period=`** no merge, não só concatenar. Semântica do merge **não foi fixada** — vai divergir entre teste e produção.

#### 2. Inflação de escopo
**H2 é vertical demais e semanticamente ambíguo.**
- `toReceiveThisMonthCents` (linha 27) — mês calendário;
- `receivedThisMonthCents` (linha 20) — mês calendário do pagamento;
- `overdueCents` (linha 23) — **status-driven** (`effective_status === "overdue"`), não date-driven;
- `totalContractedCents` (linha 32) — por plano.

Plano diz "restritos ao range" + "renomeados" mas **não diz o que `overdueCents` faz em `?period=next30`**. Três interpretações plausíveis e nenhuma escolhida. Corte:
- **H2a** — service: `computeKpis(receivables, range, today)` com decisão explícita por métrica.
- **H2b** — `receivables-kpis.tsx` aceita `period` e mapeia labels via switch.

#### 3. Ordem de dependência real
**`H0 → H1 + H2 + H3 → H4` está parcialmente errada.**
- **H3 → H0 não documentada.** H3 consome `parseReceivablesSearchParams`. Não pode rodar em paralelo a H0.
- Ordem real: **H0 → (H1 ‖ H2a) → H3a+H3b+H2b → H4**.
- **H1 ↔ H0 (ciclo potencial).** H1 faz merge; H0 pode expor helper. Se H1 implementar merge próprio, fica órfão. Mitigação: "H1 usa merge local; H4 padroniza via H0".

#### 4. Histórias faltando (Plataforma)
- **H5 — Alinhamento de cache invalidation.** Hoje `cache-tags.ts:18-25` invalida `/travelers`, `/dashboard`, `/trips/<id>` — **não `/receivables`**. Action `payInstallment` em `actions.ts:72` chama `revalidatePath("/receivables")` direto, fora do helper. **Duas fontes concorrentes; PR precisa escolher.**
- **H6 — Telemetria real.** `console.info` em RSC por render é ruído, não métrica. Sem bucket diário agregável, métrica primária (≥25% sessões com `?period=` em 30d) não pode ser validada.
- **H7 (opcional) — `react.cache()` em `selectInstallmentsForAgency`.** Sem cache de request, todo o caminho dynamic lê DB uma vez — ok hoje, mas se layout filho passar a chamar mesma query no mesmo request, cada render vira 2 fetches. Wrap com `cache()` agora custa 1 linha e evita refactor depois.

#### 5. Histórias a dividir
- **H2 → H2a + H2b**.
- **H3 → H3a + H3b + H3c**: H3a (repo `traveler_for_agency`), H3b (adapter página + validação tenant), H3c (`ClearableFilterChip`).
- **H4 também está gordo**: H4a = wire-up (page passa a consumir tudo), H4b = testes RSC.

#### 6. Riscos residuais novos
- **Risco A — TTFB `?traveler=X + ?period=next30` no fechamento mensal.** Partial `idx_payment_installments_due_pending` cobre `status='pending'` mas não `(pending OR overdue) AND due_date BETWEEN AND traveler_id=?`. View recomputa `effective_status` por linha. Combinado com `force-dynamic`, cada clique no selector dispara scan via view + RLS join em `payment_plans`. **Mitigação concreta:** medir TTFB p95 em staging com `pg_stat_statements` para a query antes de P7 virar prod; se > 100ms p95, abrir migração `CREATE INDEX CONCURRENTLY (traveler_id, due_date)`.
- **Risco B — `traveler_id` está em `payment_plans`, não em `payment_installments`.** Filtro de H3a é `.eq("payment_plans.traveler_id", X)`. Sem isso, runtime erro 42703.
- **Risco C — Landing `anonymous-home.tsx:443-449` promete KPIs "no mês".** Se algum link propaga `?period=next30` ou similar, KPIs divergem. Mitigação: confirmar `grep -r "/receivables?period="` em `src/`.

**Gatilho de aborto sugerido:** se query da página receivables (com `?traveler=X` + `?period=next30`) ultrapassar 200ms p95 em staging na primeira semana de canário, **abortar H3+H4**, reverter e abrir migração de índice antes de retomar.

#### Síntese
**Plano aprovado: parcial.** Direção e correções da Fase 4 sólidas; P1/P7/P8/P9 bem absorvidas. Mas três coisas vão falhar em review sem corte: **H3 referencia função inexistente** (precisa H3a+H3b), **H2 ambíguo sobre `overdueCents`** (precisa H2a+H2b), e a **ordem esconde H3 → H0** (ordem real `H0 → (H1 ‖ H2a) → H3a+H3b+H2b → H4`). Também faltam histórias para alinhar `cache-tags.ts` e substituir "console.info" por telemetria real.

### 5.2 Staff Engineer (Grill #2) — síntese

#### 1. História que vai quebrar o plano
**H2 vai quebrar.** `ReceivablesKpis` em `src/domains/payments/types.ts:48-53` permanece com `toReceiveThisMonthCents`/`receivedThisMonthCents`. Quando `?period=all`, `toReceiveThisMonthCents` agrega tudo `pending` no range, **não** "este mês". **Tipo mente silenciosamente** — reler em 30 dias = bug regressivo.

Evidências:
- `types.ts:48-53` mantém os 4 nomes atuais; renomeação não está no escopo de H2 (`plan.md:55-57` fala em "estender `ReceivablesKpis`").
- `receivables-kpis.tsx:11-29` tem labels hardcoded.
- `__tests__/payments.test.ts:46-66` ancora 2 testes (`toReceiveThisMonthCents === 80_00`) na semântica "mês atual". Teste "back-compat" do DRAFT não está escrito.

Custo do conserto: +1 arquivo tocado (`types.ts`), +1 prop no `ReceivablesKpiCards` (`activePeriod`), +6 testes a editar.

#### 2. Inflação de escopo (Staff)
- **H3 mal fatiada em fatia vertical.** 3 concerns distintos (repository/RLS, adapter/segurança, UI/componente) — reviewer diferente para cada.
- **H4 inflado.** Pipeline de 7 bullets + 8 testes RSC + empty state + dynamic export + comentário. **Mover 6 dos 8 testes** para H0, H1, H2, H3 — cobertura duplicada. Deixar em H4 só os 2 que dependem de integração.
- **Teste "parse(parse(x)) === parse(x)" em H0** é over-spec para parser puro e idempotente. Remover.

#### 3. Ordem de dependência real (Staff)
**Refuta parcialmente.** H0 → H1+H2+H3 → H4 quase certo, mas H0 não bloqueia H1.
- **H1** toca só `receivables-period-selector.tsx:32-44`. Não importa nada de H0. PR paralelo viável.
- **H2** toca `payments.ts`, `types.ts`, `receivables-kpis.tsx`. Não importa nada de H0.
- **H3** repository arg e chip não dependem de H0. Só adapter na página depende.
- **H4** é o único que realmente depende de H0. É o único que integra.

Ordem real sugerida:
- **H1, H2, H3 em paralelo** (arquivos distintos) — sem H0.
- **H4 depois**, com H0 **inline** (helper como concern de H4).

Benefício: **H0 desaparece do roadmap.** Helper só ganha vida quando a página o usa. Caso vire duplicado com outra tela no futuro, refatora-se para `src/lib/url-state/` naquela história.

#### 4. Primitivo vs ad-hoc
**YAGNI — `src/lib/url-state/` agora? Não.**
1. AGENTS.md é explícito: `src/lib` não pode conter regras de produto. Helper genérico pode viver lá, mas só **depois** de existir 2º caller que justifique.
2. Grill #1 O1 acertou no sintoma mas errou na cura — selector ficou 1 ciclo sem ser plugado, mas a cura não é "criar helper central antes do uso"; é "medir se 1 ciclo vira 2, e aí centralizar".
3. Custo do primitivo genérico é desproporcional agora — exige decisões de design sem 2º caller.

Recomendação: H0 helper local em `app/(app)/receivables/_lib/parse-receivables-search-params.ts` **dentro do H4**, não como PR separado.

#### 5. Histórias faltando (Staff)
- **H5 — Empty state contextual.** `<ReceivablesEmpty kind="no-data">` é genérico. Sem `context?: { travelerName?: string; period?: ReceivablesPeriod }` para cenários reais (cliente recém-cadastrado sem parcelas, ou agência nova com `?period=all`), agente interpreta como bug.
- **H6 — Instrumentação de fricção de recarregamento (gatilho de P9).** P9 adia migração client→URL "medido via metric-proxy" — mas instrumentação **não está** no DRAFT. Sem `console.info` server-side contando reloads com `?period=?traveler=` vs sem, P9 vira decisão adiada para sempre.

#### 6. Risco residual novo (Staff)
- `searchParams` é `Promise<{...}>` em Next 16. Esquecer `await` faz `parseReceivablesSearchParams` receber `Promise<{...}>` em vez do objeto, `safeParse` cai no fallback silencioso `month` — **teste passa, feature quebra**. Cobertura: teste RSC explícito `await searchParams` no wiring.
- `dynamic = "force-dynamic"` invalida cache de página e de qualquer layout pai. Sem `unstable_cache` segmentado por `(agencyId, period, travelerId)`, todo clique reroda query + KPIs server-side. **Deveria ter `pg_stat_user_indexes.idx_scan` antes/depois e `console.time` server-side na primeira semana.** Gatilho: `>500ms` TTFB p95 por 3 dias consecutivos → rollback + migração.
- **Duplicação funcional não tratada**: `selectUnpaidInstallmentsForTraveler` (`payment-installments.ts:53-72`) já faz `travelerId` + `agency_id` + `pending|overdue`. Adicionar `travelerId?` em `selectInstallmentsForAgency` cria 2 caminhos para mesmo caso. Dívida explícita.

#### Síntese (Staff)
**Parcial.** DRAFT acertou direção e não-objetivos. Mas vai entregar **tipo mentiroso**, **H3 indivisível** (3 concerns sob 1 história), **H4 inchado** (8 testes RSC duplicando unit), **H0 órfão**, e **dois vazios** (empty state contextual, instrumentação P9). Custo do fix é baixo — renomear 2 campos no tipo, dividir H3, mover 6 testes para origens, sugar H0 dentro de H4, adicionar H5+H6. Sem esses 5 ajustes, PR passa lint/typecheck/coverage e ainda degrada a confiança financeira que promete restaurar.

### 5.3 Cruzamento Grill #2 — convergência e divergência

| Tema | Plataforma | Staff | Resolução (Fase 6) |
|---|---|---|---|
| H3 referencia função inexistente | O1 crítico | O2 crítico (3 concerns) | **Dividir em H3a+H3b+H3c** ✅ |
| H2 ambíguo + tipo mentiroso | O2 crítico | O1 crítico | **Dividir em H2a (service + rename) + H2b (UI labels)** ✅ |
| Ordem real | `H0 → (H1 ‖ H2a) → H3a+H3b+H2b → H4` | `H1‖H2‖H3 → H4 (H0 inline)` | **Compromisso: H1‖H2a‖H3a paralelos → H2b‖H3b‖H3c‖H5 → H4 (H0 inline) → H6** |
| H0 órfão | manter mas documentar ciclo | sugar em H4 | **Sugar H0 dentro de H4** (Staff tem razão arquitetural) |
| P11 `await searchParams` | implícito | risco explícito | **Teste RSC explícito em H4** ✅ |
| Cache/`cache-tags` alinhamento | H5 (Plataforma) | (não aborda) | **Adicionar H6 (consolidação + cache + unwrap + instrumentação P9)** ✅ |
| Telemetria real vs `console.info` | H6 (Plataforma) | (incorpora em H6 do Staff) | **Consolidado em H6** (console.info 30d + RFC para provedor) ✅ |
| Empty state contextual | não aborda | H5 (Staff) | **Adicionar H5** ✅ |
| Duplicação `selectUnpaidInstallmentsForTraveler` | não aborda | risco residual | **Documentar divergência em JSDoc + flag `unpaidOnly?: boolean` em história futura fora do PR** ✅ |
| Helper `src/lib/url-state/` | não aborda | YAGNI explícito ("não criar") | **Concordado: fica local em `_lib/` de receivables** ✅ |
| `react.cache()` em select | H7 (opcional) | não aborda | **Adicionar a H6** ✅ |
| `overdueCents` em `?period=next30` | (não endereçado explicitamente) | (não endereçado explicitamente) | **H2a explicita: overdue range = `effective_status='overdue' AND due_date ∈ range`** ✅ |
| Landing promete KPIs "no mês" | Risco C | não aborda | **Verificar `grep /receivables?period= src/` antes do merge + guardar link da landing em ADR** ✅ |

### 5.4 Síntese — Fase 5

Plano DRAFT passou Grill #2 como **parcial** em ambos os grillers. **Nenhum veto** — só cortes e reorganização. Refatorações obrigatórias antes de congelar:

**Cortes estruturais:**
1. **H2 → H2a + H2b.** Service rename + UI labels.
2. **H3 → H3a + H3b + H3c.** Repository + page adapter + chip.

**Acréscimos:**
3. **H5 — `<ReceivablesEmpty>` contextual.**
4. **H6 — Consolidação `cache-tags.ts` + `react.cache()` + instrumentação P9 + dívida documentada de `selectUnpaidInstallmentsForTraveler`.**

**Sucata + reorganização:**
5. **H0 sugar dentro de H4.** Não vira história separada; helper é concern do wiring da página.
6. **H4 enxugar** para ≤ 40 linhas de wiring + 2 testes de integração; 6 testes migram para histórias de origem.
7. **Remover over-spec "parse(parse(x)) === parse(x)"** de H0 (e de H4 uma vez que H0 morre lá dentro).

**Riscos com mitigação:**
8. **P10 — `traveler_id` em `payment_plans`**, filtro via `!inner` join.
9. **P11 — `await searchParams`** explícito em teste RSC.
10. **Risco TTFB** — gatilho de aborto `p95 > 200ms` em staging → migração de índice em história separada.

Plano final reescrito em **`plan.md` sem flag DRAFT** na Fase 6.

---

## Fase 6 — Plano Final

> `plan.md` foi reescrito em 2026-06-30 com:
> - H0 sugar dentro de H4 (helper interno).
> - H2 → H2a (service + rename tipo `ReceivablesKpis`) + H2b (UI labels).
> - H3 → H3a (`selectTravelerForAgency` em travelers) + H3b (adapter página + repo arg) + H3c (`ClearableFilterChip`).
> - H5 (`<ReceivablesEmpty>` contextual).
> - H6 (`cache-tags.ts` + `react.cache()` + instrumentação + dívida documentada).
> - H4 enxugado: ≤ 40 linhas de wire-up + 2 testes de integração; 6 testes migram para origem.
> - Riscos P10/P11/Risco TTFB com mitigação concreta.
> - Sem flag DRAFT.
> Daqui em diante, `plan.md` é lido, não reescrito — qualquer mudança vira nova entrada em `## Decisões`.



