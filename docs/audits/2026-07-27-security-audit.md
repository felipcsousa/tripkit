# Security Audit — TripKit multi-tenant isolation & trust boundaries

**Date:** 2026-07-27  
**Status:** Immutable audit  
**Scope:** Impedir (1) acesso malicioso a dados internos, (2) vazamento entre agências, (3) bypass de backend via manipulação de frontend.  
**Method:** Revisão estática do código + 5 subagentes em paralelo (Auth/Session, Tenant Isolation, Server Actions/API, RLS/Data Access, Frontend Trust), cruzada com verificação manual das evidências primárias (migrations, actions, middleware, schemas).  
**Stack:** Next.js App Router, Supabase Auth + Postgres RLS, server actions, PostgREST/RPC.

---

## Executive summary

O app tem várias defesas boas (auth via `getClaims`, redirects fixos, erros estáticos em muitas actions, RPCs de pagamento com `auth.uid()`, headers de segurança presentes). **A isolação multi-tenant, porém, está quebrada na borda de membership.**

### Top risks (act now)

| Sev | Finding | Impact |
| --- | --- | --- |
| **Critical** | Qualquer usuário autenticado pode se inserir em `agency_members` de qualquer agência (inclusive como `owner`) | Leitura/escrita total cross-tenant |
| **Critical** | RPC público `submit_public_interest` sobrescreve `travelers.full_name/phone` no conflito de e-mail | Poisoning de CRM por anon |
| **Critical** | `payment_plans` INSERT não amarra `submission_id` à agência do caller | DoS cross-tenant via unique constraint + FK poluída |
| **High** | Form público expõe `agency_id` (e outros campos internos) no client | Facilita o self-join e vaza dados de negócio |
| **High** | Policies UPDATE sem `WITH CHECK` em tabelas tenant-scoped | Reassign de `agency_id` / `trip_group_id` via PostgREST |
| **High** | Sem rate limit fail-closed; payload `custom` público sem bounds | Spam/DoS no funnel público |
| **High** | Role `member` tem as mesmas writes RLS/actions que owner/admin em vários caminhos | Escalação de privilégio horizontal |

**Veredito:** enquanto a policy de self-insert em `agency_members` existir, **não há isolamento de agência confiável**. Qualquer conta legítima (ou conta criada via signup aberto) vira chave mestra para os demais tenants.

---

## Surfaces reviewed

| Surface | Paths |
| --- | --- |
| Auth / middleware | `src/integrations/supabase/middleware.ts`, `src/proxy.ts`, `src/app/(auth)/login/actions.ts`, `src/domains/_shared/current-agency.ts` |
| Server clients | `src/integrations/supabase/{server,client,middleware}.ts` |
| Domains / actions | `leads`, `payments`, `trips`, `agencies`, `messaging`, `_shared` |
| API routes | `src/app/api/submissions/[submissionId]/route.ts`, `src/app/api/travelers/route.ts` |
| Public form | `src/app/(public)/f/**`, `selectTripGroupPublic`, `submitPublicInterestAction` |
| RLS / RPC | `supabase/migrations/*` (bootstrap, trip ecosystem, payments, notes, templates, bulk transition) |
| Scripts | `scripts/check-rls-policies.mjs`, `scripts/smoke-test-payments.mjs` |

Não houve exploração live contra produção. Achados são estáticos com caminhos de exploit concretos via PostgREST/server actions.

---

## Critical findings

### C1 — Self-join arbitrário em `agency_members` (cross-tenant total)

- **Category:** tenant-isolation / rls  
- **Evidence:**
  - `supabase/migrations/20260530222625_fix_rls_and_add_bootstrap_rpc.sql:49-52`
  - Policy `"Users can insert own membership"`:

```sql
create policy "Users can insert own membership"
  on public.agency_members for insert
  to authenticated
  with check (user_id = auth.uid());
```

  - Não valida `agency_id`, invite, nem restringe `role`.
  - PK é `(agency_id, user_id)` — um insert basta.
  - `role` aceita `owner|admin|member` (`20260530221342_create_agencies_profiles.sql:20`).
  - A migration de recursion fix (`20260606115730`) **não dropa** essa policy.
  - Bootstrap legítimo já é `create_agency_for_user` (SECURITY DEFINER) — a policy aberta é residual e desnecessária.

- **Attack:**
  1. Criar conta (signup aberto) ou usar qualquer sessão válida.
  2. Obter `agency_id` vítima (vazado no form público — ver H1 — ou outro canal).
  3. `POST /rest/v1/agency_members` com publishable key + JWT:

     ```json
     { "agency_id": "<victim>", "user_id": "<self>", "role": "owner" }
     ```

  4. Todas as policies tenant-scoped (`travelers`, `trip_groups`, `trip_submissions`, `payment_*`, `lead_notes`, `form_fields`, `message_templates`, storage logos) passam a autorizar o atacante.

- **Impact:** leitura e mutação completas de leads, pagamentos, notas, templates, branding, viagens de outra agência. Quebra o requisito “não vazar dados entre agências”.

- **Remediation (P0):**
  1. Migration imediata: `drop policy "Users can insert own membership" on public.agency_members;`
  2. Manter membership writes só via:
     - `create_agency_for_user` (bootstrap), e/ou
     - policy owner/admin já existente `"Owners and admins can manage members"`, e/ou
     - futuro fluxo de invite com token de uso único.
  3. Opcional: trigger que impede `role in ('owner','admin')` em INSERT direto fora de SECURITY DEFINER.
  4. Auditoria forense: listar `agency_members` com >1 owner inesperado / memberships criadas fora de bootstrap.
  5. Teste de regressão: authenticated client tenta insert em agency alheia → 401/42501.

---

### C2 — RPC público sobrescreve contato de traveler existente

- **Category:** frontend-trust / rls / injection-of-data  
- **Evidence:**
  - `supabase/migrations/20260606020616_add_history_insert_policy_and_rpc_hardening.sql:94-105`
  - `grant execute … to anon, authenticated` (mesma família de migrations)
  - Chamável direto com `NEXT_PUBLIC_SUPABASE_URL` + publishable key, **sem** passar pela server action.

```sql
insert into public.travelers (agency_id, full_name, email, phone)
values (...)
on conflict (agency_id, email) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      updated_at = now()
returning id into v_traveler_id;
```

- **Attack:**
  1. Descobrir `agencySlug` + `tripSlug` públicos.
  2. Conhecer/adivinhar e-mail de um traveler da agência.
  3. `POST /rest/v1/rpc/submit_public_interest` como anon com esse e-mail e `full_name`/`phone` falsos.
  4. CRM, WhatsApp templates e drawer passam a mostrar contato envenenado.

- **Impact:** integridade de PII operacional destruída por atacante anônimo; outreach vai para telefone do atacante.

- **Remediation (P0):**
  1. Trocar `DO UPDATE` por **não atualizar perfil existente**:
     - `ON CONFLICT DO NOTHING` + `SELECT id`, ou
     - atualizar só `updated_at`, nunca `full_name`/`phone` no path público.
  2. Bounds **dentro** do RPC (não só no Zod da action): name/email/phone/notes length; `custom` size; rejeitar `party_size` arbitrário.
  3. Regressão: chamar o RPC **direto como anon** com e-mail existente e assert de que nome/telefone **não** mudam.
  4. Não confiar só na server action — o RPC é a superfície real.

---

### C3 — `payment_plans` INSERT sem ownership da submission

- **Category:** tenant-isolation / rls  
- **Evidence:**
  - `supabase/migrations/20260618100000_create_payment_tables.sql:142-146`

```sql
create policy "Agency members can insert payment plans"
  on public.payment_plans for insert to authenticated
  with check (agency_id in (select agency_id from public.get_my_agency_ids()));
```

  - Não exige que `submission_id` (nem `trip_group_id`/`traveler_id`) pertença à mesma agência.
  - Existe unique de plano ativo por submission (comentários/migrations de payment) — insert hostil com `submission_id` vítima bloqueia o plano legítimo.

- **Attack:** membro (ou self-joined attacker) faz PostgREST INSERT em `payment_plans` com `agency_id` próprio + `submission_id` de outra agência.

- **Impact:** DoS de cobrança cross-tenant; FK/`agency_id` inconsistente; poluição de dados financeiros.

- **Remediation (P0):**
  - `WITH CHECK` deve exigir:

    ```sql
    submission_id in (
      select s.id from trip_submissions s
      join trip_groups tg on tg.id = s.trip_group_id
      where tg.agency_id in (select agency_id from get_my_agency_ids())
    )
    ```

  - Espelhar no UPDATE (C3b / H2).
  - Preferir REVOKE INSERT client-side e escrever só via RPCs SECURITY DEFINER já ownership-aware.

---

## High findings

### H1 — Form público vaza `agency_id` e campos internos

- **Evidence:** `src/domains/trips/repositories/trip-groups.ts:61-66` — `.select("*, agencies!inner(...)")`; `PublicInterestForm` recebe o objeto no client (`page.tsx:82-88`).
- **Impact:** UUID de tenant na página anônima; facilita C1; vaza preço (`price_per_person_cents`), capacidade, timestamps internos.
- **Remediation:** select allowlist público (`name`, dates, cover, description, interest_deadline, status, agencies.slug/name/public_branding`). Nunca enviar `agency_id` ao client.

### H2 — UPDATE policies sem `WITH CHECK` em tabelas tenant

- **Evidence:** travelers / trip_groups / form_fields / trip_submissions (`20260605194722`), lead_notes (`20260707161712`), agencies update (`20260606115730`).
- **Impact:** PostgREST UPDATE pode reassignar `agency_id`, `trip_group_id`, `submission_id` se a row antiga passa no `USING`.
- **Remediation:** espelhar payments — `USING` + `WITH CHECK` idênticos com predicado de tenant.

### H3 — UPDATE amplo em `trip_submissions` bypassa RPC de status

- **Evidence:** policy update membership-only (`20260605194722:196-202`); app usa `transition_submission_status` / bulk / won+plan para audit.
- **Impact:** status `won`/`lost` silencioso sem history, sem guards de payment plan.
- **Remediation:** remover UPDATE genérico; colunas mutáveis via policies estreitas ou só RPC; manter history obrigatório no caminho de status.

### H4 — Agencies INSERT `WITH CHECK (true)`

- **Evidence:** `20260530222625:10-13`.
- **Impact:** mint de agencies órfãs fora do bootstrap; combina com C1.
- **Remediation:** drop policy; criação só via `create_agency_for_user`.

### H5 — Role `member` escreve como admin em vários caminhos

- **Evidence:**
  - `requireAgencyContext` rejeita `member` (leads manuais, notes, branding).
  - Mas `getCurrentAgencyId()` aceita qualquer membership: payments (`payInstallment`, create/archive plan), trips lifecycle, messaging CRUD, e RLS write em trip/payment tables.
- **Impact:** privilege model de produto não é enforcement real; member muta pipeline financeiro e viagens.
- **Remediation:** `requireAgencyContext` (ou equivalente owner/admin) em **todas** mutations; RLS write com `role in ('owner','admin')` onde o produto exige.

### H6 — Actions de trip/status confiam só em RLS (sem agency check app-layer)

- **Evidence:**
  - `src/domains/trips/actions.ts` — publish/close/update/form fields por `tripId`/`fieldId` sem `requireAgencyContext`.
  - `updateSubmissionStatusAction` — `getCurrentUserId()` apenas; sem comparar agency da submission.
  - `bulkUpdateSubmissionStatusAction` — rejeita mixed-agency, mas não prova que a agency única == caller.
- **Impact:** IDOR app-layer se RLS regredir (ou após C1).
- **Remediation:** padrão leads notes/payments: carregar ownership, comparar `ctx.agencyId`, só então mutar/RPC.

### H7 — Payload público `custom` sem bounds + RPC aceita campos mortos

- **Evidence:**
  - `publicSubmissionPayloadSchema.custom = z.record(z.string(), z.unknown())` sem `customFieldLimits` (`src/domains/leads/schemas/submission.ts:25-28`).
  - RPC grava `party_size`/`notes`/`custom` sem checks de tamanho (`20260606020616:109-118`).
- **Impact:** JSON enorme em submissions; métricas distorcidas; storage/CPU DoS.
- **Remediation:** reutilizar `customFieldLimits` na action; validar no RPC; default `party_size = 1` e ignorar input; cap `notes`.

### H8 — Sem rate limit fail-closed

- **Evidence:** AGENTS.md exige rate limit fail-closed; `src/` não implementa limiter. Só mapeamento de `over_request_rate_limit` do Supabase Auth.
- **Impact:** flood de `submit_public_interest` (direto no REST), signup/login stuffing, spam de leads.
- **Remediation:** presets `public_form`, `auth.login`, `auth.signup` (IP + agencySlug/tripSlug); fail-closed em produção; idealmente throttle também no edge/DB porque o RPC fura o Next.

### H9 — `updateFormFieldAction` mass-assignment

- **Evidence:** `src/domains/trips/actions.ts` (~247-270) encaminha `patch` cru ao `.update(patch)` sem Zod/allowlist (diferente de `editFormFieldAction`).
- **Impact:** keys extras (`trip_group_id`, `deleted_at`, labels gigantes) dentro do que RLS permitir.
- **Remediation:** Zod estrito + strip; reutilizar schema de edit.

---

## Medium findings

### M1 — CSP `script-src 'unsafe-inline' 'unsafe-eval'`

- **Evidence:** `src/integrations/supabase/middleware.ts:34`.
- **Impact:** XSS vira RCE-no-browser mesmo com resto do CSP ok.
- **Remediation:** nonces/hashes; remover `unsafe-eval` salvo dependência medida.

### M2 — Cover image em CSS `url(${...})` sem sanitize

- **Evidence:** `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx:59-65`.
- **Impact:** CSS injection / UI redress se operador comprometido ou URL maliciosa salva.
- **Remediation:** `<img src>` com URL já validada `http(s)`, ou escape estrito; reutilizar `isSafeImageUrl` do settings.

### M3 — Cookies de sessão não-HttpOnly (default SSR)

- **Evidence:** `createServerClient` sem override de `cookieOptions` (`server.ts`, middleware). UI de produção não usa browser client de verdade.
- **Impact:** qualquer XSS lê refresh/access token.
- **Remediation:** se browser client permanecer morto, `httpOnly: true`, `secure` em prod, `sameSite: 'lax'`.

### M4 — Query keys sem `agencyId`

- **Evidence:** `src/domains/travelers/queryKeys.ts` (list/detail).
- **Impact:** cache client cross-tenant se multi-membership ou troca de agência.
- **Remediation:** particionar keys por `agencyId`; `getCurrentAgencyId` ambíguo com multi-row (`.maybeSingle()` sem order).

### M5 — `/api/travelers` unauth → 500

- **Evidence:** chama `getCurrentAgencyId()` que throw `UnauthenticatedError`; route só trata `null`.
- **Impact:** envelope 500 em vez de 401 limpo (submissions faz certo).
- **Remediation:** catch + 401 JSON.

### M6 — Trip lifecycle actions dão `throw new Error(pt-BR)`

- **Evidence:** publish/close/reopen/unpublish em `trips/actions.ts`.
- **Impact:** diverge do contrato `ActionResult` + risco de envelope de erro serializado.
- **Remediation:** `{ ok:false, error }` estático.

### M7 — `lead_notes` INSERT sem `author_user_id = auth.uid()`

- **Evidence:** `20260707161712`.
- **Impact:** forge de autoria via PostgREST.
- **Remediation:** `with check (author_user_id = auth.uid() and …ownership…)`.

### M8 — Docs arquivados com URL/key publishable reais

- **Evidence:** `docs/archive/2026-05-foundation/2026-05-30-supabase-auth-implementation.md` (achado do FrontendTrust).
- **Impact:** reduz custo de descoberta do projeto; key é “public” por design mas não deve ir para git com ref real se evitável.
- **Remediation:** placeholders; rotacionar publishable se o projeto ainda for prod.

---

## Low / Info

| ID | Nota |
| --- | --- |
| L1 | `create_agency_for_user` não asserta `auth.uid() is not null` no início (falha por FK hoje; fail-closed explícito é melhor). |
| L2 | `selectTravelerById` unscoped — Customer 360 usa path scoped; helper residual é armadilha futura. |
| L3 | Blog `dangerouslySetInnerHTML` para JSON-LD com escape de `<` — ok. |
| L4 | Service role só em scripts de smoke com `SMOKE_ENV` gate — ok; app runtime não embute service role. |
| L5 | Open redirect: middleware zera search/hash e só manda `/login` ou `/dashboard` — ok. |
| L6 | Auth decisions usam `getClaims` / `getUser`, não `getSession` confiado no client — ok. |

---

## O que está sólido (manter)

1. **Sem service-role no browser bundle** — clients usam publishable key; scripts isolados.
2. **Claims no server** — `getClaims()` em middleware, `current-agency`, API submissions.
3. **Redirects fixos** — sem open redirect por query `next=`.
4. **Security headers presentes** — CSP (ainda fraco em script), HSTS, XFO DENY, nosniff, Referrer-Policy, Permissions-Policy.
5. **Payments RPCs** — `auth.uid()`, membership check, `search_path = public`, revoke-from-public pattern.
6. **Bulk transition** — mixed-agency abort + auth_uid fix (`20260708120100`).
7. **Leads notes / manual lead** — `requireAgencyContext` + ownership helpers + erros estáticos via `runAction*`.
8. **Zod caps** em vários schemas autenticados (`.max` antes de regex em phone, etc.).
9. **Message templates** — revoke insert/update/delete de client no MVP system rows; custom templates agency-scoped com helper.
10. **API submissions** — 401 sem claims; erros classificados sem `error.message` cru.

---

## Threat model coverage

| Objetivo do pedido | Estado |
| --- | --- |
| Atacante não acessa dados internos | **Falho** enquanto C1 existir (qualquer auth user → qualquer tenant). Mesmo após C1, H2/H3/H6 exigem defense-in-depth. |
| Sem vazamento entre agências | **Falho** (C1, C3, H1, H2). App-layer em payments/leads notes é melhor que trips/status. |
| Frontend não bypassa backend | **Parcial.** Actions autenticadas em geral revalidam no server, mas: (a) PostgREST+RLS é backend paralelo ao Next; (b) RPC anon fura a action (C2/H7/H8); (c) mass-assignment em form fields (H9); (d) UI role gates ≠ enforcement (H5). |

**Ponto estrutural:** a segurança real do produto é **RLS + RPC**, não o React. O Next é uma fachada. Qualquer policy frouxa é explorável com curl + anon/authenticated key, independente de esconder botões.

---

## Remediation roadmap

### P0 — 24–48h (bloquear sangria)

1. **Drop** `"Users can insert own membership"`.
2. **Drop** `"Authenticated users can insert agencies"` (bootstrap só RPC).
3. **Patch** `submit_public_interest`: sem overwrite de nome/telefone; bounds no RPC.
4. **Patch** `payment_plans` INSERT/UPDATE `WITH CHECK` com ownership da submission.
5. **Forense** de `agency_members` e `payment_plans` suspeitos.
6. **Rotacionar** credenciais se houver indício de abuso; revisar logs PostgREST.

### P1 — 1 semana (defense in depth)

1. `WITH CHECK` em todos os UPDATEs tenant-scoped.
2. Fechar UPDATE genérico de `trip_submissions.status` (RPC-only).
3. Public select allowlist (sem `agency_id`).
4. `customFieldLimits` + rate limit fail-closed (action **e** consideração de throttle no RPC/edge).
5. `requireAgencyContext` em payments/trips/messaging mutations; RLS write owner/admin onde couber.
6. Ownership app-layer em status transition + trip lifecycle.
7. Zod allowlist em `updateFormFieldAction`.

### P2 — 2–3 semanas (hardening)

1. CSP sem `unsafe-eval` / nonces.
2. HttpOnly cookies se browser client continuar morto.
3. Cover image seguro; author_user_id bind; API travelers 401.
4. Query keys com `agencyId`; decidir single-agency invariant ou multi-tenant membership de verdade.
5. Testes automatizados de RLS cross-tenant (anon RPC, membership insert, payment plan insert, update agency_id reassignment) no CI (`smoke:rls` expandido).
6. Limpar secrets/refs reais de docs arquivados + rotate.

### P3 — backlog

1. Invite flow com token (substitui qualquer self-join futuro).
2. Rate limit por agência/trip no edge (Cloudflare/Guara) além do app.
3. Column-level privileges / views públicas dedicadas para form `/f/*`.
4. Threat-model ADR em `docs/adr/` fixando: “PostgREST é trusted boundary; app checks são defense-in-depth obrigatória”.

---

## Suggested verification matrix (post-fix)

| # | Test | Expect |
| --- | --- | --- |
| 1 | Auth user INSERT `agency_members` other agency | deny |
| 2 | Auth user INSERT `agencies` direct | deny |
| 3 | Anon RPC submit with existing traveler email | submission ok **or** controlled; name/phone **unchanged** |
| 4 | Anon RPC huge `custom` / huge notes | reject |
| 5 | Member INSERT `payment_plans` with foreign `submission_id` | deny |
| 6 | Member UPDATE `travelers.agency_id` to other tenant | deny |
| 7 | Direct UPDATE `trip_submissions.status` | deny or no-op without history |
| 8 | Public page HTML/RSC payload | no `agency_id` |
| 9 | `member` role calls `payInstallment` / publish trip | deny if product says admin-only |
| 10 | 100 rapid public submits | 429 / fail-closed |

---

## Subagent map

| Agent | Focus | Key contribution |
| --- | --- | --- |
| AuthSessionAudit | session, cookies, middleware, role gates | C1, H5, M3, M5, H1 |
| TenantIsolationAudit | IDOR, agency filters, cache keys | C1, H1, H6, M4 |
| ServerActionsAudit | Zod, mass assignment, rate limit, error leaks | H7, H8, H9, M6 |
| RlsDataAccessAudit | policies, SECURITY DEFINER, grants | C1, C3, H2, H3, H4, M7 |
| FrontendTrustAudit | public RPC bypass, CSP, XSS/CSS, docs secrets | C2, H7, H8, M1, M2, M8 |

Main agent: mapeamento de superfícies, verificação cruzada das evidências primárias, síntese e ranking.

---

## Residual risk (após P0)

Mesmo com C1/C2/C3 fechados, o modelo “RLS membership = autorização fina” continua grosso (member≈admin em writes). Até P1, um insider `member` ou um bug futuro de policy ainda amplia blast radius. Trate PostgREST como internet-facing API hostil em todos os desenhos novos.
