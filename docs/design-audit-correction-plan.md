# Plano de Correção — Auditoria de Design TripKit

> **Data:** 2026-06-26  
> **Base:** Análise de 6 screenshots + codebase audit (globals.css, componentes, layouts)  
> **Skills aplicadas:** design-taste-frontend, frontend-design

---

## Scorecard Consolidado

| Critério | Nota | Status |
|---|---|---|
| Design Modernista & Minimalista | **6/10** | Regular |
| Consistência entre áreas | **5/10** | Abaixo do esperado |
| Arquitetura de Informação (JTBD) | **6/10** | Regular |
| Encanto & Motion | **3/10** | Crítico |
| Qualidade UI (contraste, grids, spacing) | **6/10** | Regular |
| **Média geral** | **5.2/10** | |

---

## TELAS ANALISADAS

| # | Tela | Screenshot | Arquivo principal |
|---|---|---|---|
| 1 | Dashboard / Visão geral | `17-09-17` | `app/(app)/dashboard/page.tsx` |
| 2 | Criar viagem (form simples) | `17-09-29` | `app/(app)/trips/new/page.tsx` |
| 3 | Detalhe da viagem — Resumo | `17-10-17` | `views/trips/manage/overview/OverviewTab.tsx` |
| 4 | Detalhe da viagem — Form Builder | `17-10-34` | `views/trips/manage/form-builder/FormBuilderTab.tsx` |
| 5 | Detalhe da viagem — Configurações | `17-10-48` | `views/trips/manage/settings/*` |
| 6 | Detalhe da viagem — Submissões/Leads | `17-11-05` | `views/trips/manage/submissions/*` |

---

## 1. DESIGN MODERNISTA & MINIMALISTA (6/10)

### Pontos positivos
- Paleta warm off-white (`#FCFAF4`) + amarelo de decisão é coerente e distinta
- Manrope é escolha sólida — grotesk moderna, legível, sem ser "genérica"
- Princípio de "depth via surface, não shadow" é moderno e correto
- Shape scale bem definida (lg → xl → 2xl → full)

### Problemas identificados

#### P1.1 — Dashboard "ghost town" (CRÍTICO)
**Tela:** Dashboard (screenshot 1)  
**Problema:** 4 painéis vazios empilhados (Perdas, Pipeline consolidado, Recebimentos, e métricas em zero). O usuário novo vê uma página dominada por empty states idênticos, transmitindo vazio, não minimalismo.

**Correção:**
- Dashboard de novo usuário (sem dados) deve mostrar um **onboarding_guidance panel** único: "Comece pela sua primeira viagem" com CTA direto, substituindo os 4 painéis vazios
- Dashboard com 1 viagem mas sem pipeline/leads deve agrupar "Perdas" + "Pipeline consolidado" em uma única linha colapsada ("Em breve: análise de pipeline") em vez de 2 empty states separados
- File: `app/(app)/dashboard/page.tsx` — adicionar branch condicional `hasData`

#### P1.2 — Hierarquia visual plana entre surfaces
**Problema:** Cards de métrica (`rounded-2xl bg-card p-5`), Panels (`rounded-2xl bg-card`), e inner cards (`rounded-xl bg-card`) todos usam `bg-card` (branco). Sem variação de surface, não há hierarquia visual — tudo tem o mesmo peso.

**Correção:**
- Métricas KPI primárias (top row): manter `bg-card` (branco, avança)
- Panels secundários: mudar para `bg-muted/30` (recede)
- Inner content dentro de panels: `bg-background` (off-white)
- Isto cria 3 níveis de profundidade: `background → muted → card`

#### P1.3 — Typography hierarchy limitada
**Problema:** Apenas `text-2xl` para titles e `text-base` para card titles. Números de KPI não têm peso visual diferenciado de labels.

**Correção:**
- KPI numbers: `text-3xl font-semibold tabular-nums tracking-tight`
- KPI labels: `text-xs font-medium uppercase tracking-wider text-text-muted`
- Section labels dentro de panels: já corretos em `text-[15px]`
- Adicionar `tabular-nums` em TODOS os números exibidos (métricas, contadores, preços)

---

## 2. CONSISTÊNCIA ENTRE ÁREAS (5/10)

#### P2.1 — Terminologia inconsistente: "Submissões" vs "Leads" (ALTA)
**Tela:** Trip detail tabs (screenshots 3, 4, 5, 6)  
**Problema:** A aba diz "Submissões" mas o conteúdo dentro mostra "Leads" como título da seção (`<h2>Leads</h2>`). Dois termos diferentes para o mesmo conceito confunde o usuário.

**Correção:**
- Padronizar em **"Interessados"** (alinhado ao JTBD — agente quer saber quem se interessou)
- Mudar tab name: "Submissões" → "Interessados"
- Mudar section title: "Leads" → "Interessados"
- Empty state: "Nenhum interesse registrado ainda" → manter (já correto)
- Files: `app/(app)/trips/[tripId]/layout.tsx`, `views/trips/manage/submissions/*`

#### P2.2 — Header action buttons inconsistentes entre status
**Tela:** Screenshots 3 (Rascunho) vs 5 (Captando)  
**Problema:** 
- Rascunho: mostra apenas "Publicar"
- Captando: mostra "Ver formulário" + "Copiar link" + "Fechar captação"
- A transição entre estados não é suave — os botões aparecem/desaparecem sem animação

**Correção:**
- Manter "Copiar link" sempre visível (sempre há um link público)
- Rascunho: "Publicar" (primário) + "Copiar link" (outline)
- Captando: "Ver formulário" (outline) + "Copiar link" (outline) + "Fechar captação" (ghost)
- Adicionar `transition-all duration-200` nos botões para fade suave quando mudam

#### P2.3 — Right sidebar "Detalhes" duplica informação do formulário
**Tela:** Screenshot 3 (Resumo) vs 5 (Configurações)  
**Problema:** O right sidebar mostra Destino, Ida, Volta, Vagas, Valor — os mesmos campos editáveis na aba Configurações. Isto não é consistência intencional, é redundância.

**Correção:**
- Right sidebar deve mostrar informação de **status e progresso**, não campos editáveis:
  - Status atual + data da última atualização
  - Ocupação (progress bar visual)
  - Link público (clique para copiar)
  - Criado em / Última edição
- Mover "Destino, Datas, Vagas, Valor" exclusivamente para a aba Configurações

#### P2.4 — Badge `rounded-4xl` fora do shape scale locked
**Problema:** `badge.tsx` usa `rounded-4xl` (2rem) que o `docs/design.md` diz explicitamente não fazer parte das regras locked de composição.

**Correção:**
- Mudar badges para `rounded-full` (pill) — alinhado com o docs/design.md: "Pills, avatars, status dots: `rounded-full`"

---

## 3. ARQUITETURA DE INFORMAÇÃO / JTBD (6/10)

### JTBD do cliente
> "Como agente de viagens, quero organizar e gerir viagens para meus clientes — desde a captura de interessados até o fechamento e recebimento."

### Problemas identificados

#### P3.1 — Ordem das tabs não reflete o fluxo de trabalho (ALTA)
**Tela:** Trip detail (screenshots 3-6)  
**Ordem atual:** Resumo → Formulário público → Submissões → Configurações

**Problema:** O agente trabalha na ordem: (1) configurar a viagem, (2) montar o formulário, (3) publicar e captar interessados, (4) gerenciar interessados, (5) acompanhar métricas.

**Correção:** Reordenar para refletir o workflow:
```
Configurações → Formulário → Interessados → Resumo
```
Ou manter "Resumo" primeiro (como landing) mas reordenar as demais:
```
Resumo → Formulário → Interessados → Configurações
```
(mover "Configurações" para o final, já que é ajuste fino, não parte do fluxo principal)

#### P3.2 — Dashboard não prioriza a próxima ação do agente
**Tela:** Dashboard (screenshot 1)  
**Problema:** O dashboard mostra métricas (pipeline, receita, conversão) mas não responde à pergunta "o que eu fajo agora?". Para um agente com 1 viagem ativa, a próxima ação é seguir interessados ou configurar o formulário.

**Correção:**
- Adicionar uma seção "Próximos passos" no topo do dashboard (acima das métricas) que sugere ações:
  - "Você tem X follow-ups pendentes" → link para interessados
  - "Sua viagem 'BATATA COM ARR...' está em captação mas sem formulário configurado" → link
  - "Nenhum recebimento previsto — configure pagamentos" → link
- Mover métricas secundárias (Perdas, Pipeline consolidado) para baixo ou colapsar quando vazias

#### P3.3 — "Criar viagem" form é muito básico para o valor que entrega
**Tela:** Screenshot 2  
**Problema:** O form pede Nome/Destino/Datas/Vagas/Valor — mas o agente precisa pensar em mais coisas: tipo de viagem (bate-e-volta vs hospedagem), categoria, descrição. O subtext "Comece com o essencial" é bom, mas o "essencial" é muito enxuto.

**Correção:**
- Adicionar campo "Tipo" (seleção: Bate e volta / Hospedagem / Passeio / Evento) — isto determina a estrutura do formulário público
- Manter o form simples (progressive disclosure é correto), mas adicionar 1 campo que traz contexto imediato

#### P3.4 — Configurações vs Resumo: confusão de propósito
**Tela:** Screenshots 3 vs 5  
**Problema:** A aba "Configurações" é na verdade um formulário completo de edição da viagem. A aba "Resumo" mostra métricas. Mas o nome "Configurações" sugere preferências/toggles, não edição de dados principais.

**Correção:**
- Renomear "Configurações" → **"Detalhes"** ou **"Editar"**
- Mover a "Zona de perigo" para um local menos proeminente (atualmente está logo abaixo dos campos principais)

---

## 4. ENCANTO & MOTION (3/10) — CRÍTICO

### Diagnóstico atual
O app usa **zero motion** além de:
- `transition-colors` (hover states)
- `animate-pulse` (skeletons)
- `animate-in/animate-out` (dropdowns/tooltips via tw-animate-css)

Não há: page transitions, entrance animations, number counters, stagger reveals, spring physics, tab transitions, ou motion motivado.

### Design Read (per skill design-taste-frontend)
> Reading this as: **B2B SaaS dashboard for travel agents**, with a **warm-minimalist Linear-style** language, leaning toward **restrained, motivated motion** — not flashy, but alive.

**Dials recomendados:**
- `DESIGN_VARIANCE: 5` (simetria controlada, grids estruturados)
- `MOTION_INTENSITY: 4` (fluid CSS transitions + stagger reveals, sem physics complexo)
- `VISUAL_DENSITY: 5` (daily app density)

### Correções

#### P4.1 — Instalar `motion` (framer-motion successor) (ALTA)
**Problema:** Sem biblioteca de motion, é impossível criar micro-interações com qualidade.

**Ação:**
```bash
npm install motion
```
Import pattern: `import { motion, useReducedMotion } from "motion/react"`

#### P4.2 — Stagger reveal no dashboard (ALTA)
**Problema:** Dashboard renderiza tudo de uma vez sem hierarquia temporal.

**Correção:** Criar componente `StaggerReveal` wrapper:
```tsx
// src/components/ui/stagger-reveal.tsx
"use client"
import { motion, useReducedMotion } from "motion/react"

export function StaggerReveal({ children, delay = 0 }) {
  const reduce = useReducedMotion()
  if (reduce) return <>{children}</>
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06, delayChildren: delay } }
      }}
    >
      {children}
    </motion.div>
  )
}
```
Cada card/panel no dashboard recebe `motion.div` com:
```tsx
variants={{
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }
}}
```
**Arquivos:** `app/(app)/dashboard/page.tsx` + criar `src/components/ui/stagger-reveal.tsx`

#### P4.3 — Number counter animado para KPIs (MÉDIA)
**Problema:** Métricas (R$ 10.000,00 / 8 interessados / 0% conversão) são estáticas.

**Correção:** Criar hook `useAnimatedNumber`:
```tsx
// src/components/ui/animated-number.tsx
"use client"
import { useEffect, useRef } from "react"
import { useInView, useMotionValue, animate } from "motion/react"

export function AnimatedNumber({ value, format, duration = 1.2 }) {
  // Anima de 0 (ou valor anterior) até `value` quando entra em viewport
  // `format` recebe o número e retorna string formatada (ex: BRL, %)
}
```
**Arquivos:** Criar `src/components/ui/animated-number.tsx`, aplicar em metric cards

#### P4.4 — Tab transition com `layoutId` (MÉDIA)
**Problema:** Troca de tabs no trip detail é instantânea — sem feedback visual.

**Correção:** O active tab indicator deve usar `layoutId` para deslizar suavemente:
```tsx
{isActive && (
  <motion.div
    layoutId="active-tab"
    className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
    transition={{ type: "spring", stiffness: 400, damping: 30 }}
  />
)}
```
**Arquivo:** `app/(app)/trips/[tripId]/layout.tsx` ou componente de tabs

#### P4.5 — Button press feedback ampliado (BAIXA)
**Problema:** Atualmente apenas `active:translate-y-px` (1px).

**Correção:** Adicionar `active:scale-[0.98]` para feedback tátil mais perceptível. Já parcialmente implementado mas pode ser refinado.
**Arquivo:** `src/components/ui/button.tsx`

#### P4.6 — Sheet/dialog entrance com spring (BAIXA)
**Problema:** Sheets usam `data-starting-style` (CSS @starting-style) que é instantâneo.

**Correção:** Para mobile drawers (bottom sheet), usar motion com spring:
```tsx
<motion.div
  initial={{ y: "100%" }}
  animate={{ y: 0 }}
  exit={{ y: "100%" }}
  transition={{ type: "spring", stiffness: 300, damping: 30 }}
/>
```

#### P4.7 — Success feedback enriquecido (MÉDIA)
**Problema:** Quando uma viagem é criada/publicada, não há feedback visual além do toast.

**Correção:** Adicionar um "success pulse" no badge de status quando muda de Rascunho → Captando:
```tsx
<motion.div
  initial={{ scale: 1 }}
  animate={{ scale: [1, 1.15, 1] }}
  transition={{ duration: 0.4, times: [0, 0.5, 1] }}
/>
```

---

## 5. QUALIDADE UI — CONTRASTE, GRIDS, SPACING (6/10)

#### P5.1 — Contraste WCAG AA falhando (ALTA)
**Problema:**
- `--text-muted: #737373` on `--background: #FCFAF4` = **3.9:1** (FALHA AA para texto normal, mínimo 4.5:1)
- `--muted-foreground: #5F5F5F` on `--background: #FCFAF4` = **5.8:1** (passa mas é apertado)
- Placeholder text em inputs: provavelmente usa `text-muted-foreground` mas sobre `bg-card (#FFF)` = 5.5:1 (ok)

**Correção:**
- `--text-muted`: mudar de `#737373` → `#6B6B6B` (4.6:1) ou `#666666` (5.0:1)
- `--muted-foreground`: considerar escurecer para `#525252` (6.9:1) para melhor legibilidade
- **File:** `src/app/globals.css`

#### P5.2 — Grid do dashboard sem ritmo (MÉDIA)
**Problema:** O dashboard usa grids diferentes em sequência:
- Top KPIs: 4 colunas
- Advanced metrics: 3 colunas + 1 panel
- Bottom: 5 colunas (3+2 split)
Isto cria ritmo visual errático — o olho não encontra padrão.

**Correção:**
- Padronizar em grid de **12 colunas** com sub-grids consistentes:
  - KPIs: `grid-cols-2 md:grid-cols-4` (manter)
  - Middle: `grid-cols-1 lg:grid-cols-3` (3 métricas largas)
  - Bottom: `grid-cols-1 lg:grid-cols-3` (Grupos ativos span-2 + Pipeline span-1)
- Aumentar gap entre seções: `gap-6` → `gap-8` para respiro visual

#### P5.3 — Espaçamento entre seções muito apertado (MÉDIA)
**Problema:** `--space-section: 1rem` e `--space-block: 1.5rem` são valores baixos para um dashboard com 5+ seções. As seções se tocam visualmente.

**Correção:**
- Aumentar `--space-section` de `1rem` para `1.5rem`
- Aumentar `--space-block` de `1.5rem` para `2rem`
- OU adicionar `space-y-6` / `space-y-8` no wrapper do dashboard

#### P5.4 — Empty states visualmente monótonos (BAIXA)
**Problema:** Todos empty states usam exatamente o mesmo pattern (dashed border + icon in dashed circle). Quando 3+ estão visíveis na mesma tela (dashboard), parece repetitivo.

**Correção:**
- Manter o componente `EmptyState` mas variar a composição interna:
  - Empty state dentro de Panel: usar versão compacta (sem dashed border externo, apenas texto centralizado + action)
  - Empty state full-page: manter dashed border
  - Adicionar variação com ilustração sutil (não emoji — ícone lucide maior com `opacity-30`)

#### P5.5 — Focus ring muito discreto (BAIXA)
**Problema:** `--ring: #FFCC24` (amarelo) é a mesma cor do primary button. Em uma tela com múltiplos elementos amarelos, o focus ring se perde.

**Correção:**
- Manter o ring amarelo (é a marca) mas aumentar opacidade de visualização:
  - Atual: `focus-visible:ring-3 focus-visible:ring-ring/50`
  - Proposta: `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`
- Isto cria um halo mais visível com offset

#### P5.6 — Tabela desktop sem hover affordance claro (BAIXA)
**Problema:** `TripSummary variant="list-row"` usa `hover:bg-row-hover` mas `--row-hover: #FFFBEA` é muito sutil (quase invisível sobre `bg-card #FFF`).

**Correção:**
- `--row-hover`: mudar de `#FFFBEA` → `#FFF8E1` (um pouco mais saturado)
- Adicionar `transition-colors duration-150` para suavizar

---

## 6. MELHORIAS ADICIONAIS (BÔNUS)

#### P6.1 — Dark mode não implementado na prática
**Problema:** Tokens dark existem em `globals.css` mas não há toggle nem `prefers-color-scheme` ativo. Para SaaS B2B, dark mode é esperado.

**Ação:** Avaliar como cycle futuro — não é bloqueante agora.

#### P6.2 — Page transitions (Next.js)
**Problema:** Navegação entre páginas é instantânea (full page swap).

**Ação:** Avaliar `next-view-transitions` ou motion page transitions como melhoria futura.

#### P6.3 — Skeleton accuracy
**Problema:** Skeletons existem (4 `loading.tsx`) mas não sabemos se replicam exatamente a estrutura real.

**Ação:** Auditar cada `loading.tsx` contra sua página correspondente.

---

## PRIORIZAÇÃO E EXECUÇÃO

### Sprint 1 — Crítico (impacto direto na percepção de qualidade)
| ID | Item | Esforço | Arquivos |
|---|---|---|---|
| P4.1 | Instalar `motion` | 0.5h | `package.json` |
| P4.2 | Stagger reveal dashboard | 2h | `dashboard/page.tsx`, novo `stagger-reveal.tsx` |
| P1.1 | Dashboard "ghost town" fix | 3h | `dashboard/page.tsx` |
| P5.1 | Contraste WCAG AA fix | 0.5h | `globals.css` |
| P2.1 | Terminologia "Submissões" → "Interessados" | 1h | trip layout + submissions view |

### Sprint 2 — Alto impacto
| ID | Item | Esforço | Arquivos |
|---|---|---|---|
| P4.3 | Number counter animado | 2h | novo `animated-number.tsx`, metric cards |
| P4.4 | Tab transition com layoutId | 1.5h | trip detail layout |
| P1.2 | Hierarquia visual de surfaces | 2h | globals.css + panels |
| P1.3 | Typography hierarchy (KPI numbers) | 1h | metric card components |
| P2.3 | Right sidebar → status/progresso | 2h | trip detail components |
| P3.1 | Reordenar tabs do trip detail | 0.5h | trip layout |

### Sprint 3 — Refinamento
| ID | Item | Esforço | Arquivos |
|---|---|---|---|
| P5.2 | Grid do dashboard com ritmo | 1.5h | `dashboard/page.tsx` |
| P5.3 | Espaçamento entre seções | 0.5h | `globals.css` |
| P2.2 | Header action buttons consistentes | 1h | `trip-header.tsx` |
| P4.5 | Button press feedback | 0.5h | `button.tsx` |
| P2.4 | Badge `rounded-full` | 0.5h | `badge.tsx` |
| P5.4 | Empty state variations | 2h | `empty-state.tsx` + usos |
| P3.2 | Dashboard "Próximos passos" | 2h | `dashboard/page.tsx` |

### Sprint 4 — Polish
| ID | Item | Esforço | Arquivos |
|---|---|---|---|
| P4.6 | Sheet entrance com spring | 1.5h | `sheet.tsx` |
| P4.7 | Success pulse no status badge | 1h | `trip-status-badge.tsx` |
| P5.5 | Focus ring visibilidade | 0.5h | `button.tsx`, globals.css |
| P5.6 | Row hover affordance | 0.5h | globals.css, `trip-summary.tsx` |
| P3.3 | Campo "Tipo" no criar viagem | 1.5h | trips/new page + schema |
| P3.4 | Renomear "Configurações" → "Detalhes" | 0.5h | trip layout |

---

## VERIFICAÇÃO POR SKILL

### design-taste-frontend checklist
- [x] Design Read declarado (warm-minimalist Linear-style para SaaS B2B)
- [x] Dials configurados (VARIANCE 5, MOTION 4, DENSITY 5)
- [x] Sistema de design existente respeitado (não inventar CSS para shadcn/Base UI)
- [x] Motion motivado (stagger reveal = hierarchy; number counter = feedback; tab slide = state transition)
- [x] Anti-defaults (não usar AI-purple, manter paleta warm existente)
- [x] Dark mode (tokens existem, avaliar como cycle futuro)
- [x] `prefers-reduced-motion` obrigatório em todos os P4.x
- [x] Contraste WCAG AA (P5.1)

### frontend-design checklist
- [x] Tipografia: Manrope (manter — já é distinctive, não é Inter/Roboto)
- [x] Cores: paleta warm existente com amarelo de decisão (committed e cohesive)
- [x] Motion: CSS + Motion library para React (P4.1)
- [x] Composição espacial: grids estruturados com respiro (P5.2, P5.3)
- [x] Backgrounds/atmosfera: surface color variation para depth (P1.2)

---

## NOTAS TÉCNICAS

1. **Skill `using-superpowers`:** O `prefers-reduced-motion` é mandatório em toda implementação de motion (P4.x). Todo componente animado deve checar `useReducedMotion()` e degradar para estático.

2. **TDD:** Cada novo componente (`StaggerReveal`, `AnimatedNumber`) deve ter testes cobrindo: renderização estática (reduced motion), entrada/saída de viewport, e formatação de números.

3. **Não quebrar o locked:** O `docs/design.md` está locked desde cycle 2. As correções P1.2 (surface hierarchy), P2.4 (badge radius), e P5.5 (focus ring) tocam em regras locked — documentar a atualização do `design.md` como parte do PR.

4. **`motion/react` vs `framer-motion`:** Instalar `motion` (não `framer-motion`). Import de `motion/react`. O pacote `framer-motion` funciona como alias legacy mas não é o preferido em código novo.
