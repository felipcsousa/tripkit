# Payments MVP — Design

**Status:** Aprovado em 2026-06-18.
**Escopo:** MVP-1 desta proposta. MVP-2 e MVP-3 detalhados em seções próprias para releases futuros.

## Goal

Permitir que, após a transição de um lead para `won`, o dono da agência tenha uma maneira de acompanhar datas de cobrança, quanto falta pagar (por submission e rateio por viajante) e quanto cada viagem já está faturada vs. recebido.

## Decisões locked

| Item | Decisão |
|---|---|
| Trigger de criação do plano | Transição para `won` (com `closed_value_cents` no metadata) |
| Origem do valor total | `submission_status_history.metadata.closed_value_cents` |
| Granularidade do plano | Por submission (1 booking = 1 plano) |
| Per-traveler breakdown | View derivada: `remaining / party_size`. Rotulada "rateio igualitário". |
| Sinal (entrada) | Suportado — `deposit_cents` é a primeira parcela |
| Pagamento parcial | **Forçar igual no MVP.** `paid_amount_cents === amount_cents` sempre |
| Duas métricas no `/receivables` | Contratado (todas parcelas) e Recebido (só pagas) |
| `overdue` | Computado em view (`pending AND due_date < today`), não armazenado |
| Currency | Snapshot do `trip_groups.currency`. MVP BRL-first; campo `char(3)` permite futuro. |
| Rota | `/receivables` (en). Label UI em PT-BR ("Recebíveis"). |
| Atomicidade | 1 função PL/pgSQL (`transition_to_won_with_payment_plan`) — não 2 RPCs |
| `payment_method` enum | `pix \| credit_card \| boleto \| transfer \| cash \| other` |
| Slicing | 3 releases separados: MVP-1 (`/receivables`) · MVP-2 (trip + lead) · MVP-3 (dashboard) |

## Modelo de dados

### `payment_plans`

```
id                    uuid pk
submission_id         uuid fk trip_submissions unique
agency_id             uuid fk agencies  (denormalizado p/ RLS)
total_cents           bigint > 0
currency              char(3) default 'BRL'
deposit_cents         bigint >= 0
installment_count     int >= 1
first_due_date        date
payment_method        enum
notes                 text
archived_at           timestamptz nullable
created_at            timestamptz
created_by            uuid fk profiles
check                 installment_count = 1 OR deposit_cents < total_cents
```

### `payment_installments`

```
id                    uuid pk
payment_plan_id       uuid fk payment_plans
position              int >= 1
due_date              date
amount_cents          bigint > 0
status                enum (pending|paid|canceled)
paid_at               timestamptz nullable
paid_amount_cents     bigint > 0 nullable  -- MVP: sempre = amount_cents
paid_method           enum nullable
receipt_url           text nullable
notes                 text nullable
unique                (payment_plan_id, position)
```

### View `payment_installments_with_status`

Computa `effective_status`:
- `overdue` se `status = 'pending' AND due_date < current_date`
- caso contrário, mantém `status`

Usada em todas as queries de UI. Sem cron, sem dados stale.

### RLS

Ambas as tabelas com `agency_id` policy via `agency_members`. SELECT/INSERT/UPDATE permitidos. DELETE bloqueado (audit trail).

## Função PL/pgSQL

### `transition_to_won_with_payment_plan(p_submission_id, p_metadata, p_user_id, p_plan jsonb, p_installments jsonb) → uuid`

`security definer`, `set search_path = public`, executa em transação única:

1. **Ownership check:** `agency_members` valida `p_user_id` × submission's agency.
2. **Valida:** `p_plan.total_cents === p_metadata.closed_value_cents`.
3. **UPDATE** `trip_submissions` status → `won`.
4. **INSERT** `submission_status_history` com metadata.
5. **INSERT** `payment_plans`.
6. **INSERT** `payment_installments` em batch (um `insert ... values (...), (...)`).
7. **Retorna** `payment_plans.id`.

`revoke ... from public;` + `grant ... to authenticated;`.

### Backfill (na mesma migration)

Para `status = 'won'` existentes sem `payment_plans`:
- Plano com `deposit = 0, installment_count = 1, first_due_date = today, payment_method = 'other'`.
- 1 parcela com `amount_cents = total_cents, due_date = today, status = 'pending'`.

`on conflict (submission_id) do nothing` para idempotência.

## Serviço puro: `generateInstallments`

`src/domains/payments/services/generate-installments.ts`. Função pura, 100% coberta por testes:

```
input:  { totalCents, depositCents, installmentCount, firstDueDate, today }
output: { position, dueDate, amountCents }[]
```

- Position 1: `dueDate = today`, `amountCents = depositCents`.
- Positions 2..N: `dueDate = firstDueDate + (i-2) × 30 dias`, `amountCents = floor((total - deposit) / (count - 1))`.
- Última parcela absorve diferença de centavos (invariante: `Σ amount_cents === total`).
- `count === 1`: position 1 = total cheio, `dueDate = firstDueDate`.
- `deposit === 0`: position 1 vira a primeira parcela normal com `firstDueDate`.

Edge cases testados: count=1, deposit=0, leap year em Feb 29, total=0 (throw), rounding remainder.

## Domínio `payments`

```
src/domains/payments/
├── index.ts                       -- schemas, tipos, generateInstallments apenas
├── queryKeys.ts                   -- two-level factory
├── repositories/
│   ├── payment-plans.ts
│   ├── payment-installments.ts
│   └── transition-to-won.ts       -- RPC wrapper
├── services/
│   ├── generate-installments.ts   -- puro
│   ├── payments.ts                -- agregações (KPIs)
│   └── archive-on-status-change.ts
├── schemas/
│   ├── payment-plan.ts
│   └── installment.ts
├── actions.ts                     -- 'use server'; payInstallment, generatePlanManually, archivePlan
└── __tests__/
```

**Regra de barrel:** `index.ts` NÃO re-exporta actions, repositories, ou server-only modules. ESLint check verifica.

## UI — `/receivables`

### Estrutura

- `PageHeader` com `hidePrimaryAction` quando vazio.
- 3 KPIs (`<dl>`/`<dt>`/`<dd>`):
  - **A receber este mês** — `pending AND due_date in current month`.
  - **Em atraso** — `pending AND due_date < today`.
  - **Recebido este mês** — `paid AND paid_at in current month`.
- Filtros (em Drawer no mobile, inline no desktop):
  - Período (próximos 7/30/60/90/custom)
  - Status
  - Viagem

### Lista responsiva

- **Desktop (≥ md):** tabela — Vencimento · Cliente · Viagem · Parcela (n/N) · Valor · Status · Ações.
- **Mobile (< md):** cards — vencimento (título) · cliente + viagem (apoio) · valor + badge · botão "Registrar pagamento" full-width.
- 44x44px mínimo em touch targets.

### Mark-as-paid

`ResponsiveSurface` (Dialog desktop / Drawer mobile). Campos:
- Valor pago (default = parcela, **bloqueado** no MVP)
- Data do pagamento (default = hoje)
- Método de pagamento
- Comprovante (URL opcional, validada `https:` only)

### Empty states (3 variantes)

- `no-data`: "Você ainda não tem recebíveis. Quando um lead for marcado como ganho, o plano aparece aqui."
- `no-results`: "Nenhum resultado para os filtros." + botão Limpar.
- `legacy-no-plan`: "Seus leads ganhos ainda não têm plano." + botão Sincronizar (chama `generatePlanManually`).

### Loading

`loading.tsx` com skeleton que espelha 3 KPIs + filtros + 5 rows/cards.

### Bottom nav

Adicionado como item 5 (`Recebíveis`). Demote do existente se necessário para caber.

## Actions MVP-1

| Action | Propósito |
|---|---|
| `payInstallment({ installmentId, paidAt, paidMethod, receiptUrl })` | Marca parcela como paga. `paid_amount_cents = amount_cents` enforced. |
| `generatePlanManually({ submissionId, depositCents, installmentCount, firstDueDate, paymentMethod, notes })` | Cria plano para legados sem plano. |
| `archivePlan({ planId, reason })` | Marca plano como archived + parcelas pending como canceled. |

Todas server actions com `'use server'` no topo, error sanitization (strings estáticas localizadas, sem `error.message`).

## MVP-2 (release seguinte)

- **Trip overview card** "Financeiro da viagem" usando `Panel`. Contratado / Recebido / Saldo. Link "Ver todos" → `/receivables?trip={id}`.
- **Lead detail seção** "Plano de pagamento" no drawer quando `status === 'won'`. Lista das parcelas + mark-as-paid + arquivar plano.
- Requer coordenação com `feat/lead-detail-and-metrics-impl` (slot no drawer).

## MVP-3 (release futuro)

- Dashboard card "Recebimentos do mês" ao lado de "Receita do mês".
- Receita continua aproximada (metadata); recebimentos usa `payment_installments.paid_at`.
- Label claro: "Recebimentos confirmados no mês".

## Conflito de merge

Dependência dura: `feat/lead-detail-and-metrics-impl` deve mergear em main **antes** do MVP-1, porque introduz:
- `transition_submission_status` RPC (a nova função depende dela conceitualmente, embora seja standalone no SQL)
- Status `won` no enum
- `closed_value_cents` no metadata (obrigatório para `won`)
- View `submission_current_state` (que pode reaproveitar para joins)

Sequência de PRs:
1. PR-1: `feat/lead-detail-and-metrics-impl` → main
2. PR-2: `feat/payments-mvp-1` → main (migration + RPC + `/receivables`)
3. PR-3: `feat/payments-mvp-2` → main (trip + lead)
4. PR-4: `feat/payments-mvp-3` → main (dashboard)

Cada migration commitada antes do `supabase db push`.

## Testes

| Alvo | Cobertura |
|---|---|
| `generate-installments.ts` | 100% linhas e branches |
| `services/payments.ts` (agregações) | 100% |
| `actions.ts` | Mock Supabase + auth boundary |
| Repositórios | Mock Supabase, args corretos |
| RPC `transition_to_won_with_payment_plan` | Integração test DB: happy / ownership fail / idempotência / atomicidade |
| RLS | Cross-agency test (A não vê B) |
| UI `/receivables` | Render + interação + skeleton + 3 empty states |
| Acessibilidade | aria em status badges, KPIs, focus management no Dialog/Drawer |

## Definition of Done (MVP-1)

- Migration única aplicada em staging
- `transition_to_won_with_payment_plan` RPC testada via integration test
- Domain `payments` completo com `index.ts` enxuto
- 3 empty states
- Mobile < md: cards; desktop ≥ md: tabela
- Mark-as-paid via `ResponsiveSurface`
- `loading.tsx` com skeleton
- `/receivables` no bottom nav
- Coverage: linhas ≥ 75%, branches ≥ 70%
- `npm run lint && npm run test:coverage && npm run build` todos passam

## Out of scope (registrar como issues)

- Edição de parcelas pós-criação
- CSV/PDF export
- Templates de plano por agência
- Payment gateway (Pix automático, Stripe, etc.)
- Notificações por e-mail/WhatsApp
- Multi-currency conversion
- Reconciliação bancária
- Self-service payment URL para viajantes
- Comissão por vendedor
- Aging report / fluxo de caixa projetado