# 2026-06-11-form-builder-public-form-polish — Design

**Status:** design approved (brainstorm with 3 specialists, user-approved scope)
**Branches:** `feat/polish-builder` then `feat/polish-public-form`
**Authors:** Felipe Sousa (with design-taste-frontend specialist review)

## Context

After the conditional-render refactor (`feat/form-builder-public-refinement` branch), the form builder and public form are functionally correct but visually noisy. The design-taste-frontend skill's anti-slop rules flag at least 7 eyebrows on one builder screen, 105+ user-visible strings with several AI tells, and at least 6 user-visible decorative icons.

User feedback: "espereava mais de voce" — this is a polish pass, not a bug fix.

## Goal

Apply moderate-refinement polish (status icons, better dividers, focus states, hover details) to the form builder and the public interest form, using a calm-direct PT-BR tone. Specifically:

- Reduce eyebrow count from 7+ to ≤ 1 per 3 sections
- Rewrite copy strings to remove AI tells (over-explaining, mock-helpful, redundant labels)
- Restructure the sidebar from 2-col tile grid to 1-col action list (Notion/Linear-style)
- Replace "Obrigatório" uppercase pill with a single 1.5px destructive dot
- Move "Salvo ✓" feedback from the Concluído button to a unified "Salvo" line next to the type label in the editor header (de-dupe with the AutoSaveIndicator)
- Differentiate the success state visually from the form so users understand the form is done
- Drop "Powered by TripKit" from the public form header on mobile (noise)
- Drop "Demonstrar interesse" h2 noise (the trip name above is the h1)
- Switch "Quero participar" → "Enviar interesse" (calm/direct parallel to "Demonstrar interesse")
- Drop "Campo N de 5 fixos · incluído automaticamente" footer from fixed cards
- Add `bg-border/50` borders to the cover image and skeleton
- Use `Intl.DateTimeFormat("pt-BR", ...)` for public-form date range

## Tone of voice

Calm, direct, professional, PT-BR. No flattery, no mock-helpful, no second-person questions on neutral fields.

## Dials (locked)

- **VARIANCE: 5** — predictable, internal tool
- **MOTION: 3** — restrained, no new animations
- **DENSITY: 4** — compact but breathable

## Radius lock (existing)

- `rounded-xl` for cards (16px)
- `rounded-md` for inputs/buttons (12px)
- `rounded-full` for chips/dots only

## Approach: 2 PRs in sequence

### PR 1: Builder polish

**Files to modify (8):**
- `src/views/trips/manage/form-builder/FormBuilderSidebar.tsx` — 1-col action list, eyebrow demoted to divider
- `src/components/trips/form-builder-field-card.tsx` — denser padding, type pill sentence case, "Obrigatório" → dot, remove collapsed PreviewInput
- `src/components/trips/form-builder-field-editor.tsx` — section header, options denser, "Salvo" line in header
- `src/components/trips/form-builder-fixed-card.tsx` — `bg-muted/20` quieter bg, lock in ring-1, drop "Fixo" pill + count footer
- `src/components/trips/form-builder-add-zone.tsx` — icon + label + secondary line, dashed border darken on hover
- `src/components/trips/form-builder-empty.tsx` — drop Sparkles, left-aligned, copy rewrite
- `src/views/trips/manage/form-builder/FormBuilderTab.tsx` — mobile sticky button gets Plus icon
- `src/lib/fixed-fields.ts` — NO changes (labels are public, not builder)

**Tests to update (3):**
- `__tests__/FormBuilderSidebar.test.tsx` — assertions on category labels stay (they're still there, just not eyebrows)
- `__tests__/FormBuilderCanvas.test.tsx` — none
- `__tests__/FormBuilderEditSheet.test.tsx` — none

**Data-testid preservation:** all current testids are preserved. New testids are added: `add-field-mobile` is already there; nothing new required.

**Strings rewritten (calm-direct PT-BR):**
- "Buscar tipo de campo" → "Buscar"
- "Toque ou arraste para o canvas." (new)
- "Nenhum campo personalizado ainda" → "Comece adicionando um campo"
- "Adicione um campo na barra lateral à direita para coletar mais informações dos viajantes." → "Os 5 campos fixos já estão prontos. Use a barra lateral para pedir documentos, restrições alimentares, contato de emergência ou qualquer outra informação."
- "Adicionar campo" (sticky mobile) — keep, add Plus icon
- "Fixo" pill → "fixo" (lowercase, no tracking) or remove (the lock is enough)
- "Campo N de 5 fixos · incluído automaticamente" → REMOVE
- "OBRIGATÓRIO" → `bg-destructive` dot
- "RESPOSTA CURTA" type pill → "Resposta curta" sentence case

### PR 2: Public form polish

**Files to modify (5):**
- `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx` — bump avatar, hide "Powered by TripKit" on mobile
- `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` — drop destination eyebrow, add date/duration/price meta, add subtle border to cover
- `src/components/trips/public-interest-form.tsx` — drop "Demonstrar interesse" h2, add subhead, add phone label shorten, change party_size question, add notes placeholder, switch submit label, redesign success state
- `src/lib/fixed-fields.ts` — rewrite fixed-field labels (party_size label, phone label, helper text for party_size)
- `src/app/(public)/f/[agencySlug]/[tripSlug]/not-found.tsx` — minor copy tweaks (closed state already distinct per Workstream E)

**Tests to update (1):**
- `__tests__/public-interest-form.a11y.test.tsx` — party_size legend name may need to change if we rename the label

**Strings rewritten:**
- "Demonstrar interesse" h2 → REMOVE (replaced by subhead)
- "Leva menos de 1 minuto." (new subhead)
- "Recebemos seu interesse!" → "Interesse enviado para {agencyName}."
- "A agência entrará em contato em breve." → "A agência recebe os dados agora e entra em contato pelo email ou telefone informados."
- "Voltar para o início" → "Voltar"
- "Seus dados foram registrados." (new trust line)
- "Telefone (com DDD)" → "Telefone" (placeholder shows format)
- "Quantas pessoas vão com você?" → "Acompanhantes"
- "Incluindo você. Mínimo 1." (new helper)
- placeholder "Ex.: 2" for party_size (new)
- placeholder for notes: "Restrições alimentares, datas flexíveis, dúvidas…"
- "Quero participar" → "Enviar interesse"
- "Preencha os campos obrigatórios e tente novamente." → "Revise os campos marcados e envie novamente."
- "As inscrições para esta viagem foram encerradas." → "As inscrições para esta viagem estão encerradas."

## What is NOT in scope (deferred to follow-ups)

- Visual design system overhaul (new palette, new typography) — this is structural polish, not a redesign
- New icons (sticking with lucide-react, current set)
- New animations or motion choreography
- Accessibility audit beyond existing tests
- Mobile-first refactor of any non-builder / non-public-form view
- i18n / multi-language support
- Server-side rendering optimization
- Brand new layouts (no bento, no marquee, no 3-col equal cards)
- Anti-spam (issue #22, deferred since the brainstorm)

## Decisions made with specialists (recap)

1. **Sidebar 2-col tile grid → 1-col action list** (Notion/Linear-style). Demotes the 4 category eyebrows to hairline dividers, gains ~20% vertical density, more "action row" than "catalog".
2. **"Obrigatório" uppercase pill → 1.5px destructive dot** (Linear-style). Frees ~80px of horizontal space per card, removes a redundant signal (the agency just toggled it).
3. **"Salvo ✓" inside the Concluído button → "Salvo" line in the editor header** (de-dupe). The canvas AutoSaveIndicator already shows save status; the button feedback is now a header line, sharing the AutoSaveIndicator's `autoSaveStatus === "saved"` source of truth.
4. **Type pill stays** — it tells the agency what data shape they're collecting. Just drops uppercase + tracking to sentence case.
5. **Cover image keeps minimal** — no gradient overlay, no "by [agency]" chip. Just `border-border/50` for definition. The header above already names the agency.
6. **Success state stays a card, not a new page** — no fake number, no illustration. Just rewrite the copy to be specific to the agency and add a trust line.
7. **Submit button label "Enviar interesse"** instead of "Quero participar" — parallel to the h2-ish "Demonstrar interesse", calmer direct verb.
8. **Phone label "Telefone" (no parenthetical)** — BR users know DDD is required, the placeholder shows the format. The parenthetical was redundant.

## Cross-cutting rules applied

- Eyebrow count per screen: ≤ 1 (the canvas "Campos personalizados" divider) — was 5+
- All copy rewritten, no AI cute-wordplay
- All radius values respect the existing scale (`rounded-xl` / `rounded-md` / `rounded-full`)
- No new animations
- All testids preserved (no test rewrites for assertion selectors)
- No layout family repetitions (no bento, no zigzag, no 3-col equal)
- Dark mode parity (no light-only or dark-only additions)

## Rollback

Each PR is independently revertable. User-visible behavior is identical in functionality — only the visual treatment changes. Reverting either PR restores the pre-polish state.

## Out of scope (explicit)

- Anything in the `(app)/` routes other than the form builder tab
- The Submissions, Settings, or Overview tabs of the manage UI
- The dashboard, trips list, or new trip creation flow
- Auth pages (login/signup)
- API routes
- Bottom navigation or sidebar navigation
- Any new functionality
