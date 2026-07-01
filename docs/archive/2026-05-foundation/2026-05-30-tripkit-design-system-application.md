# TripKit — Design System & Visual Guidelines Application

**Date:** 2026-05-30
**Status:** Applied

## Overview

Applied the TripKit design.md visual guidelines as the foundation of the project's design system. The implementation covers CSS tokens, font, layout structure, and dashboard components — all built on top of shadcn/ui primitives.

## Changes Applied

### Foundation

1. **Font:** Switched from Geist to Manrope via `next/font/google`. Manrope is the primary typeface with variable weight support (200-800). Geist Mono retained for monospace usage.
2. **CSS Tokens (`globals.css`):** Replaced the default slate/neutral shadcn palette with TripKit's warm palette:
   - `primary: #FFCC24` (solar yellow) with dark text `#111111`
   - `background: #FCFAF4` (warm off-white)
   - `card/surface: #FFFFFF`
   - `muted: #F4F1EA` (warm gray)
   - `border: #E8E5DC` (warm border)
   - Added semantic tokens: success, warning, info (with containers), row-hover, progress-track, border-subtle
   - Radius values aligned to design.md: sm=8px, md=12px, lg=16px, xl=20px, 2xl=24px
   - Dark mode palette maintained with warm tones

### Layout

3. **Sidebar:** Fixed 248px sidebar with calm active state (`bg-accent` / `#FFF3BF`), subtle yellow left indicator on active item, user section at footer. Desktop only.
4. **Mobile Header:** Fixed top header with TripKit logo mark, notification icon, and avatar dropdown. Replaces the hamburger menu approach.
5. **Bottom Navigation:** 4-item mobile nav (Dashboard, Grupos, Clientes, Recebimentos) with primary yellow active state. 80px height with 44px+ touch targets.
6. **App Layout:** Restructured to include sidebar (desktop) + mobile header + bottom nav + main content area.

### Dashboard

7. **Metric Cards:** 4 cards matching design.md — "Novos interessados", "Follow-ups pendentes", "Clientes fechados", "Recebimentos no mes". Each with icon, label, large value (tabular nums), and delta indicator.
8. **Groups Table:** Rows within a panel, not cards. Each row shows group avatar, name, date range, status chip, interested count, spots ratio, and revenue. Full row is clickable.
9. **Pipeline:** Horizontal bars with label, count, bar visualization, and percentage. Conversion rate at bottom.
10. **Recebimentos:** Summary strip (Previsto, Recebido, Em aberto, Atrasado), realization progress bar, and upcoming payments table with status chips.
11. **Grid Layout:** Groups ativos (3/5) + Pipeline consolidado (2/5). Recebimentos full-width below.

### Mock Data

12. **Data:** Updated to match design.md exactly — Ouro Preto, Capitolio, Jalapao groups with specific statuses and numbers. Pipeline stages with counts and percentages. Receivements with summary and upcoming payments.

## Design Decisions

- **No shadow on panels:** Using `ring-1 ring-border/60` for subtle surface definition instead of shadows
- **Primary yellow buttons:** Always dark text (`#111111`) per accessibility rules
- **Focus ring:** Yellow (`--ring: #FFCC24`) per accessibility spec
- **Touch targets:** Min 44px (min-h-11/min-w-11) on mobile, reset to smaller on desktop
- **Bottom nav z-index:** z-40, consistent with mobile guidelines
- **Sheet/hamburger removed:** Mobile uses header + bottom nav pattern per design.md

## Files Changed

- `src/app/globals.css` — TripKit tokens
- `src/app/layout.tsx` — Manrope font
- `src/app/(app)/layout.tsx` — Layout restructure with mobile support
- `src/app/(app)/dashboard/page.tsx` — Dashboard structure
- `src/components/layouts/sidebar.tsx` — Updated sidebar
- `src/components/layouts/bottom-navigation.tsx` — New mobile nav
- `src/components/dashboard/metric-cards.tsx` — New metrics
- `src/components/dashboard/groups-table.tsx` — Redesigned groups
- `src/components/dashboard/pipeline.tsx` — Horizontal bars
- `src/components/dashboard/payments-table.tsx` — Receivements section
- `src/lib/mock-data.ts` — Updated data
