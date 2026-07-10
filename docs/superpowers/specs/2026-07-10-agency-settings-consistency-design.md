# Consistência da personalização da agência (draft unificado)

**Status:** Locked (post grill-me, pre-plan)  
**Date:** 2026-07-10  
**Branch:** `felipcsousa/improve-agency-config`  
**Worktree:** `orca/workspaces/tripkit/improve-agency-config`  
**Scope:** G1 — núcleo de consistência (lifecycle do logo, dirty/baseline/SPA, defaults de copy, warning de contraste)  
**Prior art:** `docs/superpowers/specs/archive/2026-06-15-agency-public-form-personalization-design.md`  
**Critique:** `.impeccable/critique/2026-07-09T23-07-27Z__src-app-app-settings-agency.md`

## Contexto

A tela `/settings/agency` personaliza logo, cor de destaque e mensagens do formulário público. O spec de 2026-06-15 lockou **upload de logo imediato no Storage** e **DB só no Salvar**, com mitigação de orphan via `beforeunload`. Uma rodada de critique + exploração de corner cases mostrou que esse contrato **quebra a confiança do operador e o form público**:

| ID | Gap | Impacto UX |
|----|-----|------------|
| P0a | Remover logo apaga Storage na hora; DB ainda aponta ao URL | Viajante vê imagem quebrada antes do Salvar |
| P0b | Descartar após remove restaura URL morto na UI | Operador acha que desfez; não desfez |
| P1a | Dual model sem messaging | “Logo subiu = tudo salvo” |
| P1b | Baseline de Descartar = SSR inicial, não o último publish | Descartar após Salvar volta ao estado errado |
| P1c | Só `beforeunload` | Sidebar/SPA sai dirty em silêncio |
| P1d | Default de sucesso diferente na prévia vs form real | Prévia mente |
| P1e | Contraste AA não é gate; swatch “disabled” contornável | CTA ilegível possível |
| P1f | Multi-agency + `maybeSingle` | Fora de escopo (produto single-tenant) |

Este spec **reabre apenas o lifecycle de publicação e a higiene de dirty/copy/contraste**. Não redesenha a feature de branding nem a IA da página.

## Decisões locked (grill-me 2026-07-10)

| # | Código | Decisão |
|---|--------|---------|
| 1 | **A** | Draft unificado: logo, cor e mensagens só afetam o viajante após **Salvar alterações** |
| 2 | **A1** | Logo em rascunho = `File` + `objectURL` local; Storage só no Salvar |
| 3 | **B1** | Política de falha no publish: viajante protegido; erro legível; retry se upload ok e DB falhou |
| 4 | **C1** | Guard de navegação SPA quando dirty + Descartar/baseline honestos (`lastPublished`) |
| 5 | **D1** | Default canônico de mensagens (especialmente sucesso) em editor, prévia e form real; normalizar vazio/whitespace → `null` |
| 6 | **E2** | Contraste: **aviso** se ratio &lt; 4.5:1; **não** bloqueia Salvar |
| 7 | **F1** | Multi-agency / agency picker **fora de escopo** |
| 8 | **G1** | Escopo = núcleo de consistência (PRs abaixo); sem trip real na prévia, sem cron de orphans históricos, sem autosave server |

### Explicitamente fora de escopo

- Agency switcher / reescrita de `maybeSingle` multi-membership  
- Cron de limpeza de orphans legados no bucket  
- Prévia com viagem real / campos custom do form  
- Autosave ou draft row no servidor  
- Rejeitar Salvar por contraste insuficiente  
- Clear accent → `null` na UI, `onError` fallback no header público (nice-to-have, não G1)  
- Alterar papéis owner vs admin  

### Supersede parcial do spec 2026-06-15

As decisões **#12** (save manual atômico), **#16–17** (preview / accent scope) e o grosso do schema **permanecem**.  
Ficam **substituídas** neste ciclo:

- **#13** (upload imediato + orphan via beforeunload) → **A + A1 + B1 + C1**  
- **#22** (proibição de `AutoSaveIndicator`) — o chrome atual já usa indicator de status em save manual alinhado a Trip Settings; **mantém-se o indicator como feedback de status**, sem autosave  
- Defaults de copy implícitos / divergentes → **D1**

## Modelo mental (UX)

**Contrato em uma frase (Marina):**  
> “Tudo que você mexe aqui é rascunho. O viajante só vê depois de **Salvar alterações**.”

| Ação do operador | UI / prévia | Form público (`/f/...`) |
|------------------|-------------|-------------------------|
| Editar logo / cor / textos | Atualiza na hora | **Inalterado** |
| Descartar | Volta ao último **publicado** | Inalterado |
| Salvar com sucesso | “Salvo” + baseline = estado atual | **Novo branding** |
| Sair com dirty (sidebar, link interno) | Confirm de saída | Inalterado |
| Remover logo (rascunho) | Some na prévia | Logo antigo **ainda no ar** até Salvar |

### Microcopy (PT-BR, tom concierge)

- Helper persistente (perto do save ou sob o header da página):  
  **“Alterações no link público só valem depois de Salvar.”**
- Confirm de saída dirty:  
  **“Há alterações que ainda não foram publicadas no link dos viajantes. Sair sem salvar?”**  
  Ações: **Continuar editando** (primary dismiss) / **Sair** (destructive ou outline).
- Erro upload no Salvar:  
  **“Não foi possível enviar o logo. Nada foi publicado.”**
- Erro DB após upload ok:  
  **“O logo foi enviado, mas a publicação falhou. Tente Salvar de novo.”**
- Warning contraste (E2):  
  **“Esta cor pode deixar o botão difícil de ler no link público.”**

Sem emojis no chrome. Sem “Salvo ✓” no label do botão (status só no `AutoSaveIndicator`).

## Arquitetura

### Draft state (client)

Além de `PublicBranding` em memória:

```ts
type LogoDraft =
  | { kind: "unchanged" }
  | { kind: "file"; file: File; previewUrl: string } // objectURL
  | { kind: "removed" }
  | { kind: "uploaded-pending-db"; logo: Logo } // B1: upload ok, DB falhou
```

- `lastPublished: PublicBranding` — inicial = props SSR; atualiza **somente** após Salvar ok.  
- `isDirty` — true se branding ≠ lastPublished **ou** `LogoDraft` ≠ `unchanged`.  
- Unmount / Descartar: `URL.revokeObjectURL` quando `kind === "file"`.

### Publish pipeline (server, B1)

Preferência: **uma** server action orquestradora (ex. `publishAgencyBrandingAction`) que recebe:

- branding fields (accent, copy, logo reference se já known)  
- opcional: `FormData` file para logo novo  
- flag `removeLogo: boolean`

Ordem:

1. `requireAgencyAdminRole()`  
2. Se file: `validateLogoFile` + `uploadAgencyLogo` → `newLogo`  
   - falha → return error; **sem** update DB  
3. Montar `PublicBranding` final:  
   - remove → `logo: null`  
   - newLogo → esse logo  
   - senão → logo atual do payload (inalterado)  
4. Normalizar copy (trim; empty → null); validar Zod; `applyAccentContrast`  
5. `updateAgencyPublicBranding`  
   - falha → return error; se step 2 criou `newLogo`, client guarda `uploaded-pending-db` para retry **sem** re-upload  
6. Best-effort `deleteAgencyLogo` do `storagePath` antigo se trocou ou removeu e DB ok  
7. Return branding publicado

**Não** chamar upload/remove de Storage a partir do `LogoUploader` no click (só valida tipo/tamanho no client e atualiza draft).

### Dirty / SPA (C1)

- Descartar → `branding = lastPublished`, `logoDraft = unchanged`, limpa erro/detected color, revoke URLs.  
- Após Salvar ok → `lastPublished = published`, `logoDraft = unchanged`, `isDirty = false`.  
- `beforeunload` quando dirty (mantém).  
- **Guard SPA:** quando dirty, interceptar navegação client-side do shell autenticado (sidebar, bottom nav, links internos que saem de `/settings/agency`). Prefer seam existente do app; se não houver, confirmation nativa ou surface do design system na camada de nav — detalhe no plan de implementação.  
- Não bloquear navegações que não desmontam o form (não aplicável hoje).

### Defaults de mensagem (D1)

Módulo canônico no domain (export client-safe), por exemplo:

```ts
export function defaultSuccessMessage(agencyName: string): string {
  return `Interesse enviado para ${agencyName}.`
}
export function defaultClosedMessage(): string { /* string atual do público */ }
export function defaultDeadlinePassedMessage(): string { /* string atual do público */ }
```

- **Editor** placeholders = esses defaults (success com nome da agência da página).  
- **Prévia** e **form público**: `null` / missing → mesmo helper.  
- **Save path:** strings só whitespace ou `""` → `null` (client + server).  
- Closed / deadline: centralizar as strings que o público já usa (sem mudar o wording sem necessidade).

### Contraste (E2)

- Função de ratio WCAG entre `accent.bg` e `accent.fg` (fg já calculado).  
- Se ratio &lt; 4.5: mostrar warning na UI (e opcionalmente estado visual discreto na prévia).  
- **Não** desabilitar Salvar; **não** falhar Zod/action por contraste neste ciclo.  
- Swatch de baixo contraste: preferir warning/tooltip honesto em vez de `disabled` contornável por HSL (alinhado a E2).

## Componentes / seams

| Unidade | Responsabilidade |
|---------|------------------|
| `AgencyBrandingForm` | Draft state, lastPublished, dirty, discard, save orchestration call, SPA-related dirty flag exposure se necessário |
| `LogoUploader` | UI de file/remove; emite File \| remove \| clear; **sem** server actions de storage no click |
| `publishAgencyBrandingAction` (ou rename claro) | Pipeline B1 |
| `messages` defaults module | D1 |
| `contrast` helpers | ratio + warning predicate |
| `MockPublicForm` / public form | Consumir defaults D1 |
| App shell nav (mínimo) | Honor dirty guard C1 |

## Error handling

| Falha | Comportamento |
|-------|----------------|
| Validação Zod | “Dados inválidos.” estático; dirty mantém |
| Sem permissão | Mensagem de role existente; sem leak |
| Upload falha | B1 copy; DB intocado |
| DB falha pós-upload | B1 copy; draft `uploaded-pending-db`; público no branding antigo |
| Delete antigo falha | Log server; publish considerado sucesso (orphan residual aceitável) |
| Sessão expirada no save | Erro genérico de action (sem novo fluxo de re-login neste ciclo) |

## Testing (mínimo por PR)

### PR1 — Publish pipeline logo

- Select file não chama upload action  
- Remove click não chama delete action  
- Save com file: upload → DB; ordem verificável em mocks  
- Upload fail → DB não chamado  
- DB fail após upload → client em estado retry; segundo save sem segundo upload se pending-db  
- Remove + save: DB `logo: null`; delete storage best-effort após DB  

### PR2 — Baseline / Descartar / SPA

- Save → edit → Descartar restaura **pós-save**  
- Dirty → beforeunload handler registrado  
- Dirty → tentativa de nav mostra confirm; cancel mantém página  
- Pristine → nav sem confirm  

### PR3 — Defaults copy

- null success: editor placeholder, preview e public form usam a **mesma** string canônica  
- whitespace no save → null no payload  
- closed/deadline defaults centralizados  

### PR4 — Contraste warning

- ratio &lt; 4.5 → warning visível  
- ratio ≥ 4.5 → sem warning  
- Salvar ainda habilitado com warning  

## Planos de correção (PRs)

Ordem: **PR1 → PR2 → PR3 → PR4** (PR3 e PR4 paralelizáveis após PR1).

### PR1 — Publish pipeline do logo (P0)

- A1 + B1 end-to-end  
- Microcopy de “só publica ao Salvar”  
- Extract de cor a partir do blob local  

### PR2 — Baseline, Descartar, SPA guard (P1)

- `lastPublished`  
- C1 confirm de saída  
- beforeunload mantido  

### PR3 — Defaults canônicos (P1)

- D1 module + wiring editor/preview/public + normalização  

### PR4 — Warning de contraste (P1/P2)

- E2 UI + ratio helper tests  

## Critérios de sucesso (dogfood)

1. Remover logo, **não** salvar, abrir link público → logo antigo permanece.  
2. Remover, Descartar → UI com logo antigo; público intacto.  
3. Novo logo + cor, clicar item da sidebar → confirm; cancelar permanece na página.  
4. Salvar, editar de novo, Descartar → estado **pós-save**, não o load inicial.  
5. Mensagem de sucesso vazia: prévia e submit real com a **mesma** frase canônica.  
6. Accent de baixo contraste: aviso visível; Salvar funciona.

## Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| Arquivo grande só falha no Salvar | Validação client de tipo/tamanho no select (espelha server) + mensagem no save |
| objectURL leak | revoke em discard, unmount, e após save ok |
| Guard SPA incompleto (alguns links escapam) | Cobrir shell primary nav; documentar residual se Link arbitrário em children |
| Orphans de retry `uploaded-pending-db` se operador abandona | Aceito em G1; same class que orphan v2 do spec antigo |
| Extract de cor em File local difere de URL remota | Aceitável; preferir canvas no blob |

## Open points for plan (não bloqueiam design)

- Seam exata do guard SPA no layout autenticado (qual arquivo / API).  
- Manter `uploadAgencyLogoAction` / `removeAgencyLogoAction` exportados para compat ou colapsar só na action de publish (plan escolhe o menor churn).  
- Nome final da action (`publishAgencyBrandingAction` vs estender `updateAgencyBrandingAction` com FormData opcional).
