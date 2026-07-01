# Personalização da página pública por agência

**Status:** Draft (post-brainstorming, pre-plan)
**Date:** 2026-06-15
**Branch:** `feat/agency-public-form-personalization`
**Worktree:** `.worktrees/agency-public-form-personalization`
**Scope:** v1 — single-tenant branding for the public form page

## Contexto

A TripKit hoje expõe uma única "marca global" (amarelo `#FFCC24` + nome "TripKit") na página pública do formulário de captação de viajantes (`/f/[agencySlug]/[tripSlug]`). A agência dona do grupo de viagem aparece pelo **nome** e por um avatar de iniciais, mas não tem **nenhum** controle sobre:

- Logo (sempre iniciais em avatar)
- Cor de destaque (sempre o amarelo hard-coded)
- Textos dos estados `success`, `closed` e `deadline_passed` (sempre os defaults)

O schema da tabela `agencies` hoje tem só `id, name, slug, created_at`. Não há bucket de Storage configurado.

Esta feature entrega a personalização mínima viável para que a agência veja a página pública como **dela** — logo, uma cor accent (com contraste WCAG AA automático), e três textos customizados — sem abrir caminho para domínio próprio, multi-tema, ou override por viagem.

## Decisões locked

Todas as decisões abaixo foram tomadas durante o brainstorming + grill-me de 2026-06-15. Não renegociar sem nova rodada de brainstorming.

### Brainstorming (decisões de produto)

| # | Decisão | Justificativa |
|---|---|---|
| 1 | Customização global da agência, sem override por viagem | Mantém modelo de dados simples; v1 não precisa de hierarquia |
| 2 | Logo via **URL** ou **upload** (escolha do usuário no form) | Cobre 100% dos casos sem obrigar infra de Storage nova para quem já hospeda o logo |
| 3 | Uma cor accent (background + foreground contrastante calculada server-side) | Maximiza personalização sem quebrar o design system; sem palette editor |
| 4 | 3 mensagens customizadas: success, closed, deadline_passed (max 280 chars cada) | Cobre os 3 estados que o público vê; sem título/descrição próprios do form |
| 5 | Settings screen única em `/settings/agency` (owner/admin editam, member read-only) | Sem tabs (uma coisa só); permissoes seguem `agency_members.role` |
| 6 | Cor accent chega ao CSS via **CSS custom property inline** no wrapper público (`--agency-accent` + `--agency-accent-fg`) | Funciona com SSR, sem flash, sem JS extra, isolado à rota da agência |
| 7 | Cor accent tinge **avatar + CTA primário + focus rings** do form público; header `<header>` e resto do form ficam na paleta warm padrão | Equilíbrio entre personalização visível e legibilidade do nome da agência |
| 8 | **Contraste automático** via luminância relativa WCAG (`accent_fg` = branco se luma < 0.5, senão preto) | Garante AA no botão de Enviar sem pedir decisão manual |
| 9 | **Fallback sem logo**: avatar de iniciais (comportamento atual preservado) | Zero regressão para agências que não customizam |
| 10 | Validação de cor: **hex estrito** `#RRGGBB` (sem rgb/hsl/named) | Zod valida `^#[0-9A-Fa-f]{6}$` com `.max(7)` antes do regex (defense-in-depth contra ReDoS) |
| 11 | Logo: **PNG/JPG/WEBP**, max 500 KB; **SVG rejeitado** (XSS vector em inline SVG) | Sandboxing via `<img src>`; se SVG virar requisito, renderizar como img, nunca inline |
| 12 | Save flow: **botão único "Salvar alterações"** (não auto-save, não per-section); feedback concentrado no próprio botão (label + Toast de erro) | Branding é atômico; auto-save publicaria meio-estado para viajantes; AutoSaveIndicator não se aplica a save manual |
| 13 | Upload de logo: vai para Storage **imediatamente** (preview fica live); DB write só no Salvar | UX responsiva; risco de orphan mitigated por `beforeunload` guard |
| 14 | Sem domínio custom / CNAME / multi-idioma / tipografia custom (YAGNI) | v1 foca; melhorias ficam para brainstorm futuro |
| 15 | Rota: `/settings/agency` (nova IA); legacy `/configuracoes` segue como placeholder "Em breve." sem redirect | Permite evolução da IA sem quebrar compatibilidade |
| 16 | Preview da página pública: **componente compartilhado `PublicFormHeader`** extraído do `f/[...]/layout.tsx` para `src/components/trips/public-form-header.tsx` | Garante que o preview nunca mente; usado no settings (desktop e mobile) e no form público real |
| 17 | Cor accent aplicada **apenas** no escopo da rota `/f/[agencySlug]/[tripSlug]` | Não vaza para outras rotas públicas; zero efeito colateral no app autenticado |

### Grill-me (decisões de implementação)

| # | Decisão | Justificativa |
|---|---|---|
| 18 | Imagem do logo renderizada com `<img>` plain (sem `next/image`) | `next.config.ts` sem `images.remotePatterns`/`domains`; mesmo padrão do `cover_image_url` hoje |
| 19 | Upload/delete do Storage via **cliente autenticado + RLS** (sem service-role client) | Padrão Supabase; sem infra nova; Storage RLS valida path e role |
| 20 | Adicionar helper **`requireAgencyAdminRole()`** em `src/domains/_shared/current-agency.ts` | Falha rápida com erro amigável; RLS continua como backstop; substitui o pattern "confiar só no RLS" |
| 21 | Fallback de cor via **conditional className** (não CSS var com fallback function) | Mais explícito; `bg-[var(--agency-accent)]` não tem fallback automático quando var undefined |
| 22 | Drop do `AutoSaveIndicator` no settings | Componente desenhado pra auto-save; save manual tem feedback no próprio botão + Toast |
| 23 | `agency` continua aninhado em `trip.agencies` no `getPublicFormBundle`; só estender o join com `public_branding` | Menor churn; não quebra callers existentes; alinhado com pattern atual |
| 24 | Schema do logo: `{ value: string (URL), storagePath: string \| null } \| null` | `storagePath` facilita delete e cron de cleanup futuro; null quando URL externa |
| 25 | Migration commitada e aplicada **primeiro**, antes de qualquer código TS | Tipos novos são pré-requisito; TDD pode começar em paralelo por `contrast.test.ts` (pure) |
| 26 | Character counter: **2 estados só** (neutro `< 280`, destructive `>= 280`) | Mensagens curtas (280) não precisam de warning intermediário; menos barulho visual |
| 27 | Banner de member read-only **sem CTA** (só informativo) | YAGNI; member já sabe quem é o owner pelo sidebar; sem pendência técnica |
| 28 | PageHeader do settings **sem actions** (sem primary, sem secondary) | Botão Salvar está no form column; "Ver página pública" é redundante com tab "Visualizar" da viagem |
| 29 | Preview no mobile é **inline** (stack: Panel 1 → Panel 2 → Preview no fim) | Sem Drawer; preview sempre visível reflete estado atual; menos um componente |
| 30 | `PublicFormHeader` usa **`computeInitials` compartilhado** de `@/lib/initials` | Deleta inline duplicado em `(public)/f/[agencySlug]/[tripSlug]/layout.tsx`; DRY |
| 31 | `PublicFormHeader` em **`src/components/trips/public-form-header.tsx`** (junto de `public-interest-form.tsx`) | Mesma organização atual; criar pasta nova é YAGNI pra 1 componente |
| 32 | **Sem `revalidatePath`** em nenhuma action | Rota pública é dynamic por padrão; branding novo aparece no próximo request |
| 33 | Botão Salvar **inline no fim do form column** em mobile e desktop (não sticky bar) | Settings é curto; sticky bar adicionaria 2º fixed element (limite do AGENTS.md) |
| 34 | Botões "Trocar" + "Remover" **sempre visíveis** abaixo do logo (sem overlay hover) | Mobile UX estável; garante touch target 44×44; sem estado hover/active complicado |
| 35 | URL pública do Storage via `supabase.storage.from('agency-logos').getPublicUrl(path)` | Usa `NEXT_PUBLIC_SUPABASE_URL` já configurado; sem env nova |
| 36 | **Acesso desktop**: card do usuário no rodapé da sidebar → menu dropdown → "Configurações" → `/settings/agency` | Padrão Slack/GitHub; settings não é item primário de nav |
| 37 | **Acesso mobile**: 3º item na bottom nav "Conta" → `/settings/agency` | Bottom nav fica com 3 itens (Dashboard / Viagens / Conta) |
| 38 | Logo no header público: **quadrado 36×36** com `object-cover` | Mantém layout intacto; logos wide são cropped; recomendação no helper: usar versão quadrada |
| 39 | Preview no settings: **tamanho real** (header h-14, avatar 36px) | Honestidade visual; usuário vê exatamente o que o viajante verá |

## Modelo de dados

### Schema da tabela `agencies` (estendido)

```sql
alter table public.agencies
  add column public_branding jsonb not null default '{}'::jsonb;
```

`public_branding` é um blob JSON, validado server-side por Zod. Schema de domínio:

```ts
// src/domains/agencies/schemas/branding.ts
export const hexColorSchema = z
  .string()
  .max(7)
  .regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida. Use o formato #RRGGBB.");

export const accentSchema = z.object({
  bg: hexColorSchema,
  fg: hexColorSchema, // calculado server-side
});

export const logoSchema = z.object({
  value: z.string().max(2000).url().refine(
    (url) => url.startsWith("http://") || url.startsWith("https://"),
    "Use um link http ou https."
  ),
  storagePath: z.string().max(500).nullable(), // path no Storage se upload; null se URL externa
});

export const messagesSchema = z.object({
  success: z.string().max(280).nullable(),
  closed: z.string().max(280).nullable(),
  deadline_passed: z.string().max(280).nullable(),
});

export const publicBrandingSchema = z.object({
  logo: logoSchema.nullable(),
  accent: accentSchema.nullable(),
  copy: messagesSchema.nullable(),
});
```

**Schema serializado default** (DB): `'{}'::jsonb` (objeto vazio). Service layer normaliza para `null` em cada chave para o consumidor. Branco (`#FFFFFF`) NÃO é default; amarelo `#FFCC24` (front, fg `#1A1A1A`) é o default que o **front** aplica quando `accent` é null.

### Bucket de Storage

- **Bucket:** `agency-logos`
- **Public read:** sim (`anon` pode ler)
- **Authenticated write:** apenas arquivos em `{agency_id}/...`
- **Tamanho máximo:** 500 KB
- **MIME permitidos:** `image/png`, `image/jpeg`, `image/webp`
- **Path convention:** `{agency_id}/logo-{timestamp}.{ext}`

### RLS do Storage

```sql
-- bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-logos', 'agency-logos', true, 524288,
  array['image/png', 'image/jpeg', 'image/webp']
) on conflict (id) do nothing;

-- políticas
create policy "agency_logos_read_anon" on storage.objects
  for select to anon
  using (bucket_id = 'agency-logos');

create policy "agency_logos_write_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] = (
      select agency_id::text from public.agency_members
      where user_id = auth.uid()
      and role in ('owner','admin')
      limit 1
    )
  );

-- update + delete: mesma lógica
```

## Arquitetura

### Domínio novo: `src/domains/agencies/`

```
src/domains/agencies/
├── index.ts              # exports: schemas, types, public helpers (LEVE)
├── schemas/
│   └── branding.ts       # Zod schemas (acima)
├── types.ts              # PublicBranding, AgencyWithBranding (client-safe)
├── queryKeys.ts          # (anatomia padrão, sem uso ainda)
├── repositories/
│   └── agencies.ts       # selectAgencyByIdWithBranding, updateAgencyPublicBranding
├── services/
│   ├── agencies.ts       # getAgencyWithBranding, updateAgencyBrandingService
│   ├── storage.ts        # uploadAgencyLogo, deleteAgencyLogo
│   └── contrast.ts       # computeAccentForeground (pure, sem dependências)
└── actions.ts            # updateAgencyBrandingAction, uploadAgencyLogoAction, removeAgencyLogoAction
```

`index.ts` exporta apenas: schemas, types, helpers de domínio puros. Server actions importados via `@/domains/agencies/actions`.

### Service: `computeAccentForeground`

Pure function, testável sem mocks. Recebe `bg: string` (hex `#RRGGBB`), retorna `fg: string` (hex `#RRGGBB` ou `#FFFFFF`).

Algoritmo: luminância relativa WCAG. `L = 0.2126*R + 0.7152*G + 0.0722*B` (com `R/G/B` linearizados de sRGB). Se `L < 0.5` → `fg = "#FFFFFF"`. Senão → `fg = "#1A1A1A"` (off-black para harmonizar com a paleta warm).

### Server actions

| Action | Recebe | Retorna | Erros localizados |
|---|---|---|---|
| `updateAgencyBrandingAction` | `PublicBranding` validado | `{ ok: true }` ou erro | `"Sem permissão para editar a identidade visual."`, `"Dados inválidos."` |
| `uploadAgencyLogoAction` | `FormData` (File) | `{ url: string, storagePath: string }` ou erro | `"Tipo de arquivo não permitido."`, `"Arquivo excede 500 KB."` |
| `removeAgencyLogoAction` | `{ storagePath: string }` | `{ ok: true }` ou erro | `"Logo não encontrado."` |

Todas as actions:
- Chamam **`requireAgencyAdminRole()`** (`src/domains/_shared/current-agency.ts`, helper novo) que retorna `agencyId` se role ∈ {owner, admin}, lança `AgencyRoleError` caso contrário. RLS continua como backstop.
- Usam `import "server-only"` (no `actions.ts`).
- **Cliente autenticado** (cookies + anon key) para Storage upload/delete. RLS do Storage valida path `{agency_id}/...` e role.
- **Sem `revalidatePath`**. Rota pública é dynamic por padrão; branding aparece no próximo request.
- Catch blocks retornam string estática localizada. `error.message` nunca vai ao cliente.
- Server-side logs (não expor stack ao client).

### Repository

```ts
// selectAgencyByIdWithBranding(agencyId) → AgencyWithBranding | null
// updateAgencyPublicBranding(agencyId, branding) → void
```

Usa Supabase server client (`@/integrations/supabase/server`). Single source of truth para queries em `agencies`.

## Settings UI: `/settings/agency`

### Acesso à rota (novo entry point)

A página `/settings/agency` é **inacessível por padrão** — nenhum dos navs hoje tem entrada de Configurações. Adicionar:

- **Desktop (sidebar)**: o card do usuário no rodapé da sidebar (`src/app/(app)/layout.tsx:36-56`) vira um **botão/menu** que abre um dropdown com a entrada "Configurações" (`Settings` icon, já importado em `sidebar.tsx:10` mas unused). Padrão Slack/GitHub. Settings não é item primário de nav.
- **Mobile (bottom nav)**: adicionar 3º item "Conta" (`UserCircle` icon) em `bottom-navigation.tsx:9-12`. Bottom nav fica com 3 itens: Dashboard / Viagens / Conta. Active state: `pathname === '/settings' || pathname.startsWith('/settings/')`.
- **Legacy `/configuracoes`**: permanece como placeholder "Em breve." sem redirect.

### Composição

- `PageHeader` com título "Personalização da página pública" + descrição "Como sua agência aparece para os viajantes no link público de captação." **Sem actions** (sem primary, sem secondary). Botão Salvar está no form column.
- Grid: `grid gap-6 md:grid-cols-3`.
  - Coluna esquerda (span 2): dois `Panel`s + save footer.
  - Coluna direita (span 1): card de preview (sticky top-6 no desktop, no fim do stack no mobile).
- Mobile: mesma estrutura, single column. Preview inline no fim (depois dos Panels).

### Painel 1: Identidade visual

- **Drop zone** (160×160 desktop, full-width mobile, `rounded-xl border-dashed`):
  - Vazio: ícone `ImagePlus` + "Enviar logo" + helper "Arraste um arquivo ou clique para selecionar" + sub "PNG, JPG ou WEBP até 500 KB".
  - Preenchido: `<img>` com `alt="Logo de {agencyName}"` + **dois botões sempre visíveis abaixo**: "Trocar" (`Button variant="outline"`) e "Remover" (`Button variant="destructive"`), ambos `min-h-11` mobile. Sem overlay hover (mobile UX estável).
  - A drop zone vazia é um `<button type="button">` para keyboard. `<input type="file">` é `sr-only`, acionado via ref.
- **URL field** colapsado: `<details>` "Avançado: usar URL" com input de URL pública.
- **Cor de destaque**: swatch 40×40 + hex input monospace, juntos num controle `rounded-lg` com divider.
  - Click no swatch → `Popover` com 8 cores curadas (tokens existentes: `#FFCC24`, `#F5B800`, `#16A34A`, `#B54708`, `#D92D20`, `#2563EB`, `#111111`, `#FCFAF4`) + custom hex.
  - Validação de hex no blur. Erro inline se inválido.
  - Atualização ao vivo: clicar numa swatch ou digitar hex válido atualiza o form state e o preview.

### Painel 2: Mensagens da página pública

3 textareas empilhadas (space-y-5):
1. "Mensagem de sucesso" / helper "Exibida quando o viajante envia o formulário com sucesso."
2. "Inscrições encerradas" / helper "Mostrada quando as vagas do grupo já foram preenchidas."
3. "Prazo expirado" / helper "Mostrada quando o prazo para manifestações já passou."

Cada textarea:
- 4 rows, `min-h-24`, `resize-y`, `rounded-lg border border-input`.
- **Placeholder** = default atual em PT-BR (não pre-fill).
- Character counter `123/280` no canto inferior direito. **2 estados só**: neutro (`< 280`, cor muted) e destructive (`>= 280`, cor destructive + borda destructive no input).

### Save footer (rodapé do form column)

```
[Salvar alterações]   ← right-aligned desktop / full-width mobile
```

- Botão `Button variant="default"`, `min-h-11 md:min-h-10`.
- Disabled quando form é **pristine** (nenhum campo mudou desde o último save/load).
- Estados do botão (feedback concentrado nele, sem `AutoSaveIndicator`):
  - Pristine: "Salvar alterações" (disabled).
  - Dirty: "Salvar alterações" (enabled).
  - Pending (`useTransition`): "Salvando…" (disabled).
  - Saved (flash 2s): "Salvo ✓" (disabled). Volta para "Salvar alterações" pristine.
  - Error: volta para "Salvar alterações" dirty. Toast de erro (`showError` com mensagem localizada).
- Mobile: full-width no fim do form column. **Sem sticky bar** (form é curto; evita 2º fixed element).

### Mobile (<md)

- Single column. Dois `Panel`s stacked. Preview inline no fim (depois do form column).
- Sem secondary action no PageHeader. Sem Drawer.
- Botão Salvar inline no fim do form column (full-width), não sticky. Form column tem `pb-24` extra pra compensar bottom nav.
- Preview usa o mesmo `PublicFormHeader` que o desktop, renderizado em tamanho real (header h-14, avatar 36px).

### Permissões

- `role in ('owner', 'admin')` → modo edit. Banner não aparece.
- `role = 'member'` → modo read-only:
  - Banner no topo: ícone `Lock` + "Você pode visualizar a identidade visual da agência. Apenas owners e admins podem editar." **Sem CTA** (membro já sabe quem é o owner pelo sidebar).
  - Todos os inputs com `disabled` ou `readOnly`.
  - Botões "Trocar" / "Remover" do logo escondidos.
  - Salvar **não renderizado**.
  - Color picker swatch `disabled`.
- Página **não** é escondida/redirecionada para members (a leitura do brand state tem valor).

### Empty state

**Não há empty state.** A página nunca está "vazia" — está "não configurada". O `PageHeader` description cobre o "o que é isso". O preview mostra o estado default (avatar de iniciais + amarelo + mensagens defaults), que é a melhor "preview" do que os viajantes veem antes da agência salvar.

### Loading skeleton

`loading.tsx` na rota. Espelha o layout final com `Skeleton` primitivo.

- PageHeader: title bar (h-7, w-72), description bar (h-4, w-96), action button (h-10, w-40).
- Grid 3-cols (md+). Esquerda: 2 `Panel`s com headers + drop zone skeleton + URL input + color row. Direita: card com avatar 64×64 + 2 text bars.
- Mobile: single col com mesmos skeletons internos + sticky bar skeleton (h-11, full-width).

### Acessibilidade

- `<h1>` no `PageHeader`. `<h2>` nos `Panel`s.
- `label htmlFor` em todos os inputs. Helper text `aria-describedby`. Erro também `aria-describedby` + `aria-invalid`.
- Character counter `aria-live="polite"`, só anuncia ao cruzar threshold.
- Drop zone é `<button>`, não `<div>`. `<img alt="Logo de {agencyName}" />`.
- Color picker popover: `role="dialog"`, `aria-label`, focus trap, Esc fecha, focus volta ao trigger.
- Swatches: `<button aria-pressed="true|false" aria-label="Cor #FFCC24" />`.
- Save button: `aria-busy` durante save. "Salvo" no `AutoSaveIndicator` (já tem `role="status"`, `aria-live="polite"`).
- Tab order: PageHeader → drop zone → URL → swatch → hex input → msg 1 → msg 2 → msg 3 → Salvar.
- Touch targets 44×44 mobile, reset md+. `pb-24` no main.

## Renderização no form público

### Componente compartilhado: `PublicFormHeader`

Extraído de `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx` (atualmente inline) para **`src/components/trips/public-form-header.tsx`** (junto de `public-interest-form.tsx`).

Props:
```ts
type PublicFormHeaderProps = {
  agency: { name: string; branding: PublicBranding | null };
};
```

Comportamento:
- **Inicials**: usa `computeInitials()` compartilhado de `@/lib/initials` (deleta inline duplicado do layout público).
- Se `branding?.logo` é setado → renderiza `<img>` quadrado 36×36 com `object-cover` e `alt="Logo de {name}"`.
- Senão → renderiza avatar de iniciais (`<div className="size-9 ...">`) em `bg-primary` (default) ou `bg-[var(--agency-accent)]` (se branding tem accent).
- "Powered by TripKit" line mantido.
- Aplica `bg-[var(--agency-accent)] text-[var(--agency-accent-fg)]` no avatar quando accent está setado; senão `bg-primary text-primary-foreground`.

### Wrapper de CSS vars

`src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx` recebe branding do `getPublicFormBundle` e injeta CSS vars **apenas quando branding.accent existe**:

```tsx
<div
  style={agency.branding?.accent ? {
    "--agency-accent": agency.branding.accent.bg,
    "--agency-accent-fg": agency.branding.accent.fg,
  } as React.CSSProperties : undefined}
>
  <PublicFormHeader agency={{ name: agency.name, branding: agency.branding }} />
  {children}
</div>
```

Escopo local à rota `/f/[agencySlug]/...` — não vaza para outras rotas públicas. CSP permite inline `style=` (`style-src 'unsafe-inline'`).

### Aplicação da cor (conditional className)

No `PublicFormHeader` e no `PublicInterestForm`, **conditional className** entre default amarelo e accent custom:

```tsx
// Avatar do header (36×36):
branding?.accent
  ? "bg-[var(--agency-accent)] text-[var(--agency-accent-fg)]"
  : "bg-primary text-primary-foreground"

// Botão "Enviar" do form:
branding?.accent
  ? "bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] hover:opacity-90"
  : "bg-primary text-primary-foreground hover:bg-primary-hover"

// Focus ring dos inputs:
branding?.accent
  ? "focus-visible:ring-[var(--agency-accent)]"
  : "focus-visible:ring-ring"
```

Quando `branding.accent` é null, **CSS vars não são injetadas no wrapper** (style é `undefined`), e classes usam o fallback amarelo do design system.

### Mensagens customizadas

`PublicInterestForm` recebe `messages?: { success, closed, deadline_passed }` e renderiza o texto correto em cada estado. Se ausente, usa o default hard-coded atual.

### Resolução de branding

`getPublicFormBundle(agencySlug, tripSlug)` retorna o mesmo shape de hoje (`{ trip, fields }`) — `agency` continua **aninhado** em `trip.agencies`. Só estender o join em `selectTripGroupPublic` (`src/domains/trips/repositories/trip-groups.ts:46-60`) de `agencies!inner(slug, name)` para `agencies!inner(slug, name, public_branding)`.

Tipo `PublicTripGroup` fica: `TripGroupRow & { agencies: { slug: string; name: string; public_branding: PublicBranding | null } }`. **Uma única query**, sem request extra.

## Performance & SSR

- **Zero JS extra.** CSS vars são SSR'd no HTML inicial, sem flash, sem hydration mismatch.
- Sem `useEffect` para resolver branding.
- Rota pública segue `dynamic` (sem `revalidate`, sem `revalidatePath` em actions). Mudança no branding aparece no próximo request.
- Logo upload não bloqueia Salvar (resolvido pelo `uploadAgencyLogoAction` separado, que retorna URL imediatamente).
- Imagens do logo renderizadas com `<img>` plain (não `next/image` — mesmo padrão do `cover_image_url` hoje; evita configurar `images.remotePatterns`).

## Storage lifecycle

- **Upload**: `uploadAgencyLogoAction` valida mime + size, gera path `{agency_id}/logo-{timestamp}.{ext}`, faz upload via **cliente autenticado** (RLS valida path + role), retorna `{ url, storagePath }` via `supabase.storage.from('agency-logos').getPublicUrl(path)`.
- **Reference**: `agencies.public_branding.logo.value` (URL pública) + `agencies.public_branding.logo.storagePath` (path no Storage) são armazenados no save.
- **Remove**: `removeAgencyLogoAction` recebe `{ storagePath }`, extrai o path, deleta do Storage via cliente autenticado. Se `storagePath === null` (URL externa), só limpa o campo no save (não deleta nada do Storage).
- **Orphan mitigation (v1)**: `beforeunload` guard com `pristine === false`. Mensagem de confirmação se usuário tentar sair com mudanças não salvas (incluindo upload recente não commitado).
- **Orphan mitigation (v2, fora de escopo)**: cron diário que apaga arquivos em `agency-logos/` sem referência em `agencies.public_branding.logo.storagePath`. Query: `select public_branding->'logo'->>'storagePath' from agencies where public_branding->'logo'->>'storagePath' is not null`.

## Permissions

| Role | `/settings/agency` | `updateAgencyBrandingAction` | `uploadAgencyLogoAction` | `removeAgencyLogoAction` |
|---|---|---|---|---|
| `owner` | Edit | ✓ | ✓ | ✓ |
| `admin` | Edit | ✓ | ✓ | ✓ |
| `member` | Read-only | 403 | 403 | 403 |
| Anon (não autenticado) | Middleware redirect para `/login` (regra geral das rotas `(app)`) | N/A | N/A | N/A |

Página **não** fica escondida para members. A leitura do brand state tem valor (ex: member precisa saber o logo atual ao falar com viajantes).

## Erros e edge cases

| Caso | Comportamento |
|---|---|
| Logo URL com protocolo não-http/https | Zod rejeita (`.url().refine(http\|https)`) |
| Logo file > 500 KB | Server action retorna erro localizado, drop zone mostra estado destrutivo |
| Logo file com MIME não permitido | Server action retorna erro localizado |
| Hex color inválida | Zod rejeita, form field mostra `aria-invalid`, save fica disabled |
| Mensagem > 280 chars | Zod rejeita no server, character counter fica destructive |
| Usuário sem permissão tenta action via DevTools | Action retorna erro estático `"Sem permissão para editar a identidade visual."` |
| Bucket `agency-logos` não existe (DB migration não aplicada) | Upload falha com erro genérico `"Não foi possível enviar o arquivo. Tente novamente."` |
| Storage URL muda (Supabase re-configurado) | Logos existentes quebram — v1 não trata. Documentar em operational runbook |
| Branding `null` (agência nunca salvou) | Front aplica defaults: avatar de iniciais, `bg-primary`, mensagens hard-coded |
| Logo removido mas DB ainda referencia | Front detecta `branding.logo === null` e mostra iniciais |
| Race condition: dois admins salvam ao mesmo tempo | Last-write-wins (sem versionamento). Aceitável para v1 |

## Migrations

**Arquivo**: `supabase/migrations/YYYYMMDDHHMMSS_add_agencies_public_branding_and_storage_bucket.sql`

```sql
-- 1. Adicionar coluna public_branding
alter table public.agencies
  add column public_branding jsonb not null default '{}'::jsonb;

-- 2. Bucket de Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-logos', 'agency-logos', true, 524288,
  array['image/png', 'image/jpeg', 'image/webp']
) on conflict (id) do nothing;

-- 3. RLS: anon pode ler
create policy "agency_logos_read_anon" on storage.objects
  for select to anon
  using (bucket_id = 'agency-logos');

-- 4. RLS: authenticated owner/admin pode inserir na pasta da própria agência
create policy "agency_logos_write_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] = (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
      limit 1
    )
  );

-- 5. RLS: update + delete análogos
create policy "agency_logos_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] = (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
      limit 1
    )
  );

create policy "agency_logos_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] = (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
      limit 1
    )
  );
```

**Workflow** (per AGENTS.md):
1. Commit migration file first.
2. `supabase db push` (or `migration up`).
3. Rodar `supabase gen types typescript --local` para atualizar `src/integrations/supabase/types.ts`.

## Testes (TDD)

| Tipo | Arquivo | Cobertura |
|---|---|---|
| Schema | `src/domains/agencies/schemas/__tests__/branding.test.ts` | hex regex, max 280, jsonb inteiro, `accent_fg` schema |
| Contrast | `src/domains/agencies/services/__tests__/contrast.test.ts` | `computeAccentForeground` (white para luma baixa, off-black para luma alta) |
| Service | `src/domains/agencies/services/__tests__/agencies.test.ts` | getAgencyWithBranding, updateAgencyBranding, role check |
| Storage | `src/domains/agencies/services/__tests__/storage.test.ts` | upload valida mime/size, delete extrai path |
| Actions | `src/domains/agencies/__tests__/actions.test.ts` | mocks de auth + Supabase, error sanitization, permission denial |
| Public form | `src/components/public-form/__tests__/public-form-header.test.tsx` | header com/sem logo, CSS vars no DOM, mensagens customizadas |
| Settings UI | `src/app/(app)/settings/agency/__tests__/page.test.tsx` | pristine, save flow, error, file upload, color picker, mobile drawer |
| Permissions | `src/app/(app)/settings/agency/__tests__/page.permissions.test.tsx` | owner/admin edit, member read-only, anon redirect |
| A11y | `src/app/(app)/settings/agency/__tests__/page.a11y.test.tsx` | axe (vitest-axe), focus order, ARIA |
| Skeleton | `src/app/(app)/settings/agency/__tests__/loading.test.tsx` | estrutura espelha layout real |
| Public form integration | `src/app/(public)/f/[agencySlug]/[tripSlug]/__tests__/page.test.tsx` | branding custom aparece no header + CTA + mensagens |

**Coverage target:** lines/statements/functions ≥ 75%, branches ≥ 70% (per AGENTS.md).

## Definition of Done

- [ ] Migration committed and applied
- [ ] `agencies` domain completo (`index.ts` lean, `actions.ts`, `services/`, `repositories/`, `schemas/`, `types.ts`)
- [ ] `PublicFormHeader` extraído e usado em 3 lugares (public layout, settings desktop preview, settings mobile Drawer)
- [ ] Settings page implementada com 2 panels + preview card
- [ ] Save flow atômico (single button), disabled em pristine
- [ ] Read-only mode para members com banner
- [ ] Loading skeleton implementado
- [ ] All tests passing (≥ 75% coverage)
- [ ] `npm run lint` passing
- [ ] `npm run build` passing
- [ ] `npm run check` passing
- [ ] Dogfood report: `docs/dogfood/agency-personalization.md` (manual smoke do form público com branding custom vs default)
- [ ] AGENTS.md atualizado com regra nova (se houver): composição settings + uso de CSS vars no escopo da rota

## Out of scope (v1)

- Domínio custom / CNAME / subdomínio próprio
- Override de branding por viagem
- Multi-idioma
- Tipografia custom
- Palette editor (mais de uma cor)
- Histórico de versões do branding
- Rate limit específico
- Suporte a SVG no logo
- Cron de limpeza de orphan files (v2)
- Preview do form público em iframe real (v1 usa componente compartilhado)
- Storage URL rotation / migration (v1 assume URLs estáveis)
