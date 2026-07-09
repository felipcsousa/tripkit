# Logged-out surface redesign (homepage, blog, auth)

**Status:** Locked (post-critique + craft + grill); v2 craft pass for enchantment  
**Date:** 2026-07-09  
**Cycle:** Site-Redesign / logged-out marketing

## Context

Impeccable critique of the marketing surface scored **25/40**. Main gaps:
identity collapse (no Fraunces/mono on marketing), Passport Yellow used
decoratively, SaaS scaffolding (numbered equal cards, icon grids), blog as a
disconnected “knowledge hub”, and auth as a stock shadcn island.

User priorities: full surface in one cycle; **Traveler’s Notebook** visual
direction extended to marketing; scope = home + blog + auth chrome.

## Direction

- **Register:** brand (marketing) sharing product identity tokens.
- **Color strategy:** Restrained — cream body, ink type, yellow ≤10% only on
  create CTAs.
- **Type:** Fraunces display, Manrope body, Geist Mono numerics (strict mono
  rule on KPIs, currency, dates, step indexes).
- **Layout:** hairline sections, not cardwall; peeks are flat paper panels.
- **Anti-goals:** card grids with icon+title+body, yellow progress bars,
  “Central de Conhecimento”, login Briefcase card, OG navy/orange.

## Surfaces

### Shared chrome

`MarketingHeader`, `MarketingFooter`, `BrandMark` under
`src/components/marketing/`. Nav: Início · Blog · Entrar · Criar conta
(`?mode=login|signup`).

### Homepage (v2 craft — enchantment pass)

Not “design.md tokens on a SaaS brochure.” Narrative rhythm:

1. **Hero notebook opening** — massive Fraunces lockup, italic “Sem planilha.”,
   mono folio line, layered desk composition (papers + floating slip).
2. **Ink manifesto** — full-bleed `#111` band, editorial pull-quote.
3. **One-trip proof** — Maragogi story with three editorial mono figures
   (not KPI cards).
4. **Three acts** (01 captação · 02 pipeline · 03 recebíveis) — each a different
   composition; mono step index, no equal card grid.
5. **Ink close** — “Abra o caderno. Feche a planilha.” + yellow create CTA only.

Yellow still ≤10% (create CTAs + public-form mock button only). No
opacity-gated reveals on hero content.

### Blog

Index: H1 “Notas de operação”, featured post + hairline list, text category
tabs. Post: Fraunces title, quote as bordered paper (no side-tab), brand CTA.
OG images use cream / ink / passport yellow.

### Auth

Same marketing chrome. `mode=signup|login` from query. Fraunces title, product
promise line, `min-h-11` inputs, primary yellow submit only for create path.

## Out of scope

New marketing subpages (`/precos`, `/sobre`), content rewrite of blog articles,
authenticated product UI.

## Verification

- Visual: `/`, `/blog`, `/blog/[slug]`, `/login?mode=signup`
- Tests: login page mode + banner; blog metadata; lint/build
- Detector: no side-tab on post; OG colors in design system
