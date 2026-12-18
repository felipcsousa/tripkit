# Sherdb (TripKit)

Back-office operacional para **agências de viagem que organizam viagens em grupo**: capta interesse por formulário público, qualifica leads, fecha vendas e acompanha o recebimento de parcelas em um único lugar.

**Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Supabase (Postgres, Auth, RLS, RPCs), Tailwind CSS 4, primitivos base-ui/shadcn, Zod, Vitest + Testing Library.

## Galeria

![Tela de login do Sherdb](docs/screenshots/login.png)

*Tela de login rodando localmente com Next.js.*

## O que resolve

O operador de uma agência pequena ou média normalmente vive um patchwork de WhatsApp, planilha e memória. O Sherdb centraliza o ciclo de vida da viagem em grupo:

- **Formulário público de interesse** por agência/viagem, com builder de campos estilo Tally (drag-and-drop, campos customizados, arquivamento e layout mobile).
- **Pipeline de leads:** captação, visualização detalhada, notas, histórico, templates de mensagem e próxima ação.
- **Viagens e grupos:** datas, vagas, preço fechado, status da viagem e página pública.
- **Recebíveis e pagamentos:** planos de pagamento, parcelas, cobrança e visão de valores a receber.
- **Configurações da agência:** identidade, mensagens, equipe e onboarding operacional.
- **Blog e área pública** com rotas públicas e SEO.

## Destaques de engenharia

- **Arquitetura por domínios:** `src/domains/<domínio>/` com `schemas/`, `actions.ts`, `repositories/`, `services/` e testes próximos ao código; `src/lib/` contém apenas infraestrutura transversal.
- **Multi-tenant com RLS:** políticas no Postgres separam dados por agência; funções RPC públicas controlam o envio de formulários; service role/secret key fica restrita ao servidor.
- **Segurança em profundidade:** CSP e headers em `src/proxy.ts` (middleware do Next 16), validação Zod com `.max()` antes de regex (proteção contra ReDoS), erros sanitizados em server actions, rate limit e auditorias de segurança documentadas.
- **UX editorial e mobile-first:** sistema visual próprio com Fraunces/Manrope/Geist Mono, drawers e bottom sheets no mobile, skeletons por rota, acessibilidade AA e `prefers-reduced-motion`.
- **Qualidade automatizada:** cerca de **325 testes** em Vitest, thresholds de cobertura no CI, scripts de smoke para pagamentos, RLS e hardening, lint e typecheck no quality gate.

## Rodando localmente

Requer Node 20+ e um projeto Supabase.

```bash
npm ci
cp .env.example .env.local     # preencha as variáveis do Supabase
npm run dev                    # http://localhost:3000
```

Opcionalmente, aplique as migrations no projeto Supabase:

```bash
supabase db push
```

### Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key (segura para o browser) |
| `SUPABASE_SECRET_KEY` | chave server-only usada na fronteira de submissão pública |
| `CF_ORIGIN_SECRET` | segredo de origem validado em produção via Cloudflare |
| `NEXT_PUBLIC_APP_ORIGIN` | origem canônica usada em metadata, sitemap e OG |

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Next.js em desenvolvimento |
| `npm run build` / `npm run start` | build e servidor de produção |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript strict |
| `npm run test` / `npm run test:watch` | Vitest em modo single-run / watch |
| `npm run test:coverage` | cobertura v8 com thresholds (linhas ≥75%, branches ≥70%) |
| `npm run check` | lint + typecheck + testes |
| `npm run smoke:payments` / `smoke:rls` / `smoke:security` | verificações de fumaça de pagamentos, políticas RLS e hardening |

## Estrutura

```text
src/app/              App Router: rotas públicas, auth, área da agência, API e blog
src/domains/          domínios de negócio (trips, leads, travelers, payments, messaging, agencies, blog, dashboard)
src/components/       componentes de UI e primitivos
src/integrations/     clientes e tipos Supabase
supabase/migrations/  migrations SQL, RLS e RPCs
docs/                 INDEX, ADRs, auditorias, decisões e histórico de ciclos
PRODUCT.md            visão de produto, público e princípios de design
AGENTS.md             regras duráveis de desenvolvimento e documentação
design.md             regras de composição visual do app autenticado
```

## Exemplos

Fluxo de dados resumido:

```mermaid
flowchart LR
  F["Formulário público /f/<agency>/<trip>"] --> S["Server action / API"]
  S --> R[("Supabase Postgres + RLS")]
  A["Área da agência"] --> D["Domínios: trips, leads, travelers, payments"]
  D --> R
```

Serviço puro de recebíveis (testável sem banco):

```ts
import { summarizeReceivables } from "@/domains/payments/services/receivables"

const resumo = summarizeReceivables(installments)
// { activeCount, overdueCount, unpaidAmountCents, overdueAmountCents }
```

Comandos de exemplo:

```bash
npm run dev                  # app em http://localhost:3000
npm run test -- receivables  # teste focado em um domínio
npm run smoke:rls            # checagem das políticas RLS
```

## Documentação

- [PRODUCT.md](PRODUCT.md) — produto, marca, princípios e acessibilidade.
- [AGENTS.md](AGENTS.md) — convenções, lifecycle de documentação e segurança.
- [docs/INDEX.md](docs/INDEX.md) — índice navegável de specs, auditorias e decisões.
- [docs/audits/2026-07-27-security-audit.md](docs/audits/2026-07-27-security-audit.md) — auditoria de isolamento multi-tenant e RLS.

## Status

Projeto arquivado para portfólio. No diretório original aparecia como TripKit; o app consolidou o nome **Sherdb**.
