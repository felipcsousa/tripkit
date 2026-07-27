# TripKit

TripKit is the operational back-office for travel agencies that run group
trips (captando interesse → confirmando → fechando). It centralizes trip
groups, public interest forms, lead pipeline, and receivables so the
agency owner can see what is happening across every group from a single
dashboard.

## Stack

- **Framework:** Next.js 16 (App Router) + React 19
- **Language:** TypeScript (strict mode)
- **Database / Auth:** Supabase (Postgres, RLS, Auth, RPCs)
- **Styling:** Tailwind CSS 4 + shadcn/ui primitives
- **Validation:** Zod (with `.max()` before `.regex()` to prevent ReDoS)
- **Testing:** Vitest + Testing Library + v8 coverage
- **Lint:** ESLint with `eslint-config-next`
- **Runtime:** Node 20+ (matches CI)

## Architecture

Next App Router under `src/app/`:

- `(auth)/login` — sign in / sign up, server actions in `actions.ts`
- `(app)/...` — authenticated agency area, server components fetch via
  the Supabase client created in `src/integrations/supabase/server.ts`
- `(public)/f/[agencySlug]/[tripSlug]` — public interest form, no auth
- `(app)/trips/[tripId]/form` — Tally-style form builder for trip lead-capture forms
- `api/...` — minimal API routes (most writes go through server actions)

Product business logic lives in **domains** under `src/domains/<domain>/`.
Each domain has the same internal anatomy:

| Path              | Purpose                                                 |
| ----------------- | ------------------------------------------------------- |
| `index.ts`        | Lean public surface — schemas, types, query keys        |
| `actions.ts`      | Reusable server actions for the domain                  |
| `repositories/`   | Supabase queries (the only place that touches the DB)   |
| `services/`       | Pure business logic, framework-free, unit-testable      |
| `schemas/`        | Zod schemas shared across the domain                    |
| `queryKeys.ts`    | TanStack Query key factory (when applicable)            |

External imports must use the public surface only:

- `@/domains/<domain>` — client-safe (schemas, types, pure helpers)
- `@/domains/<domain>/actions` — server actions
- `@/domains/<domain>/server` — server-only helpers (when needed)

Never re-export server actions, repositories, or Supabase clients from a
domain barrel.

### Form Builder (Tab within `/trips/[tripId]`)

The form builder is a Tally-style builder that lives in the
`/trips/[tripId]/form` tab. It lets agency admins:

- See 5 fixed lead-capture fields (locked, read-only) at the top of the canvas
- Add custom fields from a categorized right sidebar (Texto / Escolha / Dados / Contato)
- Edit fields inline with auto-save (debounced)
- Reorder custom fields via drag-and-drop
- Archive fields (with restore from a bottom section)
- Use a mobile Drawer for the sidebar and a bottom sheet for the editor

The data model is unchanged from the `trip_groups` ecosystem migration. See
`docs/archive/2026-06-form-builder/2026-06-07-form-builder-tally-redesign.md`
for the full design.

`src/lib/` is reserved for cross-cutting infrastructure (`brl`, `utils`,
`format`) and must not contain product rules, schemas, or Supabase calls.

## Folder conventions

- App Router route files use Next's defaults (`page.tsx`, `layout.tsx`,
  `loading.tsx`).
- Page-level components: `PascalCase` with a `Page` suffix when
  extracted from a route file.
- Other variables and functions: `camelCase`.
- Test files: `*.test.ts(x)` colocated in `__tests__/` directories.
- Database migrations: `supabase/migrations/*.sql`, always committed
  before being applied to the database.

## Environment variables

Copy `.env.example` to `.env.local` and fill in:

```ini
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

The publishable key replaces the legacy anon key in Supabase's new auth
model — it is safe to ship to the browser.

## Local setup

```bash
# 1. Install
npm ci

# 2. Configure env
cp .env.example .env.local
# then fill in the Supabase values

# 3. Run the dev server
npm run dev
# open http://localhost:3000

# 4. (Optional) Apply the database migrations
supabase db push
```

## Scripts

| Command                | What it does                                |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Start Next.js in dev mode                   |
| `npm run build`        | Production build with type checking         |
| `npm run start`        | Start the production server                 |
| `npm run lint`         | ESLint across the whole repository          |
| `npm run typecheck`    | `tsc --noEmit` against the strict config    |
| `npm run test`         | Vitest in single-run (non-watch) mode       |
| `npm run test:watch`   | Vitest in watch mode                        |
| `npm run test:coverage`| Vitest with v8 coverage and threshold gate  |
| `npm run check`        | Combined quality gate: lint + typecheck + test |

`npm run check` is the recommended pre-PR command — it runs the same
suite CI runs (without coverage enforcement to keep feedback under a
minute locally).

## Testing & quality workflow

1. Add or update the failing test first (`*.test.ts(x)` colocated with
   the code or under `__tests__/`).
2. Run the targeted spec: `npx vitest run path/to/file.test.ts`.
3. Run the full quality gate before pushing: `npm run check`.
4. Push, open a PR, wait for CI (parallel: lint · typecheck, tests without
   coverage, build). Coverage thresholds are enforced on pushes to `main`
   via `npm run test:coverage`.

Coverage thresholds (enforced on `main` by `npm run test:coverage`):

- Lines / statements / functions: **≥ 75%**
- Branches: **≥ 70%**

## Deployment

TripKit is a standard Next.js server app:

- Set `engines.node` to `20.x` to match CI.
- `npm run build` produces the production bundle; `npm run start` runs
  it.
- The app must listen on `process.env.PORT` (defaults to `3000`).
- Supabase env vars must be set in the deployment environment. Never
  commit `.env` or `.env.local`.

## Security & configuration tips

- Never commit `.env` files — `.env.example` is the canonical reference.
- Supabase redirect URLs must match the deployed origin.
- Domain-based routing, auth guard, and security headers (including
  CSP) live in `src/proxy.ts` (the Next 16 middleware). It is the single
  source of truth for response headers.
- All Zod string and array schemas chain `.max()` before `.regex()` to
  fail fast on oversized inputs (ReDoS defense).
- Server actions return static, localized error strings only — raw
  `error.message` is never sent to the client.

## Documentation map

Every artifact has a lifecycle phase and a fixed location. The full
lifecycle lives in `AGENTS.md`; this map is the one-screen summary.

- **Always-loaded (read first):**
  - `AGENTS.md` — durable rules for AI agents
  - `PRODUCT.md` — product overview and brand principles
  - `docs/design.md` — locked composition rules for the authenticated app
  - `docs/design-motion-spec.md` — motion vocabulary (locked)
  - `CURRENT.md` — pointer to the active cycle (or idle)
  - `docs/INDEX.md` — navigation for all lifecycle artifacts
- **Active cycle:** see `CURRENT.md`. Lives only in `feature-work/<cycle>/`.
- **Audits (immutable):** `docs/audits/<date>-<slug>.md`.
- **Archive (read-only history):** `docs/archive/<cycle>/`.
- **Design specs (active Draft/Locked):** `docs/superpowers/specs/`.
- **Archived specs:** `docs/superpowers/specs/archive/`.

Agents must read `docs/INDEX.md` before any non-trivial work. Never create
`docs/dogfood/`, `docs/current/`, `docs/plans/`, or `docs/superpowers/plans/`
— those locations historically accumulated cruft. On merge, archive the
cycle (Phase 5) so `feature-work/` does not hold shipped work.
