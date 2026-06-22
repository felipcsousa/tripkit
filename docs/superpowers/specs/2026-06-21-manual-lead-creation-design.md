# Manual Lead Creation

**Status:** Draft (post-brainstorming, pre-plan)
**Date:** 2026-06-21
**Branch:** `feat/manual-lead-creation`
**Worktree:** `.worktrees/manual-lead-creation`
**Scope:** v1 — agency owner/admin registra lead manual dentro de uma viagem já criada; data model unificado; UI em 2 passos.

## Contexto

Hoje a TripKit só capta leads via formulário público (`/f/[agencySlug]/[tripSlug]`). Cada submission vira um `trip_submissions` ligado a um `traveler` e a um `trip_group`, com fluxo de status, drawer de detalhe, métricas e timeline.

Na prática, agências recebem leads de fontes fora do formulário:

- WhatsApp / telefone / mensagem direta
- Indicação presencial (balcão, evento)
- Tráfego pago com lead form (Google Ads, Meta)
- Backfill de leads passados que estavam em planilha

Hoje não há caminho para registrar esses leads no sistema. Soluções improvisadas (criar traveler fake no banco) são frágeis e perdem o histórico do pipeline.

Esta feature entrega um entry point **dentro do contexto da viagem** para que o dono da agência registre leads manuais em segundos, com deduplicação automática contra travelers existentes, e sem quebrar nenhuma das visualizações existentes (drawer, métricas, pipeline, status, timeline).

## Decisões locked

Todas as decisões abaixo foram tomadas durante o brainstorming + product/design review de 2026-06-21. Não renegociar sem nova rodada.

### Decisões de produto

| # | Decisão | Justificativa |
|---|---|---|
| 1 | Entry point no `/trips/[tripId]/overview` (painel "Leads"), botão `+ Adicionar lead` no header | Agência está olhando a viagem — contexto direto; evita picker de viagem no form |
| 2 | Caso de uso cobre WhatsApp, telefone, backfill, indicação e tráfego pago | Feature genérica; não segmentar UX por fonte |
| 3 | Form com 2 passos: **Passo 1** dados de contato (sempre); **Passo 2** respostas dos campos custom da viagem (só se houver form_fields ativos) | Caminho rápido (WhatsApp) fica em 1 tela; quem quer completude segue para Passo 2 sem fricção |
| 4 | Backend retorna `needs_confirmation` quando há match de traveler; UI mostra diff campo-a-campo antes de commitar | Evita criar traveler duplicado; operador vê contexto antes de decidir |
| 5 | Match por **email OU telefone** dentro da mesma agência | Cobre 95% dos casos reais; match cross-agency não faz sentido |
| 6 | `submitted_at = now()` (não aceita data passada) | Backfill vira responsabilidade de import em massa (v2); v1 não complica UX com date picker |
| 7 | Permissão: apenas owner/admin da agência (`requireAgencyAdminRole`) | Member read-only na agência; manual lead é ato administrativo |
| 8 | Botão escondido (não disabled) quando trip_group está em status `closed` | Disabled + tooltip polui; status já está visível no header da viagem |
| 9 | Lead manual conta igual a lead público em métricas, pipeline, drawer | Single-table; sem flag "manual" em queries de métricas |
| 10 | Indicador de origem: **filtro** "Origem" no painel de leads + **badge** "Manual" no submission-drawer quando `source = 'manual'` | Lista geral mostra badge pontual; filtro permite drill-down |
| 11 | Sem edição de lead manual depois de criado (v1) | Edição via form público não existe; "editar" pode virar v2 |
| 12 | Sem deleção de lead manual (v1) | Deleção via lead-detail (botão) não existe para ninguém; adiciona risco de quebrar métricas retroativas |

### Decisões de UX / microcopy

| # | Decisão | Justificativa |
|---|---|---|
| 13 | Title do drawer: **"Adicionar lead"** (mesmo label do botão) | Conexão direta entry → form; minimiza carga cognitiva |
| 14 | Step labels: **"Dados de contato"** (passo 1) e **"Respostas do formulário"** (passo 2) | Específico, não genérico ("Passo 1 de 2"); operador reconhece o que está fazendo |
| 15 | CTA final: **"Criar lead"** | Verbo diferente do título; compromisso explícito |
| 16 | Botão de avanço: **"Próximo"** entre passos, **"Voltar"** no passo 2 | Padrão de wizards; sem jargão |
| 17 | Botão de pular passo 2: **"Pular"** (só visível se há form_fields) | Agência que veio do WhatsApp não precisa pensar sobre Passo 2 |
| 18 | Tooltip first-use no botão: **"Para leads que vieram por WhatsApp, telefone ou outras fontes"** | Onboarding contextual; some após primeiro uso |
| 19 | Toast de sucesso: **"Lead de [Nome] adicionado."** + ação **"Ver lead"** que abre o submissions-drawer | Confirma + atalho; nome em vez de genérico |
| 20 | Toast de erro de validação: focus no primeiro campo errado + `aria-live="polite"` announce | Padrão WCAG; silencioso em sucesso |
| 21 | Erro cross-agency: **"Você não pode adicionar leads a esta viagem."** | Foco no usuário, não no sistema |
| 22 | Erro permissão: **"Sem permissão para criar leads manuais."** | Estático, localizado; sem `error.message` |
| 23 | Erro sessão: **"Sessão expirada. Faça login novamente."** | Padrão AGENTS.md; chama ação |
| 24 | Erro genérico: **"Não foi possível adicionar o lead. Tente novamente."** | Fallback localizado; log server-side preserva causa raiz |
| 25 | Title do dedup warning: **"Encontramos um traveler com este [email/telefone]"** | Informa o que aconteceu; não julga |
| 26 | Colunas do dedup diff: **"Cadastrado"** vs **"Novo"** | Linguagem natural; "Você digitou" soa estranho |
| 27 | Linhas do diff sem mudança: **"✓ Sem diferenças"** ao final da tabela | Sinaliza estado explicitamente |
| 28 | Botões do dedup: **"Reutilizar (manter dados cadastrais)"** / **"Reutilizar e atualizar dados cadastrais"** / **"Editar dados"** | Resultado explícito de cada escolha |
| 29 | Diff de traveler inclui contagem de leads anteriores + link **"ver leads →"** | Contexto operacional; evita reuso errado |

### Decisões de implementação

| # | Decisão | Justificativa |
|---|---|---|
| 30 | `trip_submissions` ganha colunas `source text default 'public_form'` (CHECK em `'public_form'\|'manual'`) + `created_by_user_id uuid null` (FK profiles) | Single-table; zero impacto em queries existentes; default seguro para backfill |
| 31 | Migration commitada **antes** de qualquer código TS (per AGENTS.md) | Tipos do Supabase são pré-requisito |
| 32 | Index composto `idx_trip_submissions_trip_source ON trip_submissions(trip_group_id, source)` | Acelera o filtro "Origem" e o count por source em métricas futuras |
| 33 | Traveler matching: query única `SELECT FROM travelers WHERE agency_id = ? AND (email = ? OR phone = ?)` | Simples; OR pode usar índice separado se volume crescer |
| 34 | Reuso de traveler **não** atualiza nome/email/phone do traveler (v1); campo `sync_traveler_fields: boolean` default `false` no schema de confirmação | Default seguro; opt-in explícito para atualização |
| 35 | `custom_field_values jsonb default '{}'` no manual lead — sempre presente, pode ser vazio | Mantém shape idêntico ao submission público; UI renderiza `{}` como "nenhuma resposta preenchida" |
| 36 | Server action em `src/domains/leads/actions.ts` (mesmo arquivo da action existente) | Não criar `actions-manual.ts` separado; barreled export via `index.ts` é client-safe |
| 37 | Client invoca action via `useTransition` direto (sem hook intermediário); padrão usado em `mark-as-paid-trigger.tsx`, `logo-uploader.tsx`, `public-interest-form.tsx` | Projeto **não usa** TanStack Query — usa Next.js `revalidatePath`/`revalidateTag` + `useTransition`/`useActionState` |
| 38 | Cache invalidation server-side: `revalidatePath('/trips/[tripId]', 'layout')` + `revalidateTag('metrics:trip:[tripId]', 'max')` + `revalidateTag('metrics:agency:[agencyId]', 'max')` | Padrão já usado em `updateSubmissionStatusAction` e `bulkUpdateSubmissionStatusAction` |
| 39 | Drawer usa primitive `ResponsiveSurface` se existir; senão Drawer (mobile) + Dialog (desktop) com mesmo form-body | Respeita regra "mobile sempre Drawer" do AGENTS.md |
| 40 | Dedup diff em **mobile**: cards empilhados (`Campo: Nome — Cadastrado: Maria Silva → Novo: Maria S.`) | Tabela 3-colunas não cabe em 360px |
| 41 | Dedup diff em **desktop**: tabela 3-colunas com hover highlight | Aproveita largura; comparação visual rápida |
| 42 | Sticky CTA no rodapé do drawer (acima do safe-area-inset-bottom) | Mantém ação visível com teclado aberto no mobile |
| 43 | `phone` field usa mesma máscara do form público (componente compartilhado) | Consistência visual; código único |
| 44 | Sem auto-save; submit explícito | Manual lead é ato pontual; auto-save complicaria o "fast path" do WhatsApp |
| 45 | Sem undo (toast não tem botão "Desfazer") em v1 | Deleção de leads não existe; undo sem delete é inconsistente |

## Modelo de dados

### Migration (commit-first)

```sql
-- supabase/migrations/<timestamp>_add_source_to_trip_submissions.sql

ALTER TABLE public.trip_submissions
  ADD COLUMN source text NOT NULL DEFAULT 'public_form'
    CHECK (source IN ('public_form', 'manual')),
  ADD COLUMN created_by_user_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX idx_trip_submissions_trip_source
  ON public.trip_submissions(trip_group_id, source);

-- Index para acelerar dedup query por telefone
-- (email já tem unique (agency_id, email) → índice implícito)
CREATE INDEX IF NOT EXISTS idx_travelers_agency_phone
  ON public.travelers(agency_id, phone);

COMMENT ON COLUMN public.trip_submissions.source IS
  'Origem da submission: public_form (default, formulário público) ou manual (registrado por agency member)';
COMMENT ON COLUMN public.trip_submissions.created_by_user_id IS
  'Profile do agency member que criou a submission. NULL para submissions do form público.';
```

**Backfill:** `source = 'public_form'` para todas as rows existentes (default). `created_by_user_id = NULL` (default NULL).

**RLS:** sem mudanças — políticas existentes em `trip_submissions` e `travelers` continuam válidas. Server action valida ownership antes de inserir/atualizar.

**Race condition (operacional):** `travelers` já tem `unique (agency_id, email)` (citext). Repository usa `upsert` com `onConflict: 'agency_id,email'` para evitar duplicate-email em concorrência. Telefone não tem unique constraint — duplicatas por telefone só são possíveis em corrida simultânea (rara); aceito para v1.

### Repository (`src/domains/leads/repositories/`)

**`submissions.ts` (adição):**
```ts
export interface InsertManualSubmissionInput {
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  custom_field_values: Record<string, unknown>
  created_by_user_id: string
}

export async function insertManualSubmission(
  input: InsertManualSubmissionInput
): Promise<SubmissionWithTraveler>
```

**`travelers.ts` (novo arquivo):**
```ts
export interface TravelerMatchCandidate {
  id: string
  full_name: string
  email: string
  phone: string
  submission_count: number
}

export async function findTravelerByEmailOrPhone(
  agencyId: string,
  email: string,
  phone: string
): Promise<TravelerMatchCandidate | null>

/**
 * Upsert por (agency_id, email). Quando `id` é fornecido, atualiza;
 * caso contrário, insere ou atualiza em conflito.
 * Email é citext (case-insensitive). Telefone não tem unique constraint.
 */
export async function upsertTraveler(input: {
  id?: string
  agency_id: string
  full_name: string
  email: string
  phone: string
}): Promise<TravelerRow>

export async function selectTravelerWithSubmissions(
  travelerId: string,
  agencyId: string
): Promise<{
  traveler: TravelerRow
  submissions: Array<{
    id: string
    trip_group_name: string
    status: string
    submitted_at: string
  }>
}>
```

### Schemas (`src/domains/leads/schemas/`)

**`manual-lead.ts` (novo arquivo):**

Um único schema aceita ambos os caminhos (no-match e reuse). O cliente envia `custom` quando o operador preencheu Passo 2; quando não preencheu, default `{}` cobre o caso WhatsApp.

```ts
import { z } from "zod"

export const manualLeadFixedSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z.string().min(8).max(20),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})

export const manualLeadSchema = z.object({
  trip_group_id: z.string().uuid(),
  fixed: manualLeadFixedSchema,
  custom: z.record(z.string(), z.unknown()).default({}),
  confirm_reuse_traveler_id: z.string().uuid().optional(),
  sync_traveler_fields: z.boolean().default(false),
}).refine(
  (data) =>
    data.confirm_reuse_traveler_id == null || data.sync_traveler_fields !== undefined,
  { message: "sync_traveler_fields é obrigatório quando confirm_reuse_traveler_id é enviado", path: ["sync_traveler_fields"] }
)

export type ManualLeadInput = z.infer<typeof manualLeadSchema>
```

**Validação do refine:** se o cliente envia `confirm_reuse_traveler_id` (sinal de que houve match e o operador escolheu reusar), `sync_traveler_fields` precisa estar presente (true ou false). Sem isso, falha rápido no servidor com mensagem localizada.

**`errors.ts` (adição):** erros estáticos localizados:
- `MANUAL_LEAD_FORBIDDEN = "Sem permissão para criar leads manuais."`
- `MANUAL_LEAD_TRIP_NOT_FOUND = "Viagem não encontrada."`
- `MANUAL_LEAD_CROSS_AGENCY = "Você não pode adicionar leads a esta viagem."`
- `MANUAL_LEAD_CLOSED = "Viagem fechada. Leads não podem ser adicionados."`
- `MANUAL_LEAD_TRAVELER_MISMATCH = "Traveler não encontrado ou não pertence à sua agência."`

## Arquitetura

### Fluxo da action `createManualLeadAction`

```
Input: ManualLeadInput (single schema)

1. auth: getCurrentUserId() → throw "unauthenticated" if null
2. role: requireAgencyAdminRole() → throw MANUAL_LEAD_FORBIDDEN
3. trip: select trip_group by id
   - not found → throw MANUAL_LEAD_TRIP_NOT_FOUND
   - agency mismatch → throw MANUAL_LEAD_CROSS_AGENCY
   - status === 'closed' → throw MANUAL_LEAD_CLOSED
4. match: findTravelerByEmailOrPhone(agencyId, fixed.email, fixed.phone)
   - found + input.confirm_reuse_traveler_id ausente
     → return { needs_confirmation: true, candidate }
       (action NÃO cria nada; cliente re-renderiza com dedup warning)
   - found + input.confirm_reuse_traveler_id presente + !== candidate.id
     → throw MANUAL_LEAD_TRAVELER_MISMATCH (race: match sumiu ou trocou)
   - found + input.sync_traveler_fields === true
     → updateTraveler(candidate.id, { full_name, email, phone })
     → traveler_id = candidate.id
   - found + input.sync_traveler_fields === false
     → traveler_id = candidate.id (reuso sem alterar)
   - not found + input.confirm_reuse_traveler_id presente
     → throw MANUAL_LEAD_TRAVELER_MISMATCH (race: outro operador deletou)
   - not found
     → upsertTraveler({ agency_id, full_name, email, phone })
     → traveler_id = new_traveler.id
5. submission: insertManualSubmission({
     trip_group_id, traveler_id, party_size, notes,
     custom_field_values: input.custom,
     created_by_user_id: caller
   })
6. invalidate (Next.js revalidation):
   - `revalidatePath('/trips/[tripId]', 'layout')` — refresh the trip page
   - `revalidateTag('metrics:trip:[tripId]', 'max')` — invalidate per-trip metrics
   - `revalidateTag('metrics:agency:[agencyId]', 'max')` — invalidate per-agency metrics
7. return { ok: true, submission, traveler, was_new_traveler }
```

**Phase split (UI ↔ server):**

- **Caminho A — sem match:** operador clica "Criar lead" (com ou sem Passo 2 preenchido). Cliente envia `manualLeadSchema` com `confirm_reuse_traveler_id` undefined e `custom` (vazio se Passo 2 pulado). Servidor cria tudo em uma chamada.

- **Caminho B — com match:** primeira chamada do cliente envia `manualLeadSchema` sem `confirm_reuse_traveler_id`. Servidor retorna `{ needs_confirmation: true, candidate }` (NÃO cria). UI mostra dedup warning. Operador escolhe "Reutilizar" / "Reutilizar e atualizar" / "Editar dados". Cliente reenvia `manualLeadSchema` com `confirm_reuse_traveler_id = candidate.id` e `sync_traveler_fields = true | false`. Servidor cria.

### Domínio `src/domains/leads/` (modificações)

- `actions.ts`: adiciona `createManualLeadAction`
- `index.ts`: re-exporta `createManualLeadAction` (já é client-safe? Não — é server action. Manter em `actions.ts`, importar de `@/domains/leads/actions`)
- `types.ts`: adiciona `source: 'public_form' | 'manual'` e `created_by_user_id: string | null` em `SubmissionRow`
- `repositories/submissions.ts`: adiciona `insertManualSubmission`
- `repositories/travelers.ts`: novo arquivo
- `schemas/manual-lead.ts`: novo arquivo
- `schemas/errors.ts`: adiciona constantes novas

## UI: drawer de 2 passos

### Localização

- Renderizado a partir do header do painel "Leads" no `OverviewTab.tsx` (ou equivalente) do `/trips/[tripId]/overview`
- Estado local: `isCreateLeadOpen` no componente pai
- Botão escondido se `tripGroup.status === 'closed'` ou se user não é owner/admin
- **Surface:** `Sheet` do shadcn (já existe em `src/components/ui/sheet.tsx`). Mobile usa `side="bottom"` (bottom-sheet); desktop usa `side="right"`. Não existe `ResponsiveSurface` primitive ainda — o componente `ManualLeadDrawer` encapsula a escolha de side via prop `side?: "right" | "bottom" | "responsive"`, e a página pai decide com base em `useMediaQuery` (hook já existe em `src/hooks/use-media-query.ts`)
- **Componentes shadcn/ui usados:** `Sheet`, `SheetContent`, `SheetHeader`, `SheetTitle`, `SheetDescription`, `Button`, `Input`, `Label`, `RequiredIndicator` (já em `src/components/ui`), `Textarea`, `Tooltip`, `Badge`, `Table`, `EmptyState`
- **Phone input:** mesmo componente compartilhado do form público (verificar extração); se ainda inline, usar `Input` com máscara `applyPhoneMask` de `src/lib/contact.ts`

### Layout (desktop ≥1024px)

```
┌────────────────────────────────────────────────┐
│ Adicionar lead                            [✕]  │
│ ──────────────────────────────────────────────│
│ ●───── Dados de contato                        │
│ ○     Respostas do formulário (se houver)      │
│                                                │
│ Nome completo *                                │
│ [_________________________________]            │
│                                                │
│ Email *                                        │
│ [_________________________________]            │
│                                                │
│ Telefone / WhatsApp *                          │
│ [+55 (11) ___________]   ← mesma máscara       │
│                                                │
│ Pessoas                                        │
│ [-] 1 [+]                                      │
│                                                │
│ Observação                                     │
│ [_________________________________]            │
│ [_________________________________]            │
│                                                │
│ ──────────────────────────────────────────────│
│ [Cancelar]                  [Próximo]          │
└────────────────────────────────────────────────┘
```

### Layout (mobile <768px)

Drawer full-screen, mesmo conteúdo, mas:
- Stack vertical sem 2-col em lugar nenhum
- CTA sticky no rodapé (`Cancelar` à esquerda, `Próximo` à direita)
- Touch targets ≥44x44px
- Safe-area-inset-bottom respeitado

### Passo 2 (só se `tripGroup.form_fields.length > 0`)

- Header do drawer muda: `●─────● Respostas do formulário`
- Renderiza os form_fields da viagem usando o mesmo widget do form público
- Estado do form local — não persiste entre drawer opens
- CTA: `[Voltar]` à esquerda, `[Pular]` (à esquerda do Criar) ou `[Criar lead]` à direita

### Dedup warning (entre passos ou após passo 1)

Aparece quando action retorna `needs_confirmation`:

**Desktop (≥1024px):**
```
┌────────────────────────────────────────────────┐
│ ⚠ Encontramos um traveler com este email       │
│                                                │
│ Campo        Cadastrado       Novo             │
│ ──────────────────────────────────────────      │
│ Nome         Maria Silva      Maria Silva      │
│ Email        maria@x.com      maria@x.com      │
│ Telefone     (11) 98888-1234  (11) 98888-1234  │
│                                                │
│ ✓ Sem diferenças                               │
│                                                │
│ 3 leads anteriores                  ver leads → │
│                                                │
│ [Reutilizar (manter dados cadastrais)]         │
│ [Reutilizar e atualizar dados cadastrais]      │
│ [Editar dados]                                 │
└────────────────────────────────────────────────┘
```

**Mobile (<768px):**
```
┌──────────────────────────────────────┐
│ ⚠ Encontramos um traveler com este   │
│   email                              │
│                                      │
│ Nome                                 │
│ Cadastrado: Maria Silva              │
│ Novo:      Maria Silva               │
│                                      │
│ Email                                 │
│ Cadastrado: maria@x.com              │
│ Novo:      maria@x.com               │
│                                      │
│ Telefone                              │
│ Cadastrado: (11) 98888-1234          │
│ Novo:      (11) 98888-1234           │
│                                      │
│ ✓ Sem diferenças                     │
│ 3 leads anteriores        ver leads →│
│                                      │
│ [Reutilizar (manter dados)]          │
│ [Reutilizar e atualizar]             │
│ [Editar dados]                       │
└──────────────────────────────────────┘
```

**Com diferenças** (ex: nome com typo):
```
Campo        Cadastrado       Novo
─────────────────────────────────────
Nome         Maria Silva      Maria S.    ← linha com bg-warning-container text-warning
```

### Indicadores passivos

**`submissions-drawer.tsx`** (existente): badge "Manual" próximo ao nome do traveler quando `submission.source === 'manual'`. Cor `bg-secondary text-secondary-foreground`. Não exibe badge quando source é `public_form`.

**Painel "Leads" do overview** (existente):
- Adiciona filtro chip "Origem" no header: `[Todas] [Manual] [Público]` (default Todas)
- Estado do filtro em URL (`?source=manual`) para share/back
- Cada row NÃO mostra badge individual — só o filtro global comunica

## Estados & edge cases

| Cenário | Comportamento |
|---|---|
| User não autenticado | Botão não renderiza; action throws "unauthenticated" |
| User é member (não admin) | Botão não renderiza; action throws MANUAL_LEAD_FORBIDDEN |
| Trip de outra agência | Action throws MANUAL_LEAD_CROSS_AGENCY |
| Trip fechada | Botão não renderiza; se chamada direta, MANUAL_LEAD_CLOSED |
| Trip com `form_fields.length === 0` | Passo 2 não renderiza; indicador mostra "1 de 1" |
| Email + telefone ambos vazios | Validação Zod bloqueia (ambos required) |
| Email ou telefone com formato inválido | Validação Zod bloqueia com mensagem no campo |
| Match exato (todos campos iguais) | Mostra "✓ Sem diferenças"; botão principal é "Reutilizar (manter)" |
| Match com diferença só em nome | Linhas diferentes com `bg-warning-container text-warning`; ambos botões de reuso visíveis |
| Match com diferenças em email/phone | Aviso vermelho: "⚠ Email ou telefone diferentes — verifique antes de reusar" |
| `confirm_reuse_traveler_id` enviado mas match sumiu | Action throws MANUAL_LEAD_TRAVELER_MISMATCH (race) |
| Custom fields parciais | Salvos como JSONB parcial; UI mostra "X de Y respostas preenchidas" no drawer do submission |
| Network error durante submit | Toast "Não foi possível adicionar o lead. Tente novamente."; form preservado |
| Action retorna erro inesperado | Mesma mensagem genérica; log server-side preserva causa raiz |
| Sucesso | Toast "Lead de Maria Silva adicionado." + "Ver lead"; drawer fecha; lista atualiza via invalidação de query |

## Acessibilidade

- Drawer: focus trap (já provido por shadcn/ui Sheet/Drawer); Escape fecha
- Form fields: `<label>` associado via `htmlFor`; `aria-required="true"` quando obrigatório
- Asterisco de required: cor `text-destructive` + ícone `aria-hidden`; texto alternativo no label
- Phone mask: aceita paste com formatação arbitrária, re-formata ao perder foco
- Validação Zod: focus pula para primeiro campo com erro; `aria-invalid="true"`; `aria-describedby` aponta para mensagem de erro
- Step indicator: `aria-current="step"` no passo ativo; `aria-label="Passo 1 de 2: Dados de contato"`
- Dedup diff table: `<table>` semântica com `<th scope="col">` e `<caption>` (visualmente hidden) descrevendo o contexto
- Touch targets: `min-h-11 min-w-11` (44x44) em todos os botões e inputs numéricos (per AGENTS.md)
- Cor: badge "Manual" usa `bg-secondary text-secondary-foreground` (tokens, não hardcoded); contraste testado contra `bg-surface`
- Mobile drawer: `pb-safe` (safe-area-inset-bottom) no footer
- Mobile stepper: `text-base` (não `text-sm`) para legibilidade
- Sucesso/Erro toast: `role="status"` e `role="alert"` respectivamente (provido pelo sonner)

## Segurança

| Vetor | Mitigação |
|---|---|
| Auth ausente | `getCurrentUserId()` no início da action; falha → erro "Sessão expirada" |
| Authz (member tenta criar) | `requireAgencyAdminRole()` antes de qualquer operação; UI esconde botão para member |
| Cross-agency IDOR | `selectTripGroupById` filtrado por agency_id; mismatch → MANUAL_LEAD_CROSS_AGENCY |
| Trip fechada | Validação de `trip_group.status === 'closed'` na action; UI esconde botão |
| Dedup cross-agency leak | `findTravelerByEmailOrPhone(agencyId, ...)` sempre escopado à agency do caller |
| `confirm_reuse_traveler_id` race | Server re-executa match; mismatch entre `candidate.id` e `confirm_reuse_traveler_id` → MANUAL_LEAD_TRAVELER_MISMATCH |
| Race email duplicado | `unique (agency_id, email)` em `travelers` (já existe); repository usa `upsert` com `onConflict: 'agency_id,email'` |
| `notes` XSS | Renderizado como texto puro no submissions-drawer (sem `dangerouslySetInnerHTML`) |
| Input validation bypass | Zod com `.max()` ANTES de `.regex()` (per AGENTS.md); falha → erro de validação localizado |
| ReDoS | Schemas usam primitivos Zod (`string`, `email`, `uuid`); sem regex custom pesado |
| Open redirect | Sem URLs user-supplied; action não retorna URLs |
| Rate limit (v1) | Sem rate limit explícito. Justificativa: agência típica tem < 50 members; criação manual é ato raro (≤ dezenas/dia). Aceito para v1. v2 deve adicionar preset `manualLead.create: { perUser: 30/min, perAgency: 200/min }` quando existir infra de rate limit no projeto. |
| Audit trail | `created_by_user_id` em `trip_submissions` registra quem criou; `updated_at` em `travelers` registra última atualização |
| Information leakage | Mensagens de erro são genéricas e localizadas; logs server-side preservam stack trace para debugging |

## Testes (TDD)

| Tipo | Arquivo | Cobertura |
|---|---|---|
| Schema | `src/domains/leads/schemas/__tests__/manual-lead.test.ts` | min/max, .max() antes de regex, custom default `{}`, confirm_reuse_traveler_id optional, sync_traveler_fields default false, refine exige sync_traveler_fields quando confirm_reuse_traveler_id presente |
| Repository | `src/domains/leads/repositories/__tests__/travelers.test.ts` | findTravelerByEmailOrPhone (match email, match phone, no match, cross-agency no match); insertTraveler; selectTravelerWithSubmissions |
| Repository | `src/domains/leads/repositories/__tests__/submissions-manual.test.ts` | insertManualSubmission (passa created_by_user_id, default source) |
| Actions | `src/domains/leads/__tests__/actions-manual.test.ts` | happy path new traveler sem custom; happy path new traveler com custom; happy path reuse sem sync; happy path reuse com sync; needs_confirmation path (sem create); permission denied; cross-agency denied; closed trip denied; race (confirm_reuse_traveler_id mismatch); refine validation (sync_traveler_fields ausente); erro unknown |
| Component | `src/components/leads/__tests__/manual-lead-drawer.test.tsx` | renders step 1; advances to step 2 when form_fields exist; dedup diff renders; reuse/edit buttons; cancel resets form; usa `useTransition` para submit |
| Component | `src/components/leads/__tests__/manual-lead-drawer.test.tsx` | renders step 1; advances to step 2 when form_fields exist; dedup diff renders; reuse/edit buttons; cancel resets form |
| Component | `src/components/leads/__tests__/traveler-match-warning.test.tsx` | renders diff; highlights differences; renders "Sem diferenças"; shows submission count |
| A11y | `src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx` | axe (vitest-axe); focus order; ARIA labels; required field indicators |
| Indicator | `src/components/leads/__tests__/submissions-drawer-badge.test.tsx` | badge renders when source='manual'; not rendered when source='public_form' |
| Skeleton | `src/components/leads/__tests__/manual-lead-drawer-loading.test.tsx` | se houver loading.tsx separado, estrutura espelha layout real |

**Coverage target:** lines/statements/functions ≥ 75%, branches ≥ 70% (per AGENTS.md).

## Definition of Done

- [ ] Migration committed and applied (`source`, `created_by_user_id`, index, CHECK constraint)
- [ ] `src/integrations/supabase/types.ts` regenerado
- [ ] Schemas: `manual-lead.ts` com `.max()` antes de regex
- [ ] Repositories: `insertManualSubmission`, `findTravelerByEmailOrPhone`, `insertTraveler`, `selectTravelerWithSubmissions`
- [ ] Action: `createManualLeadAction` com dedup round-trip, sync_traveler_fields, erros localizados
- [ ] Client wrapper com `useTransition` para submit do drawer; action faz revalidation server-side
- [ ] UI: `ManualLeadDrawer` 2-passos com `ResponsiveSurface` (mobile Drawer / desktop Sheet)
- [ ] UI: `TravelerMatchWarning` responsivo (table desktop / cards mobile)
- [ ] UI: badge "Manual" no `submissions-drawer` quando aplicável
- [ ] UI: filtro "Origem" no painel de leads da viagem
- [ ] UI: botão escondido quando trip fechada ou user não-admin
- [ ] UI: tooltip first-use no botão
- [ ] A11y: axe clean, focus management, ARIA labels
- [ ] All tests passing (≥ 75% coverage)
- [ ] `npm run lint` passing
- [ ] `npm run build` passing
- [ ] `npm run test:coverage` passing
- [ ] Dogfood: criar lead manual em staging; verificar drawer, métricas, status, timeline, badge

## Out of scope (v1)

- Edição de lead manual depois de criado (v2 — depende de "editar lead" para qualquer submission)
- Deleção de lead manual (v2 — depende de "deletar lead" para qualquer submission)
- Backfill com data passada (v2 — requer import em massa CSV ou wizard de data)
- Auto-save durante o form (ato pontual, não contínuo)
- Undo após criar (sem deleção, undo é inconsistente)
- Multi-traveler per lead (group bookings) — continua one-submission-per-traveler
- Origens adicionais (CSV import, API integration) — enum `source` aceita extensões futuras
- Detecção de duplicatas em tempo real conforme o operador digita (debounced query) — v2 se performance permitir
- Histórico de edições do lead manual (audit trail) — coberto parcialmente por `submission_status_history`
- Notificação automática ao traveler quando lead é criado manualmente (futuro)
- Rate limit específico para `createManualLeadAction` — v2 quando existir infra de rate limit no projeto (ver tabela Segurança acima)
