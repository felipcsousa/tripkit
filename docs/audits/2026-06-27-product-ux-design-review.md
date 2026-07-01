# TripKit — Product / UX Design Review

> **Branch:** `analysis/produto-design-review` (a partir de `origin/main` @ `af9a6e4`)
> **Data:** 2026-06-27
> **Método:** análise estática do código (rotas, componentes, views, tokens, microcopy).
> **Projeto não foi rodado em runtime nesta passagem** — conclusões visuais (espaçamento,
> contraste percebido, ritmo) são inferidas do código e marcadas quando aplicável.
> Este relatório **não duplica** os audits prévios (`design-audit-correction-plan.md`,
> `design-motion-spec.md`, `audit-generic-fallbacks-placeholders.md`); ele os complementa
> com as dimensões que eles não cobriram: redundância de experiência, intuitividade,
> encantamento, IA e microcopy de ponta a ponta.

> **Reenquadramento crítico do briefing.** O briefing parte da premissa de que TripKit é
> um produto consumer de "planejar a viagem dos sonhos" / "concierge digital". **Não é.**
> TripKit é um **back-office operacional B2B para agências de viagem brasileiras**
> (captar interesse → gerenciar leads → fechar → recebíveis). O usuário é o **dono/agente
> da agência**, que opera dezenas de grupos e precisa de clareza operacional, não de
> sonho. Toda a análise abaixo é calibrada para essa realidade: o "encantamento" aqui é
> **confiança operacional e velocidade**, não emoção de viagem.

---

# 1. Resumo executivo

## Diagnóstico geral

TripKit é um produto **funcional e honesto**, com uma base técnica sólida (Next 16 /
React 19 / Supabase / domínios bem isolados) e um design system já formalizado
(`docs/design.md`, locked). As primitivas certas existem (`PageHeader`, `Panel`,
`PanelActionLink`, `EmptyState`, `TripSummary`) e a maioria das telas as usa. Isso é
raro e é o maior trunfo do produto hoje.

O problema **não é falta de UI** — é **fragmentação de linguagem e ausência de
orientação**. O mesmo conceito é chamado de 4 nomes diferentes (`Clientes` /
`Viajantes` / `Lead` / `Submissões`). Existem 3 rotas "Em breve." órfãs e um **link
quebrado real** no dashboard (`/recebimentos` → stub, em vez de `/receivables`). Não
existe **onboarding algum** nem **página de marketing**: o prospect cai num card de
login com um ícone de maleta. As tabs do detalhe da viagem **não têm estado ativo** e
a aba "Resumo" **duplica campos editáveis** da aba "Configurações". A camada de auth
fala português sem acentos ("invalidos", "Nao", "Faca") enquanto o resto do produto
fala PT-BR correto — parece escrita por outra pessoa.

A percepção atual é de um **CRUD administrativo caprichoso**, não de um sistema
operacional para agentes de viagem. Falta o sentimento de "o produto está organizando
a operação comigo".

## Principais forças

1. **Arquitetura de domínios limpa** (`src/domains/*`) — lógica de negócio testável,
   separada de UI e DB. Dívida técnica baixa para o estágio.
2. **Design system formal e majoritariamente seguido** — primitivas de composição
   (`PageHeader`, `Panel`, `EmptyState`, `TripSummary` com variantes), paleta warm
   distinta (off-white `#FCFAF4` + amarelo de decisão), tipografia única (Manrope).
   Isso diferencia TripKit visualmente de SaaS genérico.
3. **Disciplina anti-fallback/anti-placeholder** já instituída (vide
   `audit-generic-fallbacks-placeholders.md`): `href="#"` banido por regressão,
   `EmptyState` com ação, erros sanitizados. O nível de rigor aqui está acima da média.
4. **Form builder Tally-style** com IA clara (sidebar de categorias, drag-and-drop,
   auto-save, mobile drawer) — é a tela mais "produto" do conjunto.
5. **Branding público aplicado de ponta a ponta** — o accent da agência realmente
   reflete no formulário público via CSS vars (`--agency-accent`), com foreground
   auto-calculado para contraste.

## Principais fraquezas

1. **Caos terminológico** — o maior dano percebido para um usuário novo (ver §3, §8).
2. **Zero orientação/onboarding** + **zero superfície de marketing** — o primeiro
   contato com o produto é um beco (ver §4).
3. **Redundâncias concretas que viram bugs**: link quebrado de recebíveis,
   duplicação de campos Resumo↔Configurações, 3 rotas fantasma (ver §3).
4. **Sistema de design violado em larga escala no input layer**: 80 usos de
   `rounded-md` (proibido), `rounded-4xl` dentro da própria primitiva `Badge`,
   sem primitiva de `Input`/`Tabs`/`Dialog` (ver §7).
5. **Ausência total de motion e de feedback de estado** — a `design-motion-spec.md`
   está escrita mas **nada foi implementado** (sem `motion` no `package.json`). O
   app está estático além de hover/pulse (ver §6).
6. **Telas operacionais parecem protótipo**: tabs sem estado ativo, bell de
   notificação morto, `PaymentsTable` do dashboard sempre vazio (ver §2, §8).

## Oportunidade central de reposicionamento

Transformar TripKit de **"painel administrativo onde eu cadastro coisas"** em
**"copiloto operacional que me diz o que fazer agora"**. A alavanca não é adicionar
telas — é **reordenar a informação existente em torno da próxima ação** e **unificar a
linguagem**. Hoje o agente precisa adivinhar o fluxo; o produto deveria conduzi-lo:
*"Sua viagem X está captando mas o formulário está vazio — configurar agora"*.

## Maturidade atual

| Dimensão | Nota (1–5) | Justificativa |
|---|:---:|---|
| Maturidade visual / UI | **3.5** | Primitivas boas, mas violadas (radius, inputs), sem motion, sem estado ativo em tabs |
| Maturidade de UX / IA | **2.5** | Sem onboarding, terminologia fragmentada, dashboard não orienta ação |
| Consistência de design system | **3** | Composição boas, mas 80 violações de radius + tokens mortos |
| Microcopy | **2.5** | Caos terminológico + PT sem acentos na auth |
| Encantamento | **2** | Funcional, sem momentos memoráveis, sem feedback de ação |
| **Média geral** | **2.7** | |

## Esforço estimado para elevar a experiência

**3/5.** A base arquitetural e o design system reduziram drasticamente o esforço. A
maior parte do lift vem de **substituir/reordenar, não reconstruir**: unificar
termos (texto), adicionar estado ativo em tabs (CSS), onboarding guiado (1 painel),
corrigir o link quebrado (1 linha), instalar `motion` e aplicar stagger (componente
reutilizável). Nenhuma refatoração gigante é necessária para sair de 2.7 → 4.0.

---

# 2. Mapa da experiência atual

| # | Área | Rota(s) | Objetivo aparente | Usuário-alvo | Ação principal | Problemas encontrados | Arquivos |
|---|---|---|---|---|---|---|---|
| 1 | **Raiz** | `/` | (n/a) | Prospect/usuário | Redireciona | É um `redirect("/dashboard")` puro. Sem marketing, sem pitch. | `src/app/page.tsx` |
| 2 | **Login / Signup** | `(auth)/login` | Entrar ou criar conta+agência | Dono de agência | Toggle login↔signup, submeter | PT sem acentos ("invalidos","Nao","Faca","Usuario"); sem confirmação de email; sem onboarding pós-signup | `src/app/(auth)/login/page.tsx`, `actions.ts`, `src/lib/auth-errors.ts` |
| 3 | **Dashboard** | `(app)/dashboard` | Visão geral da operação | Agente | Criar viagem, ver KPIs | **Link "Recebimentos" → rota stub**; `PaymentsTable` sempre vazio; sem loading.tsx; não sugere próxima ação; métricas sem hierarquia temporal | `dashboard/page.tsx`, `_components/*`, `components/dashboard/*` |
| 4 | **Lista de viagens** | `(app)/trips` | Ver/abrir viagens | Agente | Abrir viagem, criar nova | Sem loading.tsx; descrição do header duplica a do empty state | `trips/page.tsx`, `views/trips/list/TripsList.tsx` |
| 5 | **Criar viagem** | `(app)/trips/new` | Criar viagem mínima | Agente | Preencher 6 campos | Sem loading.tsx; form muito enxuto (sem tipo/categoria); "essencial" subutilizado | `trips/new/page.tsx`, `CreateTripForm.tsx` |
| 6 | **Detalhe — Resumo** | `trips/[id]` (tab 1) | Métricas da viagem | Agente | Ver status, copiar link, publicar | **5 cards hand-rolled** bypassando `Panel`; **rail "Detalhes" duplica campos editáveis**; inputs em `rounded-md` | `OverviewTab.tsx`, `page.tsx` |
| 7 | **Detalhe — Formulário público** | `trips/[id]/form` (tab 2) | Montar form de captação | Agente | Add/reordenar campos, auto-save | Melhor tela do produto; drag em `rounded-md`; sem indicação de "pronto para publicar" | `FormBuilderTab.tsx`, `components/trips/form-builder-*` |
| 8 | **Detalhe — Submissões** | `trips/[id]/submissions` (tab 3) | Gerenciar interessados | Agente | Filtrar, mover estágio, WhatsApp, add manual | **Tab="Submissões", heading="Leads", empty="interesse"** (3 termos); sem loading.tsx de tab | `SubmissionsTab.tsx`, `submission-row.tsx`, `lead-drawer-*` |
| 9 | **Detalhe — Configurações** | `trips/[id]/settings` (tab 4) | Editar dados da viagem | Agente | Salvar alterações | Nome "Configurações" subplaying (é o editor principal); zona de perigo logo após o form; typo `rounded-md` | `SettingsTab.tsx`, `trip-settings-form.tsx` |
| 10 | **Tabs do detalhe** | `trips/[id]/layout.tsx` | Navegar entre áreas | Agente | Trocar aba | **Sem estado ativo**, sem `role=tab`, `rounded-t-md` proibido | `trips/[id]/layout.tsx` |
| 11 | **Diretório de clientes** | `(app)/travelers` | Lista de clientes/leads | Agente | Buscar, abrir 360 | Título "Clientes" mas dashboard diz "Viajantes"; sem filtro por status; em-dash para atividade nula | `travelers/page.tsx`, `views/travelers/list/TravelersList.tsx` |
| 12 | **Cliente 360** | `(app)/travelers/[id]` | Perfil completo do cliente | Agente | Ver histórico, WhatsApp | `CustomerActionCluster` **definido mas não renderizado**; `TravelerDetail.tsx` **vestigial não usado**; 4 seções sem "Leads" dedicado | `customer-detail-view.tsx`, `customer-*.tsx` |
| 13 | **Recebíveis** | `(app)/receivables` | Acompanhar pagamentos | Agente | Registrar pagamento, filtrar | **Só mês atual** sem seletor na página; sem busca livre; `no-results` dead code; 3 strings diferentes p/ "sem filtro"; em-dash em joins relacionais | `receivables/page.tsx`, `_components/*` |
| 14 | **Personalização pública** | `(app)/settings/agency` | Branding da agência | Owner/admin | Logo, cor, mensagens | Bem feito; preview ao vivo; mock com PII de exemplo ("Maria Silva") | `settings/agency/page.tsx`, `components/settings/*` |
| 15 | **Formulário público** | `(public)/f/[agency]/[trip]` | Viajante manifesta interesse | **Viajante final** | Preencher e enviar | Superfície mais polida; branding aplicado; sem preview do que acontece depois | `public-interest-form.tsx`, `[tripSlug]/page.tsx` |
| 16 | **Rotas fantasma** | `/grupos`, `/recebimentos`, `/configuracoes` | (n/a) | — | — | 3 stubs "Em breve." não linkados no nav; `Configuracoes` sem cedilha; `/recebimentos` linkado **errado** pelo dashboard | `grupos/page.tsx`, `recebimentos/page.tsx`, `configuracoes/page.tsx` |
| 17 | **Navegação mobile** | bottom-nav | Trocar de área | Agente | Tap | 5 itens ("Conta"); desktop sidebar tem 4 + "Configurações" no avatar — **mesmo destino, label diferente** | `bottom-navigation.tsx`, `sidebar.tsx` |
| 18 | **Erro global** | `(app)/error.tsx`, `(public)/error.tsx` | Recuperar de erro | Usuário | Tentar novamente | Headings divergem ("Algo deu errado" vs "Não conseguimos carregar essa página") | `(app)/error.tsx`, `(public)/error.tsx` |

---

# 3. Redundâncias encontradas

| Redundância | Onde aparece | Impacto | Recomendação | Esforço | Prioridade |
|---|---|---|---|---|---|
| **Rail "Detalhes" do Resumo duplica campos editáveis** (Destino/Ida/Volta/Vagas/Valor) | `OverviewTab.tsx:90-100` (read-only) ↔ `trip-settings-form.tsx:56-75` (editáveis) | Usuário vê o mesmo dado em 2 lugares, não sabe onde editar; rail não tem affordance de edição | Substituir rail por **status/progresso**: status atual, ocupação (barra), link público copiável, criado/editado. Mover dados editáveis só p/ Configurações | Médio | **P0** |
| **Link "Ver todos" do painel Recebimentos aponta para rota stub** | `dashboard-active-content.tsx:50` → `/recebimentos` (stub "Em breve.") ao passo que a real é `/receivables` | **BUG real**: CTA primário do dashboard leva a beco sem saída | Trocar `href="/recebimentos"` por `href="/receivables"` | 0.1 | **P0** |
| **3 rotas "Em breve." órfãs** (`/grupos`, `/recebimentos`, `/configuracoes`) | `grupos/page.tsx`, `recebimentos/page.tsx`, `configuracoes/page.tsx` | Becos acessíveis por URL/bookmark; `Configuracoes` sem cedilha (inconsistente c/ sidebar) | Converter em `redirect()` para as rotas reais (`/trips`, `/receivables`, `/settings/agency`) | 0.2 | **P0** |
| **`PaymentsTable` do dashboard sempre vazio** | `components/dashboard/payments-table.tsx:26` (renderiza só `EmptyState`) | Painel ocupa espaço e nunca entrega valor; reforça "ghost town" | Ou remover do dashboard, ou conectar aos dados de recebíveis reais (já existem) | Médio | **P1** |
| **Caos terminológico "Cliente/Viajante/Lead/Submissão/Interessado"** | sidebar=`Clientes`; dashboard=`Viajantes fechados`; insight banner=`Lead novo`; tab=`Submissões`; heading=`Leads`; metric=`Novos interessados` | Usuário novo não sabe se são a mesma coisa; enfraquece confiança e busca | Padronizar em **"Interessados"** (pré-fechamento) e **"Viajantes"** (pós-fechamento). "Clientes" como guarda-chuva no diretório. Ver §8 | Médio | **P0** |
| **"Recebimentos" vs "Recebíveis"** (conceito + 2 rotas) | dashboard panel + stub=`Recebimentos`; sidebar + página real=`Recebíveis` | Mesma métrica com 2 nomes; 2 rotas | Unificar em **"Recebíveis"** (nome real já no nav). Remover stub | Pequeno | **P1** |
| **"Conta" (mobile) vs "Configurações" (desktop)** | `bottom-navigation.tsx:15`="Conta"; `sidebar.tsx:120`="Configurações" | Mesmo destino, 2 labels; usuário hesita | Padronizar em **"Conta"** ou **"Agência"** | 0.1 | **P2** |
| **`ReceivablesEmpty kind="no-results"` é dead code** + 3 strings diferentes p/ "sem filtro" | `receivables-empty.tsx:27` (nunca renderizado) ↔ `receivables-list.tsx:109` (usado) | Confusão de manutenção; 3 copy p/ mesmo estado | Deletar branch morta; centralizar string | Pequeno | **P3** |
| **`CustomerActionCluster` definido, nunca renderizado** | `components/customers/customer-action-cluster.tsx` | Código morto; design documentado (cluster de contato) não implementado | Ou renderizar no 360 (E-mail/Ligar), ou remover | Pequeno | **P2** |
| **`TravelerDetail.tsx` vestigial não usado** | `views/travelers/detail/TravelerDetail.tsx` | Confunde mantenedores; 2 componentes p/ mesma tela | Remover (página usa `CustomerDetailView`) | 0.1 | **P3** |
| **Status duplicados entre níveis** ("Em negociação", "Fechado/a") | trip status (`Em negociação`, `Encerrada`) vs lead stage (`Em negociação`, `Fechado`) | Mesmo termo, conceito diferente; usuário confunde "fechado" da viagem vs "fechado" do lead | Renomear lead `won` p/ `Ganho`; distinguir trip "Em captação" vs lead "Em negociação" | Médio | **P2** |
| **Bell de notificação morto** | `(app)/layout.tsx:47` aria `Notificações`, sem handler/badge/painel | Controle morto; viola regra AGENTS.md ("disabled affordance ou remove") | Remover OU desabilitar c/ tooltip "Em breve" | 0.1 | **P1** |
| **Duplicate `:root` em `globals.css`** | `:root` (L69-129) + `:root` em `@layer base` (L192-232) incompleto | Tokens drift; manutenção frágil | Consolidar em um único `:root` | Pequeno | **P2** |
| **Headings de erro divergem** | `(app)/error.tsx:29`="Algo deu errado" vs `(public)/error.tsx:29`="Não conseguimos carregar essa página" | Inconsistência de tom em momento de fragilidade | Unificar copy de erro | 0.2 | **P3** |
| **Descrição do header repete descrição do empty state** (trips) | `trips/page.tsx:36` == `:42` ("Crie sua primeira viagem...") | Redundância textual na mesma tela | Diferenciar: header fala de propósito, empty fala de ação | Pequeno | **P3** |

---

# 4. Problemas de intuitividade

| Problema | Evidência no código | Por que confunde | Sugestão concreta | Arquivos afetados |
|---|---|---|---|---|
| **Não existe onboarding** | grep `onboarding\|welcome\|boas-vindas\|primeira` → só empty states. Após signup, cai em `/dashboard` sem reconhecimento | Agente novo não sabe que fluxo seguir (criar viagem → publicar → compartilhar → branding) | Painel "Próximos passos" no dashboard pós-signup: checklist (1) Crie sua viagem (2) Publique o formulário (3) Compartilhe o link (4) Personalize sua marca | `dashboard/page.tsx`, novo `OnboardingChecklist` |
| **Sem página de marketing** | `/` = `redirect("/dashboard")`. Primeira coisa que prospect vê é card de login c/ ícone maleta | Não comunica o que é TripKit, para quem é, nem valor; parece ferramenta interna | Landing mínima: hero "A operação da sua agência de viagens em um só lugar" + 3 passos + CTA "Criar conta grátis" | `src/app/page.tsx` (novo) |
| **Tabs do detalhe não têm estado ativo** | `trips/[tripId]/layout.tsx:18-36` — todas as tabs têm a mesma classe, sem `aria-selected`, sem `usePathname` | Usuário não sabe em qual aba está | Detectar `usePathname()` ativo, aplicar `text-foreground border-b-2 border-primary`, `aria-selected` | `trips/[tripId]/layout.tsx` |
| **Ordem das tabs não reflete o fluxo** | Ordem: Resumo → Formulário → Submissões → Configurações | Fluxo real é Configurar → Montar form → Publicar → Captar → Gerir | Reordenação: **Resumo (landing) → Detalhes → Formulário → Interessados** (Configurações→"Detalhes", move p/ 2º) | `trips/[tripId]/layout.tsx` |
| **"Configurações" é o editor principal** | `trip-settings-form.tsx` edita Nome/Destino/Datas/Vagas/Valor | Nome sugere preferências, não dados essenciais | Renomear aba p/ **"Detalhes"** | `trips/[tripId]/layout.tsx` |
| **Rail do Resumo não é editável mas parece ser** | `OverviewTab.tsx:90-100` mostra Destino/Vagas/Valor sem affordance | Usuário tenta editar, não consegue, fica frustrado | Rail vira status/progresso; edição só em Detalhes | `OverviewTab.tsx` |
| **Recebíveis só mostra mês atual** | `receivables/page.tsx:31-37` — `monthStart/monthEnd`, sem seletor na página | Agente não vê vencimentos futuros/passados; seletor de data só existe no dashboard | Date picker / seletor de período na própria página de recebíveis | `receivables/page.tsx` |
| **Filtros assimétricos** | Travelers: busca livre, sem filtro status. Receivables: filtro status, sem busca livre | Mesma metáfora de diretório, capacidades diferentes → inconsistência | Padronizar: todo diretório tem busca + chips de filtro | `TravelersList.tsx`, `receivables-list.tsx` |
| **Verbo inconsistente "Registrar"→"Confirmar"** | trigger `mark-as-paid-trigger.tsx:51`="Registrar"; dialog `:92`="Confirmar" | Verb shift entre abrir e confirmar a mesma ação | Unificar em **"Confirmar pagamento"** ou **"Registrar pagamento"** nos dois | `mark-as-paid-trigger.tsx`, `mark-as-paid-dialog.tsx` |
| **Bell morto sem feedback** | `(app)/layout.tsx:47` — `aria-label="Notificações"`, onClick ausente | Controle parece quebrado | Remover ou `disabled` c/ tooltip | `(app)/layout.tsx` |
| **Headings de erro genéricos** | `(app)/error.tsx:29`="Algo deu errado" | Não ajuda a entender se é temporário ou fatal | Contextualizar: "Não conseguimos carregar [área]. Tente novamente." | `(app)/error.tsx` |
| **`"Carregando..."` genérico** (3 pontos vs elipse) | `login/page.tsx:90`, `TravelersList.tsx:86` usam `...`; resto usa `…` | Inconsistência tipográfica + verbo vago | Padronizar `…` e contexto: "Entrando…", "Carregando mais…" | múltiplos |
| **Status "—" sem contexto** | receivable-row, customer-summary, KPIs usam em-dash para nulo/zero | Leitor de tela lê "travessão"; esconde anomalia (join quebrado) | Para joins relacionais: nunca nulo (falhar no adapter). Para zero: exibir "0" ou "—" com `aria-label` | `receivable-row.tsx`, adapters |
| **"Criar viagem" pede tudo de uma vez** | `CreateTripForm.tsx` — Nome/Destino/Datas/Vagas/Valor | Agente pode querer rascunho rápido; "essencial" parece obrigatório | Defaults suaves: status `draft` (já é); helper "Você pode deixar datas/vagas para depois" | `CreateTripForm.tsx` |
| **Não há preview do resultado final** | Form builder mostra o canvas, mas não como o viajante verá | Agente publica sem saber a aparência real mobile | Botão "Pré-visualizar como viajante" no form builder (reusa `DeviceFrameMock`) | `FormBuilderTab.tsx` |

---

# 5. Oportunidades de modernismo digital

## Layout e composição
- **Dashboard:** substituir empilhamento de 4 painéis de peso igual por hierarquia: 1
  painel de "Próximos passos" no topo → linha de KPIs → grid estável `lg:grid-cols-3`.
  Conta vazia = 1 painel de onboarding, não 4 empty states (`design-motion-spec.md`
  já diagnostica o "ghost town").
- **Resumo da viagem:** hoje são 5 cards hand-rolled (`rounded-md border border-border`).
  Migrar para `Panel` real; o rail direito vira "status/progresso", não dados editáveis.
- **Grade de KPIs:** `grid-cols-2 md:grid-cols-4` já existe; padronizar todo o
  dashboard nesse ritmo (hoje alterna 4/3/5 colunas → ritmo errático).

## Hierarquia visual
- **KPIs sem peso:** labels e valores têm tipografia próxima. Aplicar
  `text-3xl font-semibold tabular-nums tracking-tight` nos valores e
  `text-xs uppercase tracking-wider text-muted-foreground` nas labels
  (`design-audit-correction-plan.md` P1.3).
- **3 níveis de surface:** `background` (off-white) → `muted`/`surface-secondary`
  (painéis secundários recuam) → `card` (KPIs avançam). Hoje tudo é `bg-card`
  (hierarquia plana). Aplicar `bg-surface-secondary` em painéis secundários.

## Navegação
- **Tabs ativas com indicador deslizante:** hoje nenhuma tab mostra onde se está. Usar
  `border-b-2 border-primary` (ou `layoutId` com `motion` para deslizar — ver §6).
- **Consolidar nav mobile/desktop:** 5 itens iguais, mesmos labels. Hoje mobile tem
  "Conta" e desktop tem "Configurações" no avatar dropdown.
- **Remover/ocultar rotas fantasma** do alcance direto (redirect).

## Cards e containers
- **Matar hand-rolled cards:** `OverviewTab.tsx` tem 5 cards `rounded-lg border
  border-border bg-card p-5` + `<h2 text-sm font-semibold>` — bypass duplo de `Panel`.
  Migrar para `<Panel>`. Reduz ~40 linhas de className duplicada.
- **Shape scale enforced:** `rounded-md` (80 ocorrências) e `rounded-4xl` (no `Badge`)
  são proibidos por `design.md`. Inputs → `rounded-lg`; cards → `rounded-xl`.

## Formulários
- **Primitiva de `Input` ausente** é a maior dívida de UI: inputs são hand-rolled em
  ~10 arquivos (`form-field-input.tsx`, `CreateTripForm.tsx`, `trip-settings-form.tsx`,
  `SubmissionsTab.tsx`, etc.), todos em `rounded-md` (errado). Criar `<Input>`
  centralizado com `rounded-lg`, focus ring consistente, e migrar.
- **Agrupar campos por seção** no Criar Viagem e Detalhes (básico / datas e capacidade
  / publicação), em vez de lista linear.

## Estados vazios
- **Variação de composição:** todo empty state usa o mesmo pattern (dashed border +
  ícone em círculo dashed). Quando 3+ aparecem (dashboard), parece repetitivo. Criar
  variação compacta dentro de `Panel` (sem dashed externo) e variação full-page.
- **Empty states que educam:** "Nenhuma viagem ainda" é bom, mas pode incluir exemplo
  real ("Ex.: Jalapão Aventura — 20 vagas") como sugestão.

## Feedbacks e microinterações
- **Nenhum motion implementado** (`motion` não está no `package.json`). A
  `design-motion-spec.md` está pronta. Implementar na ordem: (1) foundation (tokens +
  `StaggerReveal` + reduced-motion), (2) dashboard reveal, (3) tab indicator, (4)
  copy-link crossfade, (5) number counter de KPIs.
- **Feedback de ação:** publicar viagem, salvar, registrar pagamento — só toast. Parar
  com mudança de estado do badge (pulse único 280ms), crossfade Copy→Check.

## Responsividade
- **Touch targets:** regra de 44×44px já documentada; auditar inputs/filtros que podem
  estar abaixo (chips de filtro em `SubmissionsTab`).
- **Recebíveis mobile:** bom (drawer de filtros, linha mobile), mas sem busca livre
  (assimetria vs travelers).

## Visual premium
- **Contraste AA:** `--text-muted` (`#737373` sobre `#FCFAF4` = 3.9:1) **falha AA**.
  Como esse token está morto (0 usos), o impacto é baixo, mas `--muted-foreground`
  (`#5F5F5F` = 5.8:1) é apertado em texto pequeno — escurecer para `#525252`.
- **Row hover muito sutil:** `--row-hover: #FFFBEA` sobre `bg-card #FFF` é quase
  invisível. Saturar para `#FFF8E1`.
- **Tokens mortos** (`--text-muted`, `--text-disabled`, `--space-section`,
  `--space-block`) dão falsa impressão de sistema completo. Ou mapear em `@theme
  inline` ou remover.

---

# 6. Oportunidades de encantamento

> Para um **B2B operacional**, "encantamento" = **confiança + velocidade percebida +
> sensação de que o produto trabalha a meu favor**. Não é emoção de viagem.

| # | Oportunidade | Momento da jornada | Impacto emocional | Impacto funcional | Complexidade | Recomendação |
|---|---|---|---|---|---|---|
| 1 | **Checklist de onboarding pós-signup** | Primeiro login | "O produto me guiou" | Reduz time-to-value | Média | Painel "Próximos passos" c/ 4 passos checkáveis |
| 2 | **"Próxima melhor ação" no dashboard** | Abertura diária | "Ele sabe o que eu preciso" | Foca esforço | Média | Card contextual: "Viagem X captando, form vazio → configurar" |
| 3 | **Copy-link crossfade (Copy→Check)** | Compartilhar formulário | "Funcionou, confio" | Confirmação tácita | Baixa | `motion` crossfade 140ms |
| 4 | **Pulse único ao publicar** (badge Rascunho→Captando) | Publicar viagem | "Consegui" | Marca transição | Baixa | `scale 1→1.08→1` 280ms, uma vez |
| 5 | **Stagger reveal do dashboard** | Abertura diária | "Rápido e organizado" | Hierarquia temporal | Baixa | `StaggerReveal` 50ms/child |
| 6 | **Number counter nos KPIs** | Ver métricas | "Dados vivos" | Atenção ao número | Baixa | `AnimatedNumber` (apenas top KPIs) |
| 7 | **Indicador de tab deslizante** | Navegar detalhe da viagem | "Sei onde estou" | Orientação espacial | Baixa | `layoutId` spring 400/30 |
| 8 | **Preview "como o viajante vê"** | Form builder | "Vou publicar com confiança" | Reduz erro de publicação | Média | Reusar `DeviceFrameMock`, botão no form builder |
| 9 | **Barra de ocupação visual** | Resumo da viagem | "Vejo o progresso" | Decisão de captação | Baixa | Progress bar `filledSpots/totalSpots` |
| 10 | **Nudge de follow-up** | Lista de interessados | "Não esqueci de ninguém" | Aumenta conversão | Média | Destacar leads `new` há >24h sem contato |
| 11 | **Tela de sucesso rica no formulário público** | Viajante envia interesse | "Fui recebido" | Reduz ansiedade do viajante | Baixa | Já existe; enriquecer c/ "próximos passos do viajante" |
| 12 | **Resumo inteligente do cliente 360** | Abrir cliente | "Entendo esse cliente em 3s" | Decisão de abordagem | Média | Hero: "Cliente desde X · N viagens · R$ Y · último contato há Z dias" (dados já existem) |

**Evitar** (explicitamente): gamificação/badges vazio, confete, animações
decorativas, IA generativa de roteiro (não é o produto), mapas/imagens locais sem
fonte de dados.

---

# 7. Avaliação de design system

## Componentes que deveriam ser consolidados
- **Input layer:** ~10 arquivos hand-roll inputs (`form-field-input.tsx`,
  `CreateTripForm.tsx`, `trip-settings-form.tsx`, `currency-input.tsx`,
  `manual-lead-fixed-fields.tsx`, `SubmissionsTab.tsx`, etc.). Criar **uma**
  primitiva `<Input>` (`rounded-lg`, focus ring consistente) e migrar. Maior
  consolidação possível hoje.
- **Cards hand-rolled → `Panel`:** 5 cards em `OverviewTab.tsx`, mais wrappers de
  lista em `TripsList`, `TravelersList`, `receivables-list`, `trip-settings-form`,
  `public-interest-form`. Todos `border border-border bg-card p-5` → `<Panel>`.
- **Page headers hand-rolled → `PageHeader`:** `configuracoes/page.tsx`,
  `trips/new/page.tsx`, `recebimentos/page.tsx`, `grupos/page.tsx`,
  `travelers/[id]/error.tsx` usam `<h1 text-2xl font-semibold tracking-tight>`
  idêntico ao `PageHeader` mas bypassando-o.
- **Logout logic duplicada:** `(app)/layout.tsx:74` e `sidebar.tsx:126` ambos têm
  `<button type="submit">` de logout. Extrair para um `LogoutButton`.

## Padrões que deveriam virar regra
- **Todo `<h1>` de página vem de `PageHeader`** (hoje há 5 exceções).
- **Toda superfície card vem de `Panel` ou `Card`** (hoje hand-rolled).
- **Todo input vem de `<Input>`** (hoje não existe a primitiva).
- **Tabs vem de primitiva `<Tabs>`** com `role=tablist`, `aria-selected`, estado ativo.
- **Todo erro de boundary usa o mesmo heading copy.**

## Onde há inconsistência
- **Shape scale violada:** 80× `rounded-md` + 1× `rounded-4xl` (no `Badge`).
  `design.md` proíbe ambos.
- **Tabs:** hand-rolled, sem estado ativo, sem a11y. Enquanto sidebar e bottom-nav
  detectam ativo corretamente.
- **Tokens mortos vs vivos:** `--text-muted`/`--text-disabled` definidos, 0 usos;
  produto usa `--muted-foreground` (196 usos). `design.md` cita os mortos.
- **`--radius-sm` token vs doc:** token = `0.5rem` (8px), `design.md:55` diz 2px.
- **Spacing:** `--space-section`/`--space-block` definidos, 0 usos; 148× `space-y-*`.
- **Reticências:** `…` vs `...` misturados.

## Tokens ou primitives que faltam
- **`<Input>` primitive** (crítico).
- **`<Tabs>` / `<TabsList>` / `<TabsTrigger>` primitive.**
- **`<Dialog>` primitive** (hoje só `Sheet`; o "mark-as-paid" usa `Sheet` como dialog).
- **`--destructive-foreground` token** — consumido em `button.tsx:21`
  (`destructive-solid`) mas **não definido** em `globals.css`. Bug latente.
- Mapear `--surface-secondary`, `--space-section`, `--space-block` em `@theme inline`
  (ou removê-los).

## O que deveria ser extraído para componentes reutilizáveis
- `StaggerReveal`, `AnimatedNumber` (quando `motion` entrar).
- `NextStepCard` / `OnboardingChecklist` (dashboard guidance).
- `OccupancyBar` (progresso de vagas — reusado em Resumo, dashboard, 360).
- `CopyLinkButton` (crossfade Copy→Check; hoje `trip-header.tsx` hand-rolls).

## O que deveria ser removido
- Rotas fantasma `grupos`, `recebimentos`, `configuracoes` (virar redirect).
- `TravelerDetail.tsx` (vestigial).
- `CustomerActionCluster` (não renderizado) — ou renderizar ou remover.
- `ReceivablesEmpty kind="no-results"` (dead code).
- `PaymentsTable` (sempre vazio) — ou conectar dados.
- Duplicate `:root` em `globals.css`.
- Bell de notificação (ou desabilitar).

---

# 8. Microcopy

| Local | Texto atual | Problema | Texto sugerido | Motivo |
|---|---|---|---|---|
| Sidebar / travelers / dashboard (entidade) | `Clientes` / `Viajantes fechados` / `Lead novo` / `Submissões` / `interessados` | 5 termos p/ mesma entidade | Padronizar **"Interessados"** (pré-fechamento) e **"Viajantes"** (pós-fechamento); **"Clientes"** como guarda-chuva do diretório | Um termo por conceito por estado |
| Tab detalhe da viagem | `Submissões` | Termo técnico (form) vs job (agente quer saber quem se interessou) | **"Interessados"** | Alinha ao JTBD |
| Heading dentro da tab | `Leads` (SubmissionsTab.tsx:88) | Inglês técnico, diverge da tab | **"Interessados"** | Consistência |
| Tab detalhe | `Configurações` | Sugere preferências, não dados essenciais | **"Detalhes"** | Reflete o editor principal |
| Dashboard panel + stub | `Recebimentos` | Diverge do nav (`Recebíveis`); stub é beco | **"Recebíveis"** | Um nome p/ o conceito |
| Mobile nav | `Conta` vs desktop `Configurações` | Mesmo destino, 2 labels | **"Conta"** em ambos | Consistência cross-device |
| Login erro | `"Email ou senha invalidos."` (actions.ts:49) | Sem acento | `"Email ou senha inválidos."` | PT-BR correto |
| Login erro | `"Dados invalidos. Verifique os campos..."` (:81) | Sem acento | `"Dados inválidos. Verifique os campos e tente novamente."` | PT-BR correto |
| Login erro | `"Nao foi possivel criar a agencia..."` (:112) | Sem acentos | `"Não foi possível criar a agência. Tente novamente."` | PT-BR correto |
| Login erro | `"Faca login..."` (:119) | Sem acento | `"Faça login..."` | PT-BR correto |
| Login label | `"Nome da agencia"` (login/page.tsx:76) | Sem cedilha | `"Nome da agência"` | PT-BR correto |
| Mobile topbar fallback | `"Usuario"` (layout.tsx:64) | Sem acento + genérico | Skeleton ou email real | Não inventar nome |
| Root metadata | `"Organizacao de grupos de viagem para agencias"` (layout.tsx:20) | Sem acentos | `"Organização de grupos de viagem para agências"` | PT-BR correto |
| Stub | `"Configuracoes"` (configuracoes/page.tsx:4) | Sem cedilha (sidebar tem) | Remover (redirect) ou `"Configurações"` | Consistência |
| Trigger pagamento | `"Registrar"` (mark-as-paid-trigger.tsx:51) | Verbo diverge do dialog (`Confirmar`) | `"Registrar pagamento"` em ambos | Um verbo por ação |
| Mark-as-paid placeholder | `"O valor registrado será integral. Pagamentos parciais serão habilitados em uma próxima versão."` (mark-as-paid-dialog.tsx:60) | Revela limitação cruamente | `"Registro de parcela cheia. Pagamentos parciais chegam em breve."` | Mais conciso |
| Bell aria | `"Notificações"` (layout.tsx:47) | Controle morto | Remover ou `disabled` + tooltip `"Notificações em breve"` | Não ter controle sem efeito |
| Erro app boundary | `"Algo deu errado"` (error.tsx:29) | Genérico; diverge do public | `"Não conseguimos carregar esta página"` | Alinha ao public boundary |
| Loading genérico | `"Carregando..."` (login, TravelersList) | 3 pontos + vago | Contextual: `"Entrando…"`, `"Carregando mais…"` + elipse `…` | Especificidade + consistência tipográfica |
| Empty trips (desc duplicada) | header `"Crie sua primeira viagem para começar a captar interessados."` == empty desc | Redundância na mesma tela | Header: `"Sua agenda de viagens."` Empty mantém a ação | Diferencia propósito vs ação |
| Insight banner | `"Lead novo — entre em contato"` (customer-insight-banner.tsx:26) | "Lead" diverge de "Cliente"/"Viajante" | `"Interessado novo — entre em contato"` | Unificação terminológica |
| Receivables empty | `"Quando um lead for marcado como ganho..."` (receivables-empty.tsx:19) | "lead" diverge | `"Quando um interessado virar viajante, o plano de pagamento aparece aqui."` | Unificação |

---

# 9. IA, automação e personalização

| Oportunidade | Tipo | Por que faz sentido | Risco | Como implementar de forma simples |
|---|---|---|---|---|
| **Checklist de onboarding adaptativo** | UX sem IA | Agente novo abandona sem guia; regras determinísticas resolvem | Baixo | Passos fixos baseados em estado real (tem viagem? publicou? compartilhou?) |
| **"Próxima melhor ação" contextual** | Automação simples | Dashboard não responde "o que faço agora?"; regras claras existem | Baixo | Heurística: if viagem captando && form vazio → "configurar form"; if leads new >24h → "entrar em contato" |
| **Pré-preenchimento de criação de viagem** | Automação simples | Reduz fricção; agente repete padrões | Baixo | Defaults: moeda BRL, status draft (já existe), sugerir vagas=20 |
| **Nudge de follow-up** | Automação simples | Leads esfriam; agente esquece | Baixo | Destacar `new` há >24h sem `contacted` |
| **Sugestão de campos de formulário por tipo de viagem** | Automação simples | Agente não sabe quais campos pedir; tipo determina campos úteis | Baixo | Template por tipo (Bate-e-volta vs Hospedagem): pede "restrição alimentar" só em hospedagem |
| **Detecção de cor de contraste no logo** | Automação simples | Agência escolhe verde ilegível (já há `ariaDisabled`) | Baixo | Já existe (`extractDominantColor`); reforçar aviso de contraste |
| **Resumo de cliente no 360** | Automação simples | Agente precisa entender cliente em 3s; dados já existem | Baixo | Hero composto: desde quando, N viagens, R$ total, último contato |
| **Classificação de lead quente/frio** | IA leve | Prioriza esforço de vendas; reduz carga cognitiva | Médio (confiança) | Score determinístico (recência + interação + estágio); não generativo |
| **Resumo de submissões em linguagem natural** | IA leve | Agente lê 50 submissões; resumo ajuda | Médio (alucinação) | Sumarização de campos custom agregados; só leitura |
| **Detecção de duplicidade de viajante** | IA leve | Mesma pessoa em viagens diferentes; agência não vê | Médio (falso positivo) | Match fuzzy de nome+telefone+email (determinístico já existe `traveler-match-warning`) |
| **Geração de mensagens de follow-up (WhatsApp)** | IA forte | Agente redige muito; follow-up é repetitivo | Alto (tom/dados) | Template + LLM c/ contexto do lead; sempre editável; só rascunho |
| **Previsão de receita/ocupação** | IA forte | Ajuda decisão de fechar captação | Alto (decisão financeira) | Modelo simples de funnel; mostrar como faixa, não número único |

**Crítico:** TripKit **não precisa de IA generativa de roteiro** — não é o produto. As
oportunidades de maior alavancagem são **automação determinística** (próxima ação,
nudge, templates) e **IA leve** (resumo, score). IA forte só em follow-up (com
salvaguardas) e previsão (como faixa). Evitar "IA por hype".

---

# 10. Backlog priorizado

| Prioridade | Item | Tipo | Impacto | Esforço | Arquivos prováveis | Resultado esperado |
|---|---|---|---|---|---|---|
| **P0** | Corrigir link "Ver todos" `/recebimentos`→`/receivables` | Frontend | Alto | 0.1 | `dashboard-active-content.tsx:50` | CTA do dashboard não é mais beco |
| **P0** | Converter 3 rotas fantasma em `redirect()` | Frontend | Alto | 0.2 | `grupos/`, `recebimentos/`, `configuracoes/page.tsx` | Sem becos acessíveis |
| **P0** | Padronizar terminologia → "Interessados"/"Viajantes" | Microcopy | Alto | Médio | `sidebar.tsx`, `layout.tsx` tabs, `SubmissionsTab.tsx`, `metric-cards.tsx`, `customer-insight-banner.tsx` | 1 termo por conceito |
| **P0** | Adicionar estado ativo às tabs do detalhe | UI | Alto | 0.5 | `trips/[tripId]/layout.tsx` | Usuário sabe onde está |
| **P0** | Corrigir PT sem acentos na camada de auth | Microcopy | Médio | 0.3 | `login/actions.ts`, `auth-errors.ts`, `login/page.tsx`, `layout.tsx` | Qualidade de copy uniforme |
| **P0** | Remover/desabilitar bell de notificação morto | Frontend | Médio | 0.1 | `(app)/layout.tsx:47` | Sem controle quebrado |
| **P1** | Substituir rail "Detalhes" do Resumo por status/progresso | UX | Alto | Médio | `OverviewTab.tsx:90-100` | Fim da duplicação editável |
| **P1** | Reordenar tabs + renomear Configurações→Detalhes | UX | Alto | 0.3 | `trips/[tripId]/layout.tsx` | Fluxo reflete trabalho real |
| **P1** | Painel de onboarding pós-signup | Produto | Alto | Médio | `dashboard/page.tsx`, novo `OnboardingChecklist` | Reduz time-to-value |
| **P1** | Conectar/remover `PaymentsTable` sempre vazia | Frontend | Médio | Médio | `components/dashboard/payments-table.tsx` | Dashboard sem "ghost" |
| **P1** | Adicionar `loading.tsx` em dashboard, trips, trips/new | Frontend | Médio | 0.5 | 3 novos `loading.tsx` | Sem flash branco |
| **P1** | Instalar `motion` + criar `StaggerReveal`/`AnimatedNumber` + reduced-motion | Frontend | Alto | Médio | `package.json`, novos primitives | Base de motion |
| **P1** | Criar primitiva `<Input>` e migrar input layer | Design System | Alto | Médio | novo `ui/input.tsx`, ~10 arquivos | Fim dos 80× `rounded-md` |
| **P2** | Corrigir `rounded-4xl` no `Badge` → `rounded-full` | Design System | Médio | 0.1 | `ui/badge.tsx:8` | Shape scale respeitada |
| **P2** | Definir `--destructive-foreground` token | Design System | Médio | 0.1 | `globals.css` | Botão destructive-solid correto |
| **P2** | Migrar 5 cards do `OverviewTab` para `Panel` | Frontend | Médio | Médio | `OverviewTab.tsx` | Composição consistente |
| **P2** | Criar `<Tabs>` primitiva com a11y + estado ativo | Design System | Médio | Médio | novo `ui/tabs.tsx`, `trips/[tripId]/layout.tsx` | Tabs reutilizáveis |
| **P2** | Copy-link crossfade + pulse de publicação | UI | Médio | Baixo | `trip-header.tsx`, novo `CopyLinkButton` | Feedback de ação |
| **P2** | Seletor de período em Recebíveis | UX | Médio | Médio | `receivables/page.tsx` | Ver vencimentos futuros/passados |
| **P2` | Padronizar filtros (busca + chips) em todos diretórios | UX | Médio | Médio | `TravelersList.tsx`, `receivables-list.tsx` | Metáfora consistente |
| **P2** | Landing page mínima | Produto | Médio | Médio | `src/app/page.tsx` (novo) | Prospect entende o produto |
| **P3** | Remover `TravelerDetail.tsx` vestigial e `CustomerActionCluster` morto | Frontend | Baixo | 0.2 | 2 arquivos | Menos dívida |
| **P3** | Consolidar duplicate `:root` em `globals.css` | Design System | Baixo | Baixo | `globals.css` | Tokens sem drift |
| **P3** | Remover tokens mortos (`--text-muted` etc.) ou mapeá-los | Design System | Baixo | Baixo | `globals.css`, `design.md` | Sistema honesto |
| **P3** | Unificar copy de erro de boundary | Microcopy | Baixo | 0.2 | `(app)/error.tsx`, `(public)/error.tsx` | Tom uniforme |
| **P3** | Hero de resumo no cliente 360 | UI | Médio | Médio | `customer-detail-view.tsx` | Entender cliente em 3s |
| **P3** | Padronizar reticências `…` e loading contextual | Microcopy | Baixo | Baixo | múltiplos | Consistência tipográfica |

---

# 11. Quick wins (≤ 1 dia)

1. **Corrigir o link quebrado de recebíveis** — `dashboard-active-content.tsx:50`:
   `href="/recebimentos"` → `href="/receivables"`. *Por que vale:* CTA primário do
   dashboard hoje é beco. *Antes:* "Em breve." *Depois:* página real de recebíveis.

2. **Adicionar estado ativo nas tabs** — `trips/[tripId]/layout.tsx`: detectar
   `usePathname()`, aplicar `text-foreground border-b-2 border-primary`,
   `aria-selected`. *Por que vale:* hoje nenhuma tab indica onde se está. *Antes:*
   tabs idênticas. *Depois:* aba atual clara.

3. **Corrigir PT sem acentos na auth** — `login/actions.ts`, `auth-errors.ts`,
   `login/page.tsx`, `app/layout.tsx`: "invalidos"→"inválidos", "Nao"→"Não",
   "Faca"→"Faça", "agencia"→"agência", "Organizacao"→"Organização",
   "Usuario"→"Usuário" (ou skeleton). *Por que vale:* elimina a impressão de
   "camada escrita por outra pessoa". *Antes:* PT cru. *Depois:* PT-BR uniforme.

4. **Remover/desabilitar bell de notificação** — `(app)/layout.tsx:47`. *Por que
   vale:* controle morto parece bug. *Antes:* sino sem efeito. *Depois:* sem sino
   (ou `disabled` + tooltip "Em breve").

5. **Converter 3 rotas fantasma em redirect** — `grupos`, `recebimentos`,
   `configuracoes/page.tsx` → `redirect()`. *Por que vale:* elimina becos. *Antes:*
   "Em breve." *Depois:* leva ao destino real.

6. **Corrigir `rounded-4xl` no Badge** — `ui/badge.tsx:8` → `rounded-full`. *Por que
   vale:* shape scale violada no próprio primitive. *Antes:* raio proibido. *Depois:*
   pill conforme `design.md`.

7. **Definir `--destructive-foreground`** — `globals.css`. *Por que vale:* token
   consumido em `button.tsx:21` mas indefinido (bug latente). *Antes:* cor herdada.
   *Depois:* foreground explícito do destructive-solid.

8. **Unificar verbo "Registrar"/"Confirmar"** — `mark-as-paid-trigger.tsx` +
   `mark-as-paid-dialog.tsx`: ambos "Registrar pagamento". *Por que vale:* verb shift
   na mesma ação. *Antes:* "Registrar"→"Confirmar". *Depois:* consistência.

9. **Padronizar "Recebimentos"→"Recebíveis"** no dashboard panel —
   `dashboard-active-content.tsx:49`. *Por que vale:* mesmo conceito, 2 nomes.
   *Antes:* "Recebimentos". *Depois:* "Recebíveis" (alinhado ao nav).

10. **Remover `TravelerDetail.tsx` vestigial + `CustomerActionCluster` morto.** *Por
    que vale:* código morto confunde mantenedores. *Antes:* 2 arquivos não usados.
    *Depois:* menos dívida.

---

# 12. Proposta de nova direção de experiência

## Princípio norteador

> **"TripKit é o copiloto operacional da agência — calmo por padrão, responsivo sob a
> mão, claro quando algo muda."**

A experiência deve responder sempre a uma pergunta: **"o que eu faço agora?"** — não
"olhe tudo que existe aqui". Hoje TripKit é um inventário; deve ser um **guia de
ação**.

## Como a experiência deveria se sentir

- **Como Linear** em velocidade e densidade (tabs instantâneas, teclado, estados
  cravados) — mas **warm**, não austero. A paleta off-white + amarelo já entrega isso.
- **Como Stripe Dashboard** em clareza financeira (KPIs com peso, tabular-nums,
  hierarquia de decisão).
- **Como Attio/Folk** no CRM de interessados (linha escaneável, drawer rápido,
  transição de estágio tátil).
- **Confiança operacional** acima de tudo: o agente lida com receita e clientes — o
  produto nunca pode parecer instável, incompleto ou "prototype".

## O que deve ser removido
- Rotas fantasma, bell morto, `PaymentsTable` sempre vazio, componentes vestigiais
  (`TravelerDetail`, `CustomerActionCluster`), tokens mortos, rail "Detalhes" do
  Resumo que duplica editáveis.
- Termos redundantes ("Submissões"/"Leads"/"Recebimentos"/"Conta" vs "Configurações").

## O que deve ser enfatizado
- **Orientação à próxima ação** em toda superfície de entrada (dashboard, Resumo).
- **Estado e progresso** (ocupação, funil de leads, recebimentos) sobre dados crus
  editáveis.
- **Feedback de ação** (motion motivado, crossfade, pulse).
- **A superfície pública** — é onde a agência **vende** seu serviço; precisa ser a
  mais polida e brand-aware (já é boa; pode melhorar com sucesso rico e preview).

## Como diferenciar de ferramenta genérica de planejamento
TripKit não é "planeje sua viagem" — é **"opere sua agência de viagens em grupo"**.
A diferenciação está em **captar interesse → converter → receber**, com o formulário
público como **frente de venda** e o back-office como **máquina operacional**. O
encantamento do viajante final (formulário público) **reflete diretamente na marca da
agência** — esse elo (branding aplicado) é o diferencial único que deve ser
enfatizado, não diluído.

## Como aproximar de "concierge digital" (calibrado p/ B2B)
O "concierge" aqui é **operacional, não emocional**: o produto **antecipa** o que o
agente precisa fazer (próxima ação, nudge de follow-up, aviso de vencimento, lead
esfriando) e **reduz cliques** até a ação (WhatsApp direto, copiar link, mover
estágio). IA leve/determinística — não generativa de roteiro.

---

# 13. Riscos

- **Redundância acumulada:** 3 rotas fantasma + 2 nomes por conceito + rail duplicado
  → dívida que cresce a cada ciclo. Hoje é 3 termos por entidade; sem ação vira 5.
- **Experiência parece CRUD:** tabs sem estado ativo, inputs genéricos, dashboard de
  inventário → o agente sente "mais uma planilha", não "meu sistema operacional".
- **Baixa percepção de valor:** sem onboarding e sem marketing, o prospect não
  entende o que é TripKit nos primeiros 10s → abandono.
- **Dificuldade de onboarding:** sem guia, agente novo precisa adivinhar fluxo
  (criar → publicar → compartilhar → branding) → ativação baixa.
- **Falta de diferenciação:** com terminologia genérica ("Submissões", "Leads") e sem
  pitch, TripKit parece "mais um CRM" → não justifica troca.
- **Interface funcional, mas sem desejo:** sem motion, sem feedback, sem momento de
  sucesso rico → produto "funciona mas não encanta" → churn silencioso.
- **Crescimento da dívida de design:** 80× `rounded-md` + tokens mortos + duplicate
  `:root` + primitive ausente (`Input`/`Tabs`) → cada nova tela amplia a
  inconsistência. Janela de correção barata **agora**; cara depois.
- **Risco de confiança financeira:** em-dash esconde join quebrado em recebíveis
  (M3 do audit prévio) → silencia anomalia de multi-tenancy em dados de receita.
- **Bell morto / link quebrado:** sinais de "produto inacabado" minam confiança em
  usuário que paga por algo "pronto".

---

# 14. Recomendações finais

## O que eu faria primeiro (semana 1)
1. **Quick wins do §11** (1 dia): link quebrado, tabs ativas, PT sem acentos, bell,
   rotas fantasma, `rounded-4xl`, token faltante. Zero risco, impacto percebido
   imediato na qualidade.
2. **Unificação terminológica** (P0): "Interessados"/"Viajantes", "Recebíveis",
   "Detalhes". É a maior alavanca de clareza pelo menor esforço.
3. **Base de motion** (P1): instalar `motion`, criar `StaggerReveal` + reduced-motion,
   aplicar stagger no dashboard + crossfade de copy-link + pulse de publicação.

## O que eu não faria agora
- **IA generativa** (roteiro, mensagens) — não é o produto; gera custo e risco sem
  alavancagem real neste estágio.
- **Dark mode** — tokens existem mas não há demanda sinalizada; adiar.
- **Refatoração gigante de domínios** — a arquitetura está boa; não mexer.
- **Novas telas/features** — o problema não é falta de tela, é clareza das existentes.
- **Bibliotecas novas** além de `motion` (já recomendada pelo motion spec).

## Onde há maior alavancagem
- **Terminologia + onboarding + próxima ação:** transforma "inventário" em "guia".
  Maior mudança percebida pelo menor esforço de código.
- **`<Input>` primitive + tabs ativas + Panel migration:** consolida o design system
  e elimina 80 violações de uma vez.
- **Motion foundation:** tira o produto do "estático" sem virar "teatral".

## Melhor relação impacto/esforço
1. Terminologia unificada (alto impacto, esforço baixo-médio).
2. Quick wins do §11 (médio impacto, esforço mínimo).
3. Painel de onboarding/próxima ação (alto impacto, esforço médio).
4. `<Input>` primitive + migration (médio impacto, esforço médio — mas resolve
   dívida estrutural).

## Sequência ideal em 2 semanas

**Semana 1 — Clareza e qualidade percebida**
- Dia 1: Quick wins do §11 (10 itens, cada <1h).
- Dia 2: Unificação terminológica ponta a ponta (sidebar, tabs, headings, metrics,
  insight banner, empties).
- Dia 3: Estado ativo nas tabs + reorder + "Configurações"→"Detalhes" + rail do
  Resumo vira status/progresso.
- Dia 4: PT sem acentos corrigido + loading.tsx faltantes + copy de erro unificada.
- Dia 5: Instalar `motion` + `StaggerReveal`/`AnimatedNumber`/reduced-motion +
  aplicar no dashboard + copy-link crossfade + pulse de publicação.

**Semana 2 — Orientação e consolidação**
- Dia 6–7: Painel de "Próxima melhor ação" no dashboard (heurística determinística)
  + checklist de onboarding pós-signup.
- Dia 8: Criar `<Input>` primitive + migrar input layer (fim dos `rounded-md`).
- Dia 9: Migrar 5 cards do `OverviewTab` para `Panel` + criar `<Tabs>` primitiva.
- Dia 10: Seletor de período em Recebíveis + padronizar filtros (busca+chips) nos
  diretórios + remover código morto (`TravelerDetail`, `CustomerActionCluster`,
  `PaymentsTable` vazio).

**Resultado projetado (alinhado ao `design-motion-spec.md` §7):** sair de ~2.7/5
média para ~3.8–4.0/5, com o produto lendo como **"sistema operacional confiável e
orientado a ação"** em vez de **"CRUD administrativo caprichoso"**.

---

## Notas metodológicas

- **Análise estática:** o projeto não foi rodado em runtime nesta passagem. Conclusões
  sobre espaçamento, contraste percebido e ritmo são inferidas do código (classes
  Tailwind, tokens) e marcadas quando aplicável. Contraste AA é calculável a partir
  dos hex dos tokens.
- **Evidência:** todos os `file:line` foram verificados contra o código em
  `origin/main @ af9a6e4`. Microcopy é verbatim, não inferida (exceto onde marcado
  como "inferido", o que não ocorreu neste relatório).
- **Não houve implementação:** nenhum arquivo de produto foi alterado. Apenas este
  documento foi criado em `docs/`.
- **Complementaridade:** este relatório foca em experiência/microcopy/IA/encantamento.
  Para motion detalhado ver `design-motion-spec.md`; para contraste/radius ver
  `design-audit-correction-plan.md`; para fallbacks/placeholders ver
  `audit-generic-fallbacks-placeholders.md`.
