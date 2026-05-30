# TripKit — Initial Scaffold & Dashboard Design

**Date:** 2026-05-30
**Status:** Approved

## Overview

TripKit is a SaaS for travel agencies to organize group trips. This first phase scaffolds the Next.js application, sets up operational CLIs, and implements a dashboard with mock data and protected routes.

## Architecture

- **Framework:** Next.js App Router, TypeScript, Tailwind CSS
- **UI Library:** shadcn/ui primitives
- **Structure:**
  - `app/` — App Router pages and layouts
  - `app/(auth)/*` — Auth routes (login, empty placeholder)
  - `app/(app)/*` — Authenticated area with protected routes
  - `src/components/` — Shared UI components
  - `src/components/ui/` — shadcn/ui primitives
  - `src/components/layouts/` — Layout components (sidebar, etc.)
  - `src/lib/` — Cross-cutting utilities
  - `src/domains/` — Business domains (empty for now)
  - `src/integrations/supabase/` — Supabase client and generated types

## Protected Routes

- Middleware guards `/(app)/*` routes, redirecting unauthenticated users to `/login`
- Initial implementation uses a placeholder session check (cookie-based) ready to be wired to Supabase Auth later
- Protected routes:
  - `/dashboard` — Main dashboard with mock data
  - `/grupos` — Groups (empty page)
  - `/clientes` — Clients (empty page)
  - `/recebimentos` — Payments (empty page)
  - `/configuracoes` — Settings (empty page)

## Dashboard (Mock Data)

Fidelity implementation of the dashboard design:

- **Sidebar:** Fixed left sidebar with logo, navigation links (Dashboard, Grupos, Clientes, Recebimentos, Configurações), user avatar placeholder
- **Top bar:** Month selector, "Criar viagem" CTA button
- **Metric cards:** Total grupos ativos, Total viajantes, Receita do mês, Ticket médio
- **Grupos ativos table:** Columns for group name, destination, dates, travelers count, status badge, revenue, progress bar
- **Pipeline consolidado:** Visual pipeline stages (Orçamento → Confirmado → Em preparação → Em viagem → Concluído)
- **Recebimentos:** Recent payments table with status

All data sourced from a local mock file, no backend calls.

## Operational Setup

1. **Supabase CLI:** Install and authenticate (`supabase login`)
2. **Guara Cloud CLI:** Install and authenticate
3. **AGENTS.md rule:** Every migration must be committed to the repository before being executed against the database

## Acceptance Criteria

- `npm run dev` starts the app and renders the dashboard with mock data
- Navigating to `/(app)/*` without auth redirects to `/login`
- Sidebar navigation works and links to all protected routes
- `npm run lint` and `npm run build` pass cleanly
- CLIs installed and authenticated (or clear instructions if interactive step is needed)
- AGENTS.md updated with migration rule
