**Status:** Locked (post-brainstorm + impeccable critique + grill-me)

# Customer next-action loop (Clientes / 360)

**Date:** 2026-07-16  
**Surface:** `/travelers`, `/travelers/[id]`, deep link into `/receivables`  
**Related:** Customer 360 archive, receivables high-impact gaps, messaging templates  
**Impeccable critique:** `.impeccable/critique/2026-07-16T13-06-45Z__src-app-app-travelers.md` (score 25/40)

## Problem

Customer 360 is an editorial dossier that surfaces signals (overdue, cold lead, new interest) but does not route the operator to the correct work object. Actions live in the trip submissions drawer (sale) and `/receivables` (collection). The payments panel deep-links to `/receivables?traveler=<id>` but the receivables page only reads `period`, so the filter is dropped. List/detail language labels submission counts as "Viagens", misrepresenting interest vs confirmed travel. WhatsApp on 360 uses a hardcoded greeting while lead/cobranca use the templated composer.

Result: Clientes feels empty; operators do all work in Interessados; mental model of three surfaces never forms.

| Failure | Operator symptom |
| --- | --- |
| No next-action routing | Fiche is read-only and "informational" — work has to start elsewhere |
| Broken deep link `?traveler=` | Payments panel CTA drops the filter on landing; operator lands on global queue |
| Mislabeled labels | `submissionsCount` shown as "Viagens" on list/detail; interest ≠ confirmed |
| Hardcoded WhatsApp | 360 ships greeting-only WA; lead/cobranca routes through the templated composer |
| No map teaching | Operator cannot articulate what each of the three surfaces owns |

## Goals

- Operator opens a customer fiche and in <10s sees **one prioritized next action** and can navigate to the exact work surface.
- Deep links from 360 are **honest** (especially traveler-filtered receivables).
- Language matches reality: interests vs confirmed vs activity.
- Page-level copy teaches the map: Clientes = person context; Recebíveis = collection queue; Viagem/Interessados = sale.
- No second workbench: 360 prioritizes and routes; it does not mutate sale/collection workflows.

## Non-goals

- Register payment, create/archive plan, change lead status, or edit notes **on** the 360
- Full WhatsApp composer / template picker on 360
- Bulk actions, command palette, duplicate merge
- Advanced directory filters (except optional stretch)
- WhatsApp Business API / automated send
- Making `/travelers` the home operational queue of the day

## Locked decisions

| ID | Choice | Meaning |
| --- | --- | --- |
| Ownership | **A+ hybrid** | 360 = context + next-action routing. Drawer owns sale. Receivables owns collection. |
| Mutations | **None on 360** | No pay / plan / status / notes mutations in this cycle |
| Primary CTA | **Single priority** | Exactly one primary next action when any signal exists |
| Priority order | **P1** | Overdue installment → won without plan → cold/new lead → none (relationship only) |
| Overdue action | **Route to receivables** | CTA opens `/receivables?traveler={id}` with working filter (not inline cobranca composer) |
| Won-without-plan | **Route to drawer** | CTA opens `/trips/{tripId}/submissions?submission={id}` |
| Filtered no-plan ownership | **Customer 360 only** | `/receivables?traveler=` excludes the capped agency-wide no-plan panel; 360 owns the exact per-traveler CTA. |
| Lead follow-up | **Route to drawer** | Same submission deep link |
| WhatsApp | **Secondary** | Keep free-text / simple WA only when no operational primary; do not compete with primary CTA when overdue |
| Labels | **Clarify** | Stop calling submission counts "Viagens" without qualification. Directory column + mobile card → `Inscrições` (submission records). `CustomerSubmissionsPanel` → `Inscrições`. `CustomerTripsPanel` → `Viagens de interesse` (unique trip groups from those records). No bare `Viagens` / `Interesses` for a submission count. |
| Scope | **Vertical cycle** | Honest traveler filter + next-action block + labels + PageHeader contract copy |
| Status predicate | **Derived model** | `novo` / `recorrente` / `em-viagem` / `vip` come from `deriveCustomerStatus` (`src/domains/travelers/customer-status.ts`). Follow-up eligibility reads `customerStatus` through `deriveCustomerNextAction`, never the raw DB enum on `trip_submissions.status`. |
| WhatsApp surface | **`wa.me` deep link, no mutation** | WhatsApp CTA is a static `wa.me/<phone>?text=<greeting>` link (`buildWhatsAppUrl`). It is read-only utility — never a server action, never a write of payment / plan / lead-status / notes. The cycle ships zero new server mutations on Customer 360. |
| Target derivation window | **Bounded (`FETCH_LIMIT + 1` = 51)** | Won-without-plan + follow-up targets are picked from the **raw** 51-row submission window loaded by `loadCustomerFullDetail`, before the 50-row display slice. No unbounded query, no N+1, no new RPC. |
| Won-without-plan panel | **Capped global source** | `selectWonSubmissionsWithoutActivePlan` ships with a default cap of 50 (the RPC accepts `p_limit`; the page passes no override). Under a traveler filter on `/receivables` the panel is **intentionally omitted** (`pendingWonLeads: []`) so the operator never sees a capped agency-wide list collapsed onto one filtered scope. Customer 360 owns exact per-traveler no-plan routing via `selectSubmissionIdsWithActivePlan`. |
| Domain surface | **Barrel = pure only** | `@/domains/travelers` (the barrel) exports schemas, types, query keys, and pure services (`deriveCustomerNextAction`, `pickNewestWonWithoutActivePlan`, `pickFollowUpSubmission`, `deriveCustomerStatus`, `pickActiveTrip`). Server-only modules (server actions, repositories, Supabase clients) live under `@/domains/travelers/server`. The barrel never re-exports server-only code. |

**Rejected:** a parallel cobranca composer on 360; making 360 the daily queue; bolting status / pay / plan mutations onto the fiche.

## Operator mental model

```
Clientes          → who is this person / what is pending for them
Viagens→Interessados → run this sale (status, notes, plan, lead WA)
Recebíveis        → charge / mark paid today (queue by due date)
```

Rule of thumb:

> The person explains the relationship; the opportunity runs the sale; the receivable runs collection. The 360 prioritizes and routes — it does not replicate workflows.

## Priority derivation (next action)

Pure function over the Customer 360 view model (plus any minimal extra fields needed):

1. If `overdueInstallmentsCount > 0` → kind `collect`
   - Primary: "Cobrar no Recebíveis" (or "Cobrar R$ {overdueAmount}" when amount > 0)
   - href: `/receivables?traveler={id}`
2. Else if the raw 51-submission Customer 360 window contains a won submission without an active plan → kind `create_plan`
   - Source: collect won IDs from that unsliced window, then call `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`; no migration or new RPC.
   - Primary: "Criar plano de pagamento"
   - href: submission drawer deep link for that submission
3. Else if `novo` with ≤1 submission OR `lastActivity > 14 days` (non-VIP) → kind `follow_up`
   - Primary: "Continuar atendimento"
   - href: most relevant open submission drawer (latest non-terminal, else latest)
4. Else → kind `none`
   - No primary operational CTA; optional secondary WhatsApp relationship

Edge rules:

- When multiple overdue installments exist, still a single CTA to filtered receivables — the queue decides which one to act on first.
- When multiple won-without-plan submissions exist, pick newest by `submitted_at` (documented in plan).

## UX composition

### `/travelers` list

- PageHeader description teaches the map when `totalCount > 0`, e.g.  
  `{N} pessoas · Histórico e pendências por pessoa. Cobrança do dia em Recebíveis.`  
  Exact PT-BR polish happens in implementation; tone: Professional, Welcoming, Direct; no emoji.
- Column / mobile labels: do **not** present `submissionsCount` as bare "Viagens". The directory count column and the mobile card both count **submission records** (rows in `trip_submissions`), so their user-facing noun is **"Inscrições"** (singular `inscrição`, plural `inscrições`). Last activity stays **"Última atividade"** (never "Última viagem"). Never use bare "Interesses" or bare "Viagens" for this count — that vocabulary belongs to the 360 panel (see below).
- No new primary "Adicionar cliente" unless already in scope elsewhere — non-goal for this cycle.

### `/travelers/[id]` 360

- Replace passive insight-only description with **NextActionBlock**:
  - Uses the existing `InsightCallout` visual language for overdue (terracota).
  - Soft line for follow-up (already exists).
  - Always pairs a signal with **one** primary Button/Link CTA when `kind ≠ none`.
- Keep panels — identity, interests/trips (renamed), submissions, payments — **read-only**.
- Vocabulary distinction (final-review locked):
  - `CustomerSubmissionsPanel` keeps title `Inscrições` and counter `1 inscrição` / `N inscrições` — it shows the submission *records* themselves.
  - `CustomerTripsPanel` shows the unique **trip groups** derived from those submissions. Its title is `Viagens de interesse` and its counter is `1 viagem` / `N viagens`, so operators can tell the trip-group panel apart from the submission-records panel. Empty copy is `Nenhuma viagem de interesse ainda…` and uses the `Plane` icon.
- Payments panel keeps "Ver recebíveis" but it must honor the filter; optional composition tightening later (P3 critique — not required if time-boxed).
- WhatsApp stays secondary in header/sticky; hide or demote its visual weight when primary is `collect` (do not remove the phone utility entirely).
- Optional: visible back link **"Clientes"** if cheap (P2 critique) — include if small.

### `/receivables?traveler=`

- Parse `traveler` UUID from `searchParams`.
- Filter installment datasets to that traveler.
- When the traveler filter is active, do not call or render the capped agency-wide `WonWithoutPlanPanel`; pass `pendingWonLeads: []`. Customer 360 owns per-traveler won-without-plan detection and its exact submission CTA.
- Keep the existing agency-wide no-plan panel unchanged on global `/receivables`.
- UI chip: `Filtrando por {fullName} · Limpar` — clearing routes to `/receivables` and preserves `period` if present.
- Empty filtered state: honest copy ("Nenhuma parcela para esta pessoa neste filtro.") + clear chip.
- Do not invent a parallel customer queue UX beyond filter + chip.

## Data / seams

- Prefer reusing `selectUnpaidInstallmentsForTraveler` / existing 360 stats for overdue.
- Customer 360 detects won-without-plan from the unsliced `FETCH_LIMIT + 1` submission window (51 rows): collect `wonIds`, call `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`, then choose the newest won ID absent from the returned set. This is the locked per-traveler source; no migration, new RPC, or N+1 query.
- Every traveler lookup and installment query remains agency-scoped. An invalid UUID disables the traveler filter and keeps global behavior; a valid UUID with no agency-visible name remains filtered and uses `Cliente não encontrado`, without exposing another tenant's name.
- Deep links to submissions already exist: `/trips/:tripId/submissions?submission=:id`.
- Revalidation: no new mutation paths on 360.

## Copy principles

- Concrete numbers and verbs ("Cobrar R$ 1.200", not "Ver mais").
- No emojis in product chrome.
- Align with PRODUCT.md voice.
- Status badge legends are nice-to-have, not required this cycle.

## Testing

| Layer | What | Expect |
| --- | --- | --- |
| Unit | `deriveCustomerNextAction` priority order + hrefs | Returns the first matching kind; hrefs respect route map |
| Unit / adapter | Label mapping: directory column shows `Inscrições` (submission records); `CustomerSubmissionsPanel` shows `Inscrições`; `CustomerTripsPanel` shows `Viagens de interesse` (unique trip groups) | `submissionsCount` is **never** rendered as bare `Viagens`; the list and detail clearly distinguish *records* (`inscrições`) from *trip groups* (`viagens`) |
| Integration / page | Receivables page applies traveler filter when `?traveler=` present | Only that traveler's installments show; the capped won-without-plan repository is not called and `pendingWonLeads` is empty |
| Integration / page | Global Receivables no-plan panel | The existing agency-wide repository result still renders unchanged without `?traveler=` |
| Security / page | Invalid UUID or agency-invisible traveler name | Invalid input falls back to global scope; a valid scoped filter with no visible name keeps the filter and renders `Cliente não encontrado` |
| Integration / page | Chip clear | Navigates to `/receivables`, preserves `period` |
| Component | `NextActionBlock` renders the correct CTA per fixture model | One primary CTA; matches `kind`; lands on the locked href |
| Regression | 360 surface is mutation-free | No pay / plan / status / notes entry points introduced on the fiche or list |

## Success criteria

1. Broken traveler deep link is fixed — `/receivables?traveler=<uuid>` lands on the filtered queue with a clearable chip.
2. A fiche with overdue installments surfaces exactly one primary `collect` CTA, and following it lands on the filtered receivables.
3. `/travelers` and `/travelers/[id]` no longer mislabel interest counts as "Viagens". The directory count column and mobile card read `Inscrições` (submission records); the 360 panel reads `Viagens de interesse` (unique trip groups derived from those records). Bare "Viagens" / "Interesses" for a submission count is forbidden.
4. PageHeader copy on `/travelers` plus the route behavior lets the operator answer: "what do I do in Clientes vs Recebíveis vs Interessados?".
5. 360 introduces zero mutation surfaces — no pay, no plan, no status, no notes editing.

## Implementation choices (locked, resolved in this cycle)

Both follow-up questions from the brainstorm phase are now decided and shipped:

- **Follow-up submission picker.** `pickFollowUpSubmission` returns the newest submission whose status is `new | contacted | negotiating`; if every submission is terminal, falls back to the newest of any status. Implemented in `src/domains/travelers/services/customer-next-action.ts`.
- **Exact PT-BR strings.** Shipped in Tasks 3 (next-action block) and the same-day critique polish pass — see commits `24eaf85`, `c3c4aba`, `20f8eb4`, and `2e53bc8` for the PT-BR copy iterations.

Anything still marked "open" on a future iteration belongs in a fresh spec, not this archive.
