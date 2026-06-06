# Dogfooding Report — TripKit (commit e750136)

**Data:** 2026-06-06
**Ambiente:** Local dev (http://localhost:3000) com Supabase real (`ifbbedmq...supabase.co`)
**Conta de teste:** `tripkit-dogfood-001@tuamaeaquelaursa.com` / Senha descartável
**Usuário criado:** "Tripkit Tester" @ "Dogfood Agency"
**Status do servidor:** Rodando em `npm run dev`, sem erros no boot

---

## Sumário Executivo

| Severidade | Qtd | Categoria |
|------------|-----|-----------|
| 🔴 Critical | 4 | Funcional / UX |
| 🟠 High     | 3 | UI / Conteúdo |
| 🟡 Medium   | 2 | UX / A11y |
| **Total**   | **9** | |

**Veredito:** O app está com placeholder screens na maioria das rotas. Apenas 2 páginas têm conteúdo real (Dashboard e Viagens). O fluxo crítico "Criar viagem" está **quebrado** — auto-submete ao escolher a data e não mostra erros de validação. O Dashboard exibe dados mockados e links que vão para 404.

---

## Issues por Severidade

### 🔴 CRITICAL #1 — Formulário "Criar Viagem" auto-submete ao escolher data no calendário

- **URL:** http://localhost:3000/trips/new
- **Categoria:** Funcional / UX
- **Componente:** `src/views/trips/new/CreateTripForm.tsx`

**Passos para reproduzir:**
1. Clicar em "Criar viagem" (em qualquer lugar)
2. Preencher "Nome do grupo" = "Teste"
3. Preencher "Destino" = "Palmas, TO"
4. Clicar no ícone de calendário do campo "Data de ida"
5. Clicar em qualquer dia no calendário

**Esperado:** Formulário continua aberto, valida que os demais campos estão vazios, mostra erro inline. Nenhuma navegação acontece.

**Atual:** O formulário submete IMEDIATAMENTE, redirecionando para `/trips` (que mostra "Nenhuma viagem ainda"). Nenhum erro visível, nenhum toast, nenhum feedback. O usuário acha que a viagem foi criada mas ela não foi.

**Causa raiz (provável):** O `input type="date"` dispara submit ao confirmar a data. A action server recebe o form com campos vazios e cai no catch genérico, mas o redirect de `redirect(\`/trips\${trip.id}\`)` dentro do try só roda se o `createTripGroupDraft` retornar; em caso de ZodError, ele retorna state com erro mas o React 19 form action não consegue renderizar a página anterior — só redireciona.

**Console:** Nenhum erro JS. Console limpo.

---

### 🔴 CRITICAL #2 — Formulário "Criar Viagem" perde silenciosamente erros de validação

- **URL:** http://localhost:3000/trips/new
- **Categoria:** Funcional
- **Componente:** `src/domains/trips/actions.ts` + `src/views/trips/new/CreateTripForm.tsx`

**Passos para reproduzir:**
1. Submeter o form com "departureDate" e "returnDate" ambos como `Invalid Date` (vazio)
2. OU submeter com `name` faltando

**Esperado:** A action server retorna `{ error: "Confira os campos obrigatórios.", values }` e a página `/trips/new` re-renderiza com o banner de erro.

**Atual:** A action retorna state com erro MAS o form já foi consumido. Não há re-render do formulário. O usuário cai em `/trips` sem feedback.

**Console do server (visível via `npm run dev`):**
```
createTripGroupAction validation failed: [...]
```

**Por que isso é crítico:** O usuário não tem como saber o que aconteceu. Para um app de captação de leads, isso destrói a confiança no produto.

---

### 🔴 CRITICAL #3 — Dashboard exibe dados mockados, não dados reais

- **URL:** http://localhost:3000/dashboard
- **Categoria:** Funcional / UX (alucinação de dados)
- **Componente:** `src/app/(app)/dashboard/page.tsx` + `src/lib/mock-data.ts`

**Passos para reproduzir:**
1. Criar conta nova (0 trips, 0 leads, R$ 0,00 de receita)
2. Ser redirecionado para `/dashboard`

**Esperado:** Dashboard mostra zeros, estado vazio, prompt "Criar primeira viagem".

**Atual:** Dashboard mostra:
- "Novos interessados: 48" (+12 vs período anterior)
- "Follow-ups pendentes: 15" (+3)
- "Clientes fechados: 21" (+4)
- "Recebimentos no mês: R$ 28.400" (+R$ 4.200)
- "Grupos ativos: 3" — com nomes "Ouro Preto", "Capitólio", "Jalapão"
- "Pipeline consolidado" — 264 leads em 5 estágios

**Por que isso é crítico:** Uma agência nova vê dados de uma agência que não existe. Eles podem pensar que esses são leads reais de outras agências. Isso quebra a relação de confiança e pode causar decisões erradas.

**Console:** Nenhum erro.

---

### 🔴 CRITICAL #4 — Links do Dashboard "Grupos ativos" levam a 404

- **URL:** http://localhost:3000/grupos/1 (clicando em "Ouro Preto" no dashboard)
- **Categoria:** Funcional
- **Componente:** `src/components/dashboard/groups-table.tsx`

**Passos para reproduzir:**
1. No dashboard, clicar em qualquer item de "Grupos ativos"
2. URL navega para `/grupos/1`, `/grupos/2`, etc.

**Esperado:** Abrir a página de detalhes do grupo OU (se os dados são mock) abrir a página `/trips/[id]` com o ID real.

**Atual:** Página 404 "This page could not be found." O link usa mock ID `1`, `2`, `3` que não correspondem a nenhuma trip real.

**Por que isso é crítico:** Combinado com o #3, parece que os dados do dashboard são clicáveis. Não são. Toda interação é falsa.

---

### 🟠 HIGH #5 — Avatar do usuário mostra inicial errada ("N" em vez de "TT")

- **URL:** http://localhost:3000/dashboard (sidebar inferior-esquerda)
- **Categoria:** UI / Identidade
- **Componente:** `src/app/(app)/layout.tsx`

**Passos para reproduzir:**
1. Criar conta com nome "Tripkit Tester" e agência "Dogfood Agency"
2. Olhar o avatar no canto inferior esquerdo da sidebar

**Esperado:** Avatar mostra "TT" (primeira letra de "Tripkit" + primeira letra de "Tester").

**Atual:** Avatar mostra "N" com fundo preto.

**Observação:** O snapshot de acessibilidade mostra o botão como `"TT Tripkit Tester Dogfood Agency"` (correto), mas o `<AvatarFallback>` renderiza "N". Há um mismatch entre o que a árvore de acessibilidade expõe e o que o usuário vê.

**Causa raiz (provável):** O `AvatarFallback` está renderizando algum valor do `<Avatar>` que não é `userInitials`. Possivelmente está usando um caractere de fallback padrão (`n` ou `N` por causa de algum default), ou a expressão `userInitials` é "TT" mas o componente está renderizando outra coisa. Investigar.

---

### 🟠 HIGH #6 — Rotas `/grupos`, `/clientes`, `/recebimentos`, `/configuracoes` mostram "Em breve." mas estão na navegação

- **URLs:** http://localhost:3000/grupos, /clientes, /recebimentos, /configuracoes
- **Categoria:** Conteúdo / UX
- **Componente:** `src/app/(app)/{grupos,clientes,recebimentos,configuracoes}/page.tsx`

**Passos para reproduzir:**
1. Logar na aplicação
2. Clicar em qualquer item da sidebar exceto "Dashboard" e "Viagens"

**Esperado:** Cada rota ou (a) tem conteúdo funcional, ou (b) não aparece na navegação.

**Atual:** Cada uma das 4 rotas mostra apenas um título e a string "Em breve." (Coming soon).

**Por que isso é High:** Quebra a expectativa de navegação. Usuário clica esperando ver seus clientes e vê "Em breve." Para um app em produção, isso é mortal.

---

### 🟠 HIGH #7 — Dashboard data estática: métrica "Maio 2026" não muda com mês corrente

- **URL:** http://localhost:3000/dashboard
- **Categoria:** UX
- **Componente:** `src/app/(app)/dashboard/page.tsx`

**Passos para reproduzir:**
1. Acessar o dashboard (qualquer dia)
2. Olhar o botão de seleção de mês

**Esperado:** Mostra o mês atual (Junho 2026 no contexto do test) com a possibilidade de navegar entre meses.

**Atual:** Mostra hardcoded "Maio 2026" e a navegação não funciona (sem ação no click).

**Console:** Nenhum erro (button sem onClick).

---

### 🟡 MEDIUM #8 — Input BRL "Valor por pessoa" usa máscara confusa (centavos-first)

- **URL:** http://localhost:3000/trips/new
- **Categoria:** UX
- **Componente:** `src/views/trips/new/CreateTripForm.tsx` (linha 15-18)

**Passos para reproduzir:**
1. Digitar "2300" no campo "Valor por pessoa"
2. Sair do campo (Tab/blur)

**Esperado:** Mostra "R$ 2.300,00" (interpretando a entrada como reais)

**Atual:** Mostra "R$ 23,00" (interpretando a entrada como centavos). Para o usuário digitar R$ 2.300,00, ele precisa digitar "230000" — não é óbvio.

**Por que isso é Medium:** Funcional, mas com curva de aprendizado alta. A maioria dos usuários vai digitar "2300" esperando ver "2.300,00" e vai salvar um valor 100x menor que o desejado.

**Observação:** O server action `parseBRLToCents` faz a mesma interpretação, então o que o usuário vê e o que o servidor recebe são consistentes — mas ambos estão errados do ponto de vista de UX.

---

### 🟡 MEDIUM #9 — Sidebar inferior truncada em viewport pequeno (sem bottom nav no desktop)

- **URL:** http://localhost:3000/dashboard (resize para 800x600)
- **Categoria:** A11y / UX Mobile
- **Componente:** `src/components/layouts/sidebar.tsx`

**Passos para reproduzir:**
1. Acessar o dashboard em viewport mobile
2. Olhar a navegação

**Esperado:** Bottom navigation visível no mobile, sidebar visível no desktop.

**Atual:** A sidebar ocupa o lado esquerdo em mobile também. O avatar fica sobreposto ao conteúdo. Não há bottom nav visível.

**Por que isso é Medium:** Funcional mas desconfortável. A `BottomNavigation` foi importada no `(app)/layout.tsx` mas não renderiza (precisa verificar se é hidden md:flex vs flex md:flex).

---

## Fluxos Não Testados (por bloqueio do app)

Estes fluxos existem no código mas não puderam ser testados porque o passo inicial "Criar viagem" está quebrado:

- ❌ `/trips/[tripId]` — Detalhes da viagem
- ❌ `/trips/[tripId]/settings` — Configurações da viagem
- ❌ `/trips/[tripId]/form` — Editor do formulário de captação
- ❌ `/trips/[tripId]/submissions` — Submissões (leads recebidos)
- ❌ `/f/[agencySlug]/[tripSlug]` — Form público para viajantes
- ❌ Logout / Login flow pós-criação
- ❌ Edição de perfil / agência

---

## Erros no Console

Em toda a sessão de dogfooding: **0 erros JavaScript**. Todos os problemas são de UX/funcional, não de runtime JS.

Único warning visto:
```
[Fast Refresh] rebuilding
[Fast Refresh] done in 1867ms
```
(Normal em dev mode do Next.js)

---

## Recomendações de Correção (ordem de prioridade)

1. **#1 e #2 (Critical, mesma raiz):** Corrigir o fluxo de submit do form. Garantir que o form re-renderize com `state.error` quando a action retornar erro. Investigar por que `useActionState` não está re-renderizando o form com o estado de erro.

2. **#3 (Critical):** Remover `mockGroups`, `mockMetrics`, `pipelineStages` do dashboard. Substituir por queries reais ao Supabase (ou mostrar empty state se não há dados).

3. **#4 (Critical):** Ou (a) tornar os links do dashboard funcionais, ou (b) remover os links e mostrar o panel apenas como visualização.

4. **#5 (High):** Corrigir o cálculo/render do `userInitials` no AvatarFallback.

5. **#6 (High):** Esconder do sidebar as rotas com "Em breve." até estarem prontas. OU implementar o conteúdo mínimo.

6. **#8 (Medium):** Ajustar `brlToCents` para multiplicar por 100 (tratar input como reais).

7. **#7 (Medium):** Wire up o seletor de mês para mudar o filtro de dados.

8. **#9 (Medium):** Verificar render da `BottomNavigation` em viewports mobile.
