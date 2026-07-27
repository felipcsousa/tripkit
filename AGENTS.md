<!-- BEGIN:nextjs-agent-rules -->

# Next.js: ALWAYS read docs before coding

Before any Next.js work, find and read the relevant doc in `node_modules/next/dist/docs/`. Your training data is outdated — the docs are the source of truth.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Workflow & Process Skills

The following skills are mandatory when their triggers apply. Load them
with the Skill tool before starting the relevant work.

- `using-superpowers` — load first in any session; governs how to find
  and use other skills.
- `brainstorming` — load before any creative work (features,
  components, new functionality, behavior changes). Explores intent
  and design before code.
- `writing-plans` — load when a spec or requirements cover a
  multi-step task, before touching code.
- `test-driven-development` — load before implementing any feature or
  bugfix. Write the test first, watch it fail, write minimal code to
  pass.
- `systematic-debugging` — load when encountering any bug, test
  failure, or unexpected behavior.
- `verification-before-completion` — load before claiming work is
  complete, fixed, or passing. Evidence before assertions.
- `using-git-worktrees` — load before starting feature work that
  needs isolation. **Use only when work fits one of: parallel
  subagents dispatching independent tasks, executing a plan in a
  separate session, or work that must run alongside an active
  session.** Do not create a worktree for solo linear work on the
  active branch — work directly in the primary worktree instead.
- `dispatching-parallel-agents` / `subagent-driven-development` /
  `executing-plans` — load when the task matches their triggers
  (parallel independent tasks, current-session plan execution, or
  separate-session plan execution respectively).
- `domain-modeling` — load when designing a feature that touches a
  domain's vocabulary. Maintains `CONTEXT.md` glossaries per domain
  (see `CONTEXT-MAP.md` at repo root) and creates ADRs in `docs/adr/`
  (system-wide) or `src/domains/<domain>/docs/adr/` (domain-specific).
- `codebase-design` — load when designing or restructuring a module's
  interface. Provides the deep-module vocabulary (module, interface,
  depth, seam, adapter, leverage, locality) used by TDD, code review,
  and architecture audits.
- `code-review` — load when reviewing a branch, PR, or diff since a
  fixed point. Two-axis review: **Standards** (AGENTS.md + Fowler
  smell baseline) and **Spec** (does it match the originating
  issue/PRD?). Runs both axes as parallel sub-agents.
- `prototype` — load when a design question needs executable code to
  answer it (state model validation or UI exploration). Throwaway from
  day one; capture the answer in the cycle's execution journal or an
  ADR.
- `research` — load when a topic needs investigation against primary
  sources. Delegates to a background agent; saves findings to
  `feature-work/<cycle>/research-<slug>.md`.
- `handoff` — load when context is getting full or branching into a
  separate session. Compacts the conversation into
  `feature-work/<cycle>/handoff-<date>.md`.
- `to-issues` — load when decomposing a design spec or plan into
  trackable vertical-slice issues on GitHub Issues.

Worktree policy:
- Default to working in the primary worktree
  (`/Users/felipesousa/Projetos/tripkit`).
- Create a worktree only when the work is parallelizable, must run
  isolated from the active session, or follows the `using-git-worktrees`
  skill's safety verification.
- After worktree work is merged, always run `git worktree remove` and
  `git worktree prune`. Never leave stray sibling directories.

## Project Structure & Module Organization

- Next App Router in `app/` (landing at `app/page.tsx`; auth/onboarding at `app/(auth)/*`; authenticated area at `app/(app)/*` with routes like `<feature>/<subpage>`).
- **Product domains** live in `src/domains/<domain>/`. New business code goes here, never in `src/lib`.
- Each domain follows a consistent internal anatomy:
  - `index.ts` — client-safe public API surface for pure business logic, schemas, types, constants, query keys, and UI-safe helpers.
  - `queryKeys.ts` — TanStack Query key factory with two levels: exact parameterized keys and broad prefix keys for sweeping invalidation.
  - `repositories/` — data-access layer (Supabase wiring). All database queries are encapsulated here.
  - `services/` — pure business logic with no framework or database dependencies. Testable in isolation.
  - `schemas/` — Zod validation schemas.
  - `messaging/` — template-based message rendering (when applicable).
  - `actions.ts` — server actions specific to the domain. Reusable actions live here; route-specific actions stay in `app/**/actions.ts`.
- Imports from outside a domain must use only public domain surfaces:
  - `@/domains/<domain>` for client-safe exports.
  - `@/domains/<domain>/actions` for server actions.
  - `@/domains/<domain>/server` for server-only helpers when a dedicated server surface is needed.
- Domain barrels must stay lean. Never re-export server actions, repositories, Supabase clients, service-role code, or other server-only modules from `@/domains/<domain>`.
- Internal imports within the same domain may use relative paths. External consumers must not import from domain internals such as `repositories/`, `services/`, or `schemas/` unless that subpath is explicitly documented as a public surface.
- New product code must not import product behavior from `@/lib/supabase/*` or `@/lib/<feature>`. Use domains instead.
- When migrating code from legacy locations to domains, use **shim modules**: files in the old location that re-export from the new domain. This keeps the app buildable at every intermediate step. Remove shims only after every consumer has been migrated.
- Views follow your project's convention. Keep business logic in domain services, UI state in components.
- Prefer colocating hooks/queries per screen while they are screen-specific. When the same hook/query is reused by 2+ screens, promote it to a shared domain or view-level surface instead of duplicating logic.
- UI components, hooks, and shared utilities live in `src/` (`src/components`, `src/views/**` as client-side screen composition, `src/lib` restricted to cross-cutting utilities/infrastructure, styles in `src/index.css`).
- `src/lib` must not contain product-specific business rules, product schemas, product query keys, product message templates, or Supabase queries for a product domain. Put those in `src/domains/<domain>/`.
- Supabase clients and generated types in `src/integrations/supabase` (infrastructure). Static assets in `src/assets`.
- `src/views/**/serverActions.ts` is a legacy pattern. Prefer `src/domains/<domain>/actions.ts` or `app/**/actions.ts`.

## Build, Test, and Development Commands

- `npm run dev` — start Next in dev mode.
- `npm run build` — production build (SSR/ISR) with type checking.
- `npm run lint` — ESLint across the entire repository.
- `npm run test` — Vitest (single run, non-watch).
- `npm run test:watch` — Vitest in watch mode.
- `npm run test:coverage` — Vitest with v8 coverage report and threshold check.
- Use Node 20 (version used in CI) and configure `.env` from `.env.example`.

### CI Pipeline Defaults

Quality work runs in **parallel jobs** after `npm ci` (lint · typecheck,
tests, build). An aggregate `Quality` job succeeds only when all three
are green (stable required check for branch protection).

| Event | Tests | Goal |
| ----- | ----- | ---- |
| `pull_request` | `npm run test` (no coverage) | Fast PR feedback (target wall-clock under ~3 min) |
| `push` to `main` | `npm run test:coverage` | Enforce coverage thresholds on the default branch |

Also on every quality run: lint, typecheck, production build, and a
non-blocking production-deps security audit. Use placeholder env vars
(no secrets).

## Coding Style & Naming Conventions

- TypeScript + functional React. Use `next/link` and `next/navigation` (never React Router).
- Tailwind utility classes. Reuse primitives in `src/components/ui` and layouts in `src/components/layouts`.
- For UI components, always use shadcn/ui as the base, applying the design tokens defined in `src/index.css`.
- TypeScript configuration: enable `noImplicitAny` and `strictNullChecks` at minimum. Avoid `any`.
- Naming: `PascalCase` for components, `camelCase` for variables/functions, kebab-case for page files in `app/`.
- Keep App Router route files named by convention (`page.tsx`, `layout.tsx`, `loading.tsx`, etc.). Extracted page-level components may be named `FeaturePage` when it improves readability.
- Test files colocated in `__tests__/` subdirectories or as sibling `.test.ts(x)` files.
- Comments only when necessary. Keep imports clean.

## Frontend UX Rules

### Skeletons and Loading States

- Authenticated-area pages that fetch server data, stream content, or have meaningful loading latency should include a `loading.tsx` with a skeleton that mirrors the real layout hierarchy (same blocks/grids, spacing, and border-radius as the final layout). Very small static pages may skip it.
- Use or create a `Skeleton` component in your UI library following your design system. Avoid generic spinners for page-level loading states.
- Skeletons must be lightweight (no real graphics or data logic), respect layout spacing/typography, and not introduce excessive shimmer.
- Deferred modules loaded via `next/dynamic` must include inline `loading:` callbacks that render shape-accurate skeletons matching the real component's container.

### Mobile UX

- **Touch targets**: minimum 44x44px for any interactive element. Apply `min-h-11 min-w-11` on mobile, reset with `md:h-10 md:w-10` on desktop. For elements with smaller visual size (checkboxes, switches), use invisible padding to expand the hit area without changing the visual.
- **Surfaces**: mobile always uses `Drawer` (bottom sheet). Desktop can use `Dialog` or `Sheet`. Implement a `ResponsiveSurface` primitive for your project that handles mobile/desktop branching internally with consistent header/body/footer layout.
- **Z-index scale**: bottom nav `z-40`, FAB `z-30`, sticky CTA `z-10`, toasts `z-50`.
- **Microcopy**: no emojis in toasts, titles, or system messages. Follow a "Professional, Welcoming, and Direct" tone.
- **Fixed elements**: never stack more than 2 fixed elements on mobile footer. Reserve `pb-24` on main content to compensate for bottom nav.
- **Responsive rendering optimization**: use a nullable mobile hook that returns `undefined` during SSR (avoiding hidden DOM bloat from `md:hidden`), then `true/false` after hydration.

### Toast and Feedback System

- Use a single centralized feedback module (e.g., wrapping sonner). Never import toast directly in components.
- The feedback module exposes a narrow public API: `showSuccess`, `showQuickSuccess`, `showError`, `showWarning`, `showInfo`, `showLoading`, `dismissToast`.
- Error sanitization uses an allowlist approach: never leak raw technical messages to users. Check against a blocklist of technical indicators (Error types, URLs, HTTP codes, library names). Unrecognized messages get a generic localized fallback string.
- Provider mounts only a single `<Toaster />` instance.

### Form Builder IA (Form tab at `/trips/[tripId]/form`)

- Layout: right sidebar (4 categories: Texto/Escolha/Dados/Contato) + canvas (5 locked fixed fields on top, N custom fields below, archived section at bottom).
- Field state: collapsed (preview) ↔ expanded (inline editor). At most 1 expanded.
- Add: click sidebar type → adds at end; drag from sidebar → drops at specific position.
- Reorder: drag from any point of a custom card; fixed cards are not draggable.
- Save: debounced auto-save (~400ms). "Done" only collapses.
- Mobile (< 768px): Drawer for sidebar, bottom sheet for editor.
- Visual: dotted background, warm palette, Manrope — same as the rest of the app.

This is the locked Tally-style IA. Do not regress to the Sheet-based add pattern.

## Authenticated App Composition

> **Status:** Locked since cycle 2 (2026-06-12). The primitives are shipped in
> `src/components/layouts/page-header.tsx`, `src/components/ui/panel-action-link.tsx`,
> `src/components/ui/empty-state.tsx`, and `src/components/trips/trip-summary.tsx`.

The authenticated app (`/dashboard`, `/trips`, and the rest of the
authenticated surface area) must follow the composition rules in
`docs/design.md`. The primitives and rules below are the source of truth
when adding or refactoring authenticated screens.

- Authenticated pages must use `PageHeader` for the title, description, and
  primary actions. Do not hand-roll a page header in a screen.
- Panel header links must use `PanelActionLink`. Do not render a raw
  `Link` or `<a>` in a `Panel` action slot.
- Empty states must use `EmptyState`. Do not use emoji in authenticated
  product UI; use icons from the existing library.
- Authenticated UI must not use `href="#"`. If an action is not
  implemented, render a disabled affordance or remove the link entirely.
- If a page has an empty list with a primary CTA, the page `PageHeader`
  must omit the duplicate primary CTA (set `hidePrimaryAction`). The empty
  state owns the CTA. **Status:** the `hidePrimaryAction` prop ships with
  the `PageHeader` primitive in Task 2.
- The same product entity must share the same visual component across
  screens. For trips, use `TripSummary` with a `variant` prop
  (`dashboard-row` | `list-row` | `mobile-card`); do not create parallel
  per-screen components.
- Entity summaries must accept a view model, not raw domain rows. Each
  route adapts its domain shape to the view model in a dedicated adapter
  before passing it to the component. View-model adapters for entity
  components live next to the visual component (e.g.
  `src/components/trips/trip-summary-adapters.ts`), not in the domain layer.

## Security & Performance

### Security

- **Zod validation**: always chain `.max()` before `.regex()` on string schemas to fail fast on oversized inputs and prevent ReDoS. Enforce `.max()` on all `z.string()` and `z.array()` fields, even optional ones.
- **Server actions**: catch blocks must return static, localized error strings. Never send `error.message` to the client. Log raw errors server-side only.
- **Error boundaries**: in production, send only `error.digest` (hash) to analytics. Never log stack traces client-side in production.
- **Content Security Policy**: implement via middleware (single source of truth, not `next.config`). Include all security headers (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy). Resolve external origins from env vars at runtime.
- **Row Level Security**: enable RLS on all tables. Use owner-scoped policies with `USING` and `WITH CHECK` clauses. Revoke `EXECUTE` from `PUBLIC` on functions, grant specific roles.
- **Service role client**: first line must be `import "server-only"` to prevent client-side bundling. Use lazy initialization (Proxy-based singleton).
- **Open redirect prevention**: block absolute URLs, protocol-relative URLs, collapse consecutive slashes, validate final path is within app-area prefixes.
- **URL validation**: use `.url().refine()` with protocol whitelisting (only `http:` and `https:`) for any URL fields.
- **Rate limiting**: fail-safe design — production blocks if rate limit service is unavailable; development allows through. Pre-configure named limit presets.

### Performance

- **Map/Set over nested loops**: in hot paths, large collections, or measured slow code, replace `Array.find()` inside loops with `Map`/`Set` lookups for O(N+M) instead of O(N*M). Keep simpler array code when collections are small and clarity is better.
- **Single-pass algorithms**: in hot paths or large collections, replace repeated `.filter().length` passes with a single pass. Do not trade obvious readable code for cleverness without a real performance reason.
- **String-based date comparison**: for guaranteed ISO-8601 dates in tight loops, prefer `.substring(0, 10)` string comparison instead of repeated `parseISO()` calls. Do not use this shortcut when the input format is uncertain.
- **Lazy loading**: use `next/dynamic` for below-fold or heavy modules (e.g., chart libraries). Each loading skeleton must replicate the exact container shape to prevent layout shift.
- **Lazy dialog loading**: load heavy dialogs on first open with dynamic import, keep mounted after first render for closing animations: `(isOpen || hasOpened) && <Dialog>`.
- **Debounced search inputs**: wrap search state in `useDebounce` before passing to data-fetching hooks.
- **Scroll throttling**: use `requestAnimationFrame` with `{ passive: true }` for scroll handlers.

### Production Build Optimization

- For larger apps or builds slowed by tests/specs/mocks/scripts, use a separate `tsconfig.build.json` that excludes non-production files. Small apps may keep a single `tsconfig.json` if the build remains clear and fast.
- Keep barrel exports (`index.ts`) lean — avoid re-exporting server actions through domain barrel files.

### Runtime Configuration

- Use boot-time JavaScript injection for environment-dependent config (Supabase URLs, analytics host). An API route returns `window.__CONFIG__={...}` as a JavaScript snippet with XSS-safe JSON sanitization. The browser client reads from `window` first, falls back to `process.env` (SSR), then empty strings.
- This enables a single deployment artifact across environments without rebuilds.

### Middleware

- Middleware handles three concerns in order: domain-based routing, auth guard (cookie-based session refresh on protected paths), and security headers on every response path.
- All env vars read at module level as `process.env.NEXT_PUBLIC_*` (available on Edge Runtime). No async cookie store needed.
- The matcher excludes static assets.

## Hosting: Guara Cloud

- Treat the project as a containerized web app deployed on Guara Cloud, with deploy via GitHub or Docker, automatic HTTPS, and default subdomain in the format `servico-projeto.guaracloud.com`.
- For Next.js/Node:
  - Set `engines.node` to `20.x` in `package.json` to match CI.
  - Keep `build` and `start` scripts. Guara Cloud Buildpack relies on `start` for server-side Node applications.
  - The application must listen on `process.env.PORT`, with local fallback to `3000`.
  - **Do not set `--max-old-space-size`** (via `NODE_OPTIONS`, the `start` script, or otherwise) to "cap" memory. Node 20 is cgroup-aware and already derives the heap limit from the container's memory limit; an explicit cap *above* that auto-default relaxes GC and **raises** steady-state RSS (incident: PR #28 took idle RSS ~99MB → ~197MB with a 448MB cap). Only set a cap if it is measured to be *below* the auto-derived default, and record the measurement.
- Build:
  - Prefer Buildpack until there is a concrete need for a custom Dockerfile.
  - If a Dockerfile is added, optimize layer cache, include a `.dockerignore`, use a lightweight runtime image, and avoid long-lived secrets as build args.
  - In monorepos, configure the Guara Cloud service root directory and ensure the Dockerfile/build context live under that root.
- Environment variables:
  - Keep secrets in the Guara Cloud dashboard or CLI, never in the repository.
  - Mark variables as build-time only when the build actually needs them, using the dashboard Build checkbox or `guara env set KEY=value --build`.
  - Runtime variables stay runtime by default. Do not expose secrets as build args unless there is no safer option.
- CI/CD:
  - Store `GUARA_API_KEY` as a CI secret.
  - In CI, run `guara deploy` with explicit `--project` and `--service`; do not depend on `.guara.json`.
  - Use `--json` for automation that parses CLI output.
- Observability:
  - After deploy, validate health/deployment status, build logs, application logs, and CPU/memory metrics in the dashboard or CLI.
  - Account for plan limits when planning releases: build minutes, log retention, CPU/memory, replicas, and number of services.

## Testing Guidelines

- Framework: Vitest + Testing Library (`@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/user-event`).
- Coverage provider: `@vitest/coverage-v8`. Config in `vitest.config.mts`; setup in `vitest.setup.ts` (mocks `ResizeObserver`, `matchMedia`, `IntersectionObserver`, sets placeholder Supabase env vars).
- Place specs close to the code (`__tests__/` subdirectories or sibling `.test.ts(x)` files).
- Cover critical flows: auth, redirects, forms, public pages.
- Test types to include:
  - **Domain/business logic**: pure unit tests with no mocks.
  - **Server actions**: mock Supabase client and auth boundary to verify correct forwarding.
  - **API routes**: integration tests covering HTTP status codes with mocked infrastructure.
  - **React components**: rendering + interaction tests with mocked hooks and actions.
  - **Accessibility**: dedicated `.a11y.test.tsx` files verifying ARIA attributes, focus states, and screen reader labels.
  - **Security**: regression tests for schema validation, open redirect prevention, RLS, server action safety.
  - **Skeleton/loading states**: verify skeleton structure matches real layout.
- Test setup: auto-cleanup, clear mocks, mock browser APIs (ResizeObserver, matchMedia), set placeholder env vars.
- Coverage scope: includes `src/**/*.{ts,tsx}` and excludes `src/components/ui/**` (shadcn primitives, vendor-style), `src/**/*.test.{ts,tsx}`, `src/**/__tests__/**`, `src/**/index.ts`, and Next/TS config files. Thresholds (`lines/statements/functions ≥ 75%`, `branches ≥ 70%`) are enforced on `main` via `npm run test:coverage`, not on every PR.
- Before PR: run `npm run check` and `npm run build`. Run `npm run test:coverage` when you change a large surface area or before risky merges so `main` does not fail the coverage gate.

## Commit & Pull Request Guidelines

- Commits short and imperative with conventional prefixes: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`, `perf:`.
- Prefer atomic commits: one logical change per commit. Never mix refactor, feature, and fix in the same commit.
- PRs must include objective, test steps, screenshots for visual changes, and links to issues/tickets.
- Rebase before requesting review. Remove `console.log` and unused imports.
- Squash merge implied.

### Recommended Automation Roles

Consider using specialized automated agents for continuous quality improvement:

- **Security scanner**: identifies and fixes vulnerabilities (input validation, ReDoS, open redirects, information exposure).
- **Performance optimizer**: identifies algorithmic bottlenecks and replaces them with more efficient approaches.
- **Accessibility/UX enhancer**: improves accessibility attributes, mobile UX, form interactions, focus states, and keyboard navigation.
- **Refactoring agent**: handles large-scale structural changes and architectural cleanup.

Each automated agent works in isolated git worktrees and submits PRs that go through the same review process. Document learnings in project wiki or shared journal.

### Definition of Done for Refactors

- The PR has a single architectural objective and does not mix refactor with feature/fix.
- New product code imports point to `@/domains/*`, not legacy shims in `@/lib/*`.
- Legacy shims remain until all consumers are migrated.
- Tests cover any moved helper that carries business logic.
- `npm run lint`, `npm run test`, and `npm run build` all pass (`test:coverage` when the change is large or before merge to `main`).
- No changes to schema, env vars, generated types, RLS, microcopy, or design are included in the refactor.

## Database Migrations

- **Every migration must be committed to the repository before being executed against the database.** This ensures:
  - All migrations are version-controlled and reviewable.
  - Rollback is always possible from the repository.
  - Team members can apply migrations in order.
- Workflow:
  1. Create migration: `supabase migration new <name>`
  2. Write the SQL in the generated file under `supabase/migrations/`
  3. Commit the migration file to git: `git add supabase/migrations/ && git commit -m "feat: add <name> migration"`
  4. Only then apply: `supabase db push` or `supabase migration up`
- Never run `supabase db push` with uncommitted migrations.

## Security & Configuration

- Never version `.env`. Use `.env.example` as reference.
- Supabase: keep `NEXT_PUBLIC_SUPABASE_*` correct and update redirect URLs when changing domains.
- Domains: align middleware/Vercel config with the app/marketing domain and verify DNS/SSL.

## Documentation Lifecycle

Every artifact has a lifecycle phase and a fixed location. Agents must
read `docs/INDEX.md` first, then follow the location for the current task.
Never invent new locations; if one is missing, extend `docs/INDEX.md`.
Maintain this section and `AGENTS.md` updated with new rules discovered
during development.

### Phase 1 — Discovery

- For small bug fixes, refactors, or behavior tweaks: skip Phases 2–3,
  go directly to TDD in a worktree (per `using-git-worktrees`). Document
  intent only in the commit message and PR body.
- For new features, components, or behavior changes: continue.

### Phase 2 — Brainstorm (skill: `brainstorming`)

- **Location:** `docs/superpowers/specs/<YYYY-MM-DD>-<slug>-design.md`
- **Header:** `**Status:** Draft (post-brainstorming, pre-plan)` →
  flip to `Locked` after `grill-me` convergence.
- One spec per feature. If the feature ships across multiple PRs, keep
  one spec and reference it from each plan.

### Phase 3 — Plan (skill: `writing-plans`)

- **Location:** `feature-work/<cycle>/plan.md` only — never under `docs/`.
- **Journal:** append execution decisions to `feature-work/<cycle>/work.md`
  as you go (non-obvious choices, dead-ends, scope cuts). Not a changelog.
- **Reviews / critiques** produced during the cycle
  (`thermonuclear-*.md`, dogfood, handoff) stay co-located in
  `feature-work/<cycle>/` until archive.
- `CURRENT.md` at the repo root points non-worktree agents at the active
  cycle. When idle, it must say so explicitly and must **not** point at
  shipped work. Format when active:

  ```
  cycle: <name>
  branch: <branch>
  spec: docs/superpowers/specs/<date>-<slug>-design.md
  plan: feature-work/<cycle>/plan.md
  work: feature-work/<cycle>/work.md
  status: <one-line status>
  ```

- **Single active cycle.** `feature-work/` contains only the cycle named
  in `CURRENT.md`, or is empty when idle. Do not accumulate parallel
  shipped-but-unarchived cycle folders.

### Phase 4 — Execute (skills: `test-driven-development`, `verification-before-completion`)

- TDD red → green → refactor per task. Each task ends with green tests,
  clean lint, clean type-check, and a conventional-prefix commit.
- One logical change per commit. Never mix refactor + feature + fix.

### Phase 5 — Archive (mandatory on PR merge)

When the PR merges, archive in the **same PR** or an immediate follow-up
commit titled `docs: archive <cycle>`. Leaving shipped artifacts in
`feature-work/` or active specs is a documentation bug.

1. `git mv docs/superpowers/specs/<date>-<slug>-design.md docs/superpowers/specs/archive/`
2. `git mv feature-work/<cycle>/* docs/archive/<cycle>/` (plan, work,
   dogfood-*, thermonuclear-*, critiques, handoffs — the whole tree)
3. Update `CURRENT.md` (idle template, or point to the next cycle).
4. Add/refresh the archive bullet in `docs/INDEX.md`.
5. `git worktree remove .worktrees/<cycle>` and `git worktree prune` when
   a worktree was used.

Archived documents are read-only history. Never edit them.

### Forbidden locations

- `docs/dogfood/`, `docs/current/`, `docs/plans/`, `docs/superpowers/plans/`
  — never create these. Plans live only at `feature-work/<cycle>/plan.md`.
  Dogfood reports live only at `feature-work/<cycle>/dogfood-<date>.md`
  (active) or `docs/archive/<cycle>/` (after merge).
- Do not mirror plans under `docs/` "for discoverability". `CURRENT.md` +
  `docs/INDEX.md` are the navigation surface.

### Dogfood (manual QA) — two-tier

The split avoids both accumulation and lost evidence.

**Tier 1 — Scratch (ephemeral, gitignored).** Use `agent-browser` or the
manual capture script to record transient artifacts:

- `.dogfood/auth-state.json` — session cookie (already gitignored).
- `.dogfood/sessions/<slug>/screenshots/` — visual captures.
- `.dogfood/credentials.env` — local-only test credentials (gitignored).

Never commit anything from `.dogfood/`. Never reference it from a plan
or PR description (the path is local-only).

**Tier 2 — Report (persistent, committed).** A single markdown file per
dogfood session, co-located with the cycle:

- **Active:** `feature-work/<cycle>/dogfood-<YYYY-MM-DD>.md` (worktree).
- **Archived:** `docs/archive/<cycle>/dogfood-<YYYY-MM-DD>.md`.

The report has at minimum: PR/branch under review, scope of flows
exercised, pass/fail per check (with severity for fails), bugs found
(link to issue or follow-up plan, never fixed inline), and screenshot
paths under `.dogfood/sessions/<slug>/screenshots/`.

There is no top-level `docs/dogfood/` folder. If you find yourself
creating one, you are about to accumulate cruft — stop and use Tier 2.

### Special cases

- **Audits** (one-off design/code reviews): `docs/audits/<date>-<slug>.md`.
  Imutável. If the audit produces follow-up work, that work goes through
  Phases 1–5 and the audit doc is referenced from the plan.
- **Ad-hoc investigations** (no PR follows): `feature-work/<cycle>/notes.md`
  inside the worktree. Deleted with the worktree.
- **ADRs** (architecture decision records): `docs/adr/` (system-wide)
  or `src/domains/<domain>/docs/adr/` (domain-specific). Immutable once
  accepted; supersede, never edit. See `docs/adr/README.md` for format.
- **Domain glossaries** (`CONTEXT.md`): living documents, one per
  domain at `src/domains/<domain>/CONTEXT.md`. NOT part of the docs
  lifecycle — they are glossaries, updated inline as terms are resolved.
  See `CONTEXT-MAP.md` at repo root for the full list.
- **Handoff docs**: `feature-work/<cycle>/handoff-<date>.md`. Scratch
  space for crossing sessions; archives with the cycle.
- **Research**: `feature-work/<cycle>/research-<slug>.md` (when in a
  cycle) or `docs/research/<slug>.md` (general). Archives with the
  cycle if cycle-scoped.

### Map

| Artifact              | Active location                                  | After merge                          |
| --------------------- | ------------------------------------------------ | ------------------------------------ |
| Design spec           | `docs/superpowers/specs/<date>-<slug>-design.md` | `docs/superpowers/specs/archive/`     |
| Implementation plan   | `feature-work/<cycle>/plan.md` (worktree)        | `docs/archive/<cycle>/plan.md`       |
| Execution journal     | `feature-work/<cycle>/work.md` (worktree)        | `docs/archive/<cycle>/work.md`       |
| Dogfood report        | `feature-work/<cycle>/dogfood-<date>.md`         | `docs/archive/<cycle>/dogfood-<date>.md` |
| `.dogfood/` scratch   | local-only, gitignored                           | (deleted with `rm -rf .dogfood`)     |
| Active cycle pointer  | `CURRENT.md` (root)                              | idle template, or next cycle         |
| Audit                 | `docs/audits/<date>-<slug>.md`                   | (immutable)                          |
| Design source-of-truth| `docs/design.md`, `docs/design-motion-spec.md`   | (always canonical)                   |
| ADR                   | `docs/adr/` or `src/domains/<d>/docs/adr/`       | (immutable; supersede, never edit)   |
| Domain glossary       | `src/domains/<domain>/CONTEXT.md`                | (living; always canonical)           |
| Context map           | `CONTEXT-MAP.md` (root)                          | (living; always canonical)           |
| Handoff               | `feature-work/<cycle>/handoff-<date>.md`         | `docs/archive/<cycle>/handoff-<date>.md` |
| Research (cycle)      | `feature-work/<cycle>/research-<slug>.md`        | `docs/archive/<cycle>/research-<slug>.md` |
| Research (general)    | `docs/research/<slug>.md`                        | (stays until stale)                  |

## Anti-Patterns: What NOT to Do

### Next.js

- `useEffect` for data fetching → Server Components or React Query
- `fetch` without `cache` option → ISR/CSR distinction
- Mixing `'use server'` and `'use client'` in same file → Separate files
- `next/image` without size props → Always specify dimensions
- `dangerouslySetInnerHTML` without sanitization → XSS risk
- Repeated prop drilling across ownership boundaries → Context, Zustand, URL state, or a narrower component boundary
- Dynamic imports without `loading:` callbacks → Layout shift
- Using `<a>` instead of `<Link>` → Full page reload

### Supabase/Backend

- `supabase.auth.getSession()` in client components → Middleware + cookies
- Direct `supabase` client in components → Repository layer in domain
- `.then()` chains for async data → async/await
- Not handling loading/error states → Throw + error boundaries
- Skipping Zod validation on form data → Always validate
- Exposing service role key to client → server-only
- Not enabling RLS on tables → Security vulnerability
- Not using `.max()` before `.regex()` in Zod → ReDoS risk

### React/TypeScript

- `any` type usage → Explicit types or `unknown`
- Unchecked `as` casts → Discriminated unions
- Mutating state directly → Immer or functional updates
- `console.log` in production → Proper logging library
- Inline styles → Tailwind or CSS modules
- Default exports without named export → Named exports
- Missing `key` prop in lists → Reconciliation issues
- Creating bundles of props with `useMemo`/`useCallback` prematurely → Profile first

### Testing

- Testing implementation details → Test behavior/user flows
- No coverage for critical paths → Cover auth, forms, redirects
- Mocking everything → Real infra for critical tests
- `sleep` in tests → `waitFor` from Testing Library
- Not cleaning up mocks between tests → Test pollution
