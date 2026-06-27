# Auditoria: Fallbacks genéricos, placeholders, mocks e defaults silenciosos

> **Branch:** `audit/generic-fallbacks-placeholders`
> **Data:** 2026-06-27 (re-validado pós-sync com `origin/main`)
> **Objetivo:** Mapear, classificar e propor correções para qualquer ponto
> do código que invente dados ao usuário, substitua dado ausente por valor
> aparentemente real, ou use default silencioso que mascara verdade de domínio.
> **Escopo:** Etapa 1 — mapeamento. A primeira passagem foi feita contra um
> `main` local defasado; o branch foi então rebasado sobre `origin/main`
> (que adicionou o customer directory `#20`/`#21`, o dashboard rework `#22`
> e custom fields `#19`) e os findings foram **re-validados** abaixo.

---

## Re-validação pós-sync (supersede a 1ª passagem)

A 1ª passagem foi feita contra código 4 commits atrás de `origin/main`.
Após rebase + re-validação contra o código unificado:

| Finding original | Estado pós-sync |
| ---------------- | --------------- |
| **M1** CTA `/recebimentos` no dashboard | ✅ **RESOLVIDO** — origin reescreveu o dashboard (#22); o CTA morto sumiu |
| **M2** `payment_method` default `"pix"` | ✅ **RESOLVIDO** — origin removeu o `DEFAULT_PAYMENT_METHOD` |
| **m1** `/clientes` "Em breve." | ✅ **RESOLVIDO** — origin implementou o customer directory real (#20); rota agora `/travelers` (rename aplicado nesta branch) |
| **m4** adapter descarta `destination`/preço | ✅ **RESOLVIDO** — origin passou a propagar `destination` no adapter |
| **M3, m2, m3, m5** | ⏳ Sobrevivem (ver abaixo) |

**Código novo auditado (customer directory `#20`/`#21`):** limpo. Os
fallbacks `?? 0` em `customers.ts`/`customer-detail.ts` são zeros de
agregação legítimos (traveler sem atividade = 0 receita/ganhos, igual ao
padrão do dashboard). Destaque positivo: `customer-detail-adapters.ts:89-115`
passa explicitamente `null` para `filledSpots/revenueCents` "instead of
rendering fabricated '0/X vagas' or 'R$ 0'" — exata disciplina anti-fallback.

**Rename aplicado nesta branch:** `/clientes` → `/travelers` (rotas `(app)`
+ `api`, views, símbolos `ClientesList`→`TravelersList` etc.). UI copy PT
("Clientes", "Lista de clientes") preservada. 1209 testes passam, 0 erros
de lint.

---

## Metodologia

1. Buscas amplas com `rg` sobre `src/app`, `src/components`, `src/domains`,
   `src/views`, `src/hooks`, `src/lib`, `supabase`, `.github`, `docs`
   (termos: `placeholder|fallback|mock|fake|sample|demo|dummy|hardcoded|
   temporary|lorem|ipsum|coming soon|em breve|não informado|sem nome|unknown|
   n/a|href="#"|todo|fixme` e variantes de `?? "" / ?? 0 / || ""`).
2. Leitura individual de cada ocorrência suspeita em código de produção
   (testes e `docs/plans/**` históricos foram excluídos da classificação).
3. Cruzamento contra `docs/design.md` (Placeholder Rules, Empty State,
   CTA hierarchy) e `.github/prompts/code-review.md` (Lens 2).
4. Classificação por severidade usando a escala do code-review prompt.

**Termo de calibração:** TripKit já passou por um esforço explícito de
remoção de mock data (vide `dashboard.ts`, `metric-cards.tsx`,
`payments-table.tsx`, que documentam a remoção). Por isso a maior parte
das ocorrências de `mock/placeholder` são **padrões corretos** (preview de
branding, fallback `null`, default de negócio legítimo). O relatório foca
no que **ainda** compromete a verdade de domínio.

---

## Resumo executivo (pós-sync)

| Severidade | Qtde | Resumo |
| ---------- | ---- | ------ |
| **MAJOR**  | 1    | Em-dash (`—`) escondendo traveler/trip ausentes em linha de recebível (M3) |
| **MINOR**  | 3    | Comentário stale em `format.ts`; fallbacks genéricos de identidade ("Usuario"/"U"); `paid_amount_cents ?? 0` em KPI |
| **OK**     | 11+  | Padrões verificados como corretos (sem ação), incluindo o novo customer directory |

Quatro findings da 1ª passagem (M1, M2, m1, m4) foram **resolvidos pela
origin/main** durante o sync. Nenhum **BLOCKER**.

---

## Findings — MAJOR

> **Nota:** M1 e M2 abaixo foram **✅ RESOLVIDOS pela origin/main** durante o
> sync (ver tabela no topo). O detalhe é mantido como registro histórico do
> que foi procurado e por que não se aplica mais. Apenas **M3 permanece ativo**.

### M1. ~~CTA "Ver todos" do painel "Recebimentos" aponta para rota placeholder morta~~ ✅ RESOLVIDO

- **Arquivo:** `src/app/(app)/dashboard/page.tsx:103`
- **Código:**
  ```tsx
  <Panel
    title="Recebimentos"
    action={<PanelActionLink href="/recebimentos">Ver todos</PanelActionLink>}
  >
  ```
- **Por que importa:** `/recebimentos` é uma página legacy que renderiza
  apenas `<p>Em breve.</p>` (`src/app/(app)/recebimentos/page.tsx`). A rota
  real e funcional é `/receivables` (linkada no sidebar e com página
  completa). Um CTA primário em área core do dashboard leva o usuário a um
  beco sem saída, violando o espírito de `docs/design.md` → "Placeholder
  Rules" (nenhum link shipado deve levar a `#`/destino morto). É a única
  inconsistência `/recebimentos` vs `/receivables` detectada em CTAs.
- **Correção proposta (behavior-preserving):** trocar o `href` para
  `/receivables`. Sem mudança de layout, variante ou copy.
- **Status:** ✅ RESOLVIDO — origin reescreveu o dashboard em `#22`
  (`src/domains/dashboard/`); o painel "Recebimentos" e seu CTA morto
  foram removidos. Não há mais `/recebimentos` no dashboard.

### M2. ~~`payment_method` com default silencioso `"pix"`~~ ✅ RESOLVIDO

- **Arquivo:** `src/app/(app)/receivables/_components/receivable-row.tsx:45-54`
- **Código:**
  ```ts
  const DEFAULT_PAYMENT_METHOD: Database["public"]["Enums"]["payment_method"] = "pix"
  // ...
  const paidMethod = receivable.payment_plans?.payment_method ?? DEFAULT_PAYMENT_METHOD
  ```
- **Por que importa:** `payment_method` descreve **como** um pagamento foi
  realizado. Quando o `payment_plan` existe mas `payment_method` é nulo,
  o código assume "pix" e repassa ao `MarkAsPaidTrigger`. Isso transforma
  "dado ausente" em "valor aparentemente real", exatamente o anti-padrão
  alvo desta auditoria. Um plano sem método definido indica dado incompleto
  ou migration pendente — não deve ser exibido como pix confirmado.
- **Correção proposta:** distinguir "ausente" de "pix". Quando
  `payment_method` for nulo, não pré-selecionar método no trigger (deixar o
  usuário escolher explicitamente) ou exibir a lacuna. O default "pix" só é
  seguro se houver constraint de DB garantindo non-null — confirmar schema.
- **Status:** ✅ RESOLVIDO — origin removeu o `DEFAULT_PAYMENT_METHOD`
  hardcoded; `receivable-row.tsx` já não assume `"pix"` silenciosamente.

### M3. Em-dash (`—`) esconde traveler/trip ausentes em linha de recebível

- **Arquivo:** `src/app/(app)/receivables/_components/receivable-row.tsx:65,70,75`
- **Código:**
  ```tsx
  {traveler?.full_name ?? "—"}   // linhas 65 e 70
  {trip?.name ?? "—"}            // linha 75
  ```
- **Por que importa:** Um recebível pertence sempre a um `payment_plan`,
  que pertence sempre a um `traveler` e a um `trip_group`. Um `traveler` ou
  `trip` nulo na linha significa **join quebrado**, orphan row ou falha de
  RLS/ownership — não "dado simplesmente não informado". Renderizar `—`
  trata o problema estrutural como se fosse meramente um campo vazio
  aceitável, mascarando o que pode ser bug de multi-tenancy.
- **Correção proposta:** o `—` é aceitável como fallback de exibição, mas a
  origem do nulo deve ser tratada upstream. No mínimo, logar
  server-side quando o join vier vazio para um receivable (sinal de
  anomalia), ou tornar o tipo do view-model não-nulável e falhar na
  construção do adapter quando o join estiver ausente.

---

## Findings — MINOR

### m1. Rotas legacy "Em breve." órfãs (`/grupos`, `/clientes`, `/recebimentos`)

- **Arquivos:**
  - `src/app/(app)/grupos/page.tsx`
  - `src/app/(app)/clientes/page.tsx`
  - `src/app/(app)/recebimentos/page.tsx`
  - `src/app/(app)/configuracoes/page.tsx` (este é placeholder intencional documentado)
- **Por que importa:** Estas rotas renderizam `<p>Em breve.</p>`. Nenhuma
  é linkada no sidebar (que aponta para `/dashboard`, `/trips`,
  `/receivables`, `/settings/agency`), mas permanecem alcançáveis por URL
  direta / bookmark antigo. `/configuracoes` é compat placeholder documentado
  (nova IA é `/settings/agency`). As outras três são clutter superseded pelas
  rotas em inglês.
- **Correção proposta:** substituir `/grupos`, `/clientes`, `/recebimentos`
  por `redirect()` para `/trips`, `/dashboard`, `/receivables`
  respectivamente (preserva links antigos sem deixar beco sem saída).
- **Status:** parcialmente ✅ — `/clientes` virou o diretório real
  `/travelers` (rename nesta branch + redirects em `next.config.ts`).
  `/grupos` e `/recebimentos` ainda são placeholders "Em breve." órfãos
  (não linkados no nav); o redirect proposto para eles permanece pendente.

### m2. Comentário stale referencia módulo `@/lib/mock-data` deletado

- **Arquivo:** `src/lib/format.ts:5-6`
- **Código:**
  ```ts
  * Kept dependency-free so it can be imported by both client and server
  * code, including the dashboard components that previously imported
  * from `@/lib/mock-data`.
  ```
- **Por que importa:** Nenhum import de `mock-data` existe em produção
  (verificado). O comentário aponta para um módulo que não existe mais,
  podendo induzir um agent/humano a recriá-lo.
- **Correção proposta:** remover ou atualizar o comentário para o pretérito
  sem citar o caminho do módulo inexistente.

### m3. Fallbacks genéricos de identidade na UI autenticada

- **Arquivos:** `src/app/(app)/layout.tsx:57,64,66`;
  `src/components/layouts/sidebar.tsx:88,92,95,104,106`
- **Ocorrências:**
  - `{userInitials ?? "U"}` — avatar sem iniciais vira "U"
  - `{userName ?? "Usuario"}` — sem acento, genérico
  - `{agencyName ?? "TripKit"}` — aceitável (fallback de produto)
- **Por que importa:** Um usuário autenticado **sempre** tem nome de
  perfil (auth). Cair no fallback "Usuario" indica falha ao carregar o
  perfil, tratada como se fosse normal. "U" é letra arbitrária. Não
  inventa dado crítico, mas sinaliza lacuna como se fosse dado real.
- **Correção proposta:** "TripKit" como fallback de agência é OK. Para
  usuário, preferir exibir nada (placeholder de skeleton) ou o email em
  vez de um nome inventado; corrigir "Usuario" → "Usuário" se mantido.

### m4. ~~Adapter do dashboard descarta `destination` e `pricePerPersonCents` disponíveis~~ ✅ RESOLVIDO

- **Arquivo:** `src/components/trips/trip-summary-adapters.ts:42,50`
  (`toTripSummaryViewFromDashboardTrip`)
- **Código:**
  ```ts
  destination: "",
  pricePerPersonCents: undefined,
  ```
- **Por que importa:** `loadDashboardData` lê `TripGroupRow` (que tem
  `destination` e `price_per_person_cents`) mas o `DashboardTrip` não
  carrega esses campos, e o adapter os fixa em vazio/indefinido. Não
  inventa dado, mas descarta dado real que existe, deixando o card do
  dashboard mais pobre que o de `/trips`. É o inverso do anti-padrão, mas
  resulta em informação inconsistente entre telas para a mesma entidade.
- **Correção proposta:** propagar `destination` e `price_per_person_cents`
  em `DashboardTrip` e no adapter, já que a fonte já os possui.
- **Status:** ✅ RESOLVIDO — origin passou a propagar `destination` no
  adapter (`trip-summary-adapters.ts` agora faz `destination: row.destination`).

### m5. `paid_amount_cents ?? 0` pode subnotificar receita de recebível "pago"

- **Arquivo:** `src/domains/payments/services/payments.ts:17`
- **Código:** `const paidAmount = r.paid_amount_cents ?? 0`
- **Por que importa:** Usado no cálculo de KPIs quando
  `effective_status === "paid"`. Um recebível marcado como pago sem
  `paid_amount_cents` conta como R$ 0 recebido, mascarando lacuna
  financeira. É limitação de dado, não default de negócio.
- **Correção proposta:** garantir (via schema/RLS) que `paid` implique
  `paid_amount_cents` non-null; ou tratar nulo como anomalia no KPI.

### m6. Componentes de preview nomeados "mock" com PII de exemplo

- **Arquivos:** `src/components/settings/mock-public-form.tsx`;
  `src/components/settings/device-frame-mock.tsx`
- **Por que importa:** São previews legítimos (device frame na página de
  branding) sem submit — **não** é fake data em fluxo core. Contudo
  hardcodam "Maria Silva", "maria@exemplo.com", "(11) 99999-9999" como
  conteúdo fixo. O nome "mock" + PII pode confundir agentes futuros a
  acharem que é dado real reutilizável.
- **Correção proposta:** apenas documentar no arquivo que são fixtures
  estáticos de preview. Comportamento está correto; nenhum dado é enviado.

### m7. `readNumber` default 0 para metadados de valor ausentes

- **Arquivo:** `src/domains/leads/services/metrics.ts:39-42`
- **Por que importa:** Retorna `0` quando `quoted_value_cents`/
  `closed_value_cents` estão ausentes ou não-numéricos. Já documentado
  (legacy data sem metadata). O `averageTicketCents` corretamente exclui
  zeros, mas `closedRevenueCents` os soma, subnotificando receita de
  leads legados.
- **Correção proposta:** documentado como limitação aceitável. Considerar
  backfill de `closed_value_cents` para leads won legados.

---

## Verificado como CORRETO (nenhuma ação necessária)

Estes pontos apareceram nas buscas mas, após inspeção, seguem os padrões
de `AGENTS.md` / `docs/design.md`. Listados para evitar retrabalho:

| Local | Padrão | Veredito |
| ----- | ------ | -------- |
| `src/domains/trips/services/dashboard.ts:201` `emptyDashboard()` | Zeros reais, `hasData:false`; comment documenta remoção de mock | **OK** — anti-padrão já corrigido |
| `src/components/dashboard/metric-cards.tsx` | Métricas reais; `—` só quando valor=0 | **OK** |
| `src/components/dashboard/payments-table.tsx` | EmptyState real, comment documenta remoção de hardcoded | **OK** |
| `src/domains/trips/services/trip-groups.ts:58-59` `currency:"BRL"`,`status:"draft"` | Default de negócio legítimo ao criar viagem (agência BR, inicia em rascunho) | **OK** |
| `src/domains/_shared/action-result.ts:28` `GENERIC_ERROR` | Fallback localizado; erro completo logado server-side com label | **OK** — segue regra de sanitização |
| `src/lib/feedback.ts:26-36` `sanitizeErrorMessage` | Abordagem allowlist/blocklist correta | **OK** |
| `src/components/trips/form-answers-list.tsx:28,61` em-dash + "Sem rótulo" itálico | Distingue "ausente" de valor; italico sinaliza dado faltante | **OK** |
| `src/lib/initials.ts` retorna `undefined` para nome vazio | Camada de render decide fallback; boa separação | **OK** |
| `src/domains/agencies/services/agencies.ts:19-21` `?? null` | Propaga null em vez de inventar branding | **OK** |
| `src/app/(app)/dashboard/page.tsx:91` `PanelActionLink disabled` | Padrão correto p/ feature futura (design.md Placeholder Rules) | **OK** |
| `src/components/trips/public-interest-form.tsx:239,248` placeholders `(11) 99999-9999`,`party_size defaultValue=1` | Placeholder de input válido; default mínimo coerente | **OK** |

---

## Padrão recorrente e recomendação transversal

O anti-padrão mais presente é **`?? "—" / ?? 0` em joins relacionais que
deveriam ser sempre não-nulos** (M2, M3, m5). Em todos os casos o dado
"ausente" indica anomalia estrutural (join quebrado, RLS, migration
pendente), mas o fallback o apresenta como dado normal.

**Recomendação:** nos view-models/adapter de entidades que têm
relacionamentos obrigatórios (receivable→traveler, receivable→trip,
payment_plan→payment_method), tornar os campos não-nuláveis no tipo e
**falhar na construção do adapter** quando o join vier vazio, em vez de
renderizar `—`. Isso converte um bug silencioso em falha observável
(error boundary / log server-side), preservando a verdade de domínio.

---

## Próximos passos sugeridos (etapa 2)

1. Corrigir **M1** (trocar href `/recebimentos` → `/receivables`) — fix
   trivial, sem risco.
2. Decidir **M2/M3/m5**: reforçar schema (constraints non-null) ou tratar
   nulo como anomalia.
3. Limpar **m1** (redirect nas rotas legacy) e **m2** (comentário stale).
4. Avaliar **m4** (propagar destination/preço no adapter do dashboard).
