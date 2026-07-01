# TripKit Initial Scaffold & Dashboard Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Scaffold the TripKit Next.js application, install/authenticate Supabase and Guara Cloud CLIs, add migration rule to AGENTS.md, and implement a dashboard with mock data and protected routes.

**Architecture:** Next.js App Router with TypeScript, Tailwind CSS, and shadcn/ui. Authenticated area under `app/(app)/*` with middleware-based route protection. Dashboard uses local mock data — no backend calls yet.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, Supabase CLI, Guara Cloud CLI

---

### Task 1: Initialize Next.js project

**Files:**
- Create: entire project scaffold via `create-next-app`

**Step 1: Create Next.js app**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Choose defaults when prompted. This scaffolds the base project in the current directory.

**Step 2: Verify project starts**

Run: `npm run dev`
Expected: Next.js dev server starts on port 3000

**Step 3: Commit**

```bash
git init
git add .
git commit -m "chore: initialize Next.js project with TypeScript and Tailwind"
```

---

### Task 2: Initialize shadcn/ui

**Files:**
- Create: `components.json`
- Create: `src/components/ui/*` (primitives as needed)

**Step 1: Initialize shadcn/ui**

Run:
```bash
npx shadcn@latest init
```

When prompted:
- Style: New York
- Base color: Slate
- CSS variables: yes

**Step 2: Add required primitives**

Run:
```bash
npx shadcn@latest add button card table badge avatar progress separator sheet dropdown-menu tooltip
```

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add .
git commit -m "chore: initialize shadcn/ui and add base primitives"
```

---

### Task 3: Install and authenticate Supabase CLI

**Files:**
- No project files changed (CLI tool installation)

**Step 1: Install Supabase CLI**

Run:
```bash
brew install supabase/tap/supabase
```

**Step 2: Verify installation**

Run: `supabase --version`
Expected: Version printed

**Step 3: Authenticate**

Run:
```bash
supabase login
```

Follow browser-based auth flow. This step is interactive and requires user action.

**Step 4: Initialize Supabase in the project**

Run:
```bash
supabase init
```

This creates a `supabase/` directory with `config.toml`.

**Step 5: Commit**

```bash
git add supabase/
git commit -m "chore: initialize Supabase local config"
```

---

### Task 4: Install and authenticate Guara Cloud CLI

**Files:**
- No project files changed (CLI tool installation)

**Step 1: Install Guara Cloud CLI**

Run:
```bash
npm install -g @guaracloud/cli
```

**Step 2: Verify installation**

Run: `guara --version`
Expected: Version printed

**Step 3: Authenticate**

Run:
```bash
guara auth login
```

Follow the auth flow. This step is interactive and requires user action.

---

### Task 5: Add migration rule to AGENTS.md

**Files:**
- Modify: `AGENTS.md`

**Step 1: Add migration rule**

Add the following section to AGENTS.md after the "Security & Configuration" section:

```markdown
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
```

**Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs: add migration rule to AGENTS.md"
```

---

### Task 6: Create project directory structure

**Files:**
- Create: `src/domains/` (empty, with `.gitkeep`)
- Create: `src/integrations/supabase/` (empty, with `.gitkeep`)
- Create: `src/assets/` (empty, with `.gitkeep`)
- Create: `src/components/layouts/`

**Step 1: Create directories**

```bash
mkdir -p src/domains src/integrations/supabase src/assets src/components/layouts
touch src/domains/.gitkeep src/integrations/supabase/.gitkeep src/assets/.gitkeep
```

**Step 2: Commit**

```bash
git add .
git commit -m "chore: create project directory structure"
```

---

### Task 7: Create mock data for dashboard

**Files:**
- Create: `src/lib/mock-data.ts`

**Step 1: Create mock data file**

```typescript
export type GroupStatus = "budget" | "confirmed" | "preparing" | "traveling" | "completed"
export type PaymentStatus = "paid" | "pending" | "overdue" | "partial"

export interface MockGroup {
  id: string
  name: string
  destination: string
  departureDate: string
  returnDate: string
  travelers: number
  maxTravelers: number
  status: GroupStatus
  revenue: number
  targetRevenue: number
}

export interface MockPayment {
  id: string
  clientName: string
  group: string
  amount: number
  dueDate: string
  status: PaymentStatus
}

export interface MockMetrics {
  activeGroups: number
  totalTravelers: number
  monthlyRevenue: number
  averageTicket: number
}

export const mockMetrics: MockMetrics = {
  activeGroups: 12,
  totalTravelers: 187,
  monthlyRevenue: 284500,
  averageTicket: 1520,
}

export const mockGroups: MockGroup[] = [
  {
    id: "1",
    name: "Nordeste Cultural",
    destination: "Salvador, BA",
    departureDate: "2026-07-15",
    returnDate: "2026-07-22",
    travelers: 28,
    maxTravelers: 35,
    status: "confirmed",
    revenue: 42000,
    targetRevenue: 52500,
  },
  {
    id: "2",
    name: "Serra Gaúcha",
    destination: "Gramado, RS",
    departureDate: "2026-08-05",
    returnDate: "2026-08-10",
    travelers: 18,
    maxTravelers: 25,
    status: "preparing",
    revenue: 27000,
    targetRevenue: 37500,
  },
  {
    id: "3",
    name: "Litoral Paulista",
    destination: "Ubatuba, SP",
    departureDate: "2026-06-20",
    returnDate: "2026-06-25",
    travelers: 32,
    maxTravelers: 30,
    status: "traveling",
    revenue: 38400,
    targetRevenue: 36000,
  },
  {
    id: "4",
    name: "Chapada Diamantina",
    destination: "Lençóis, BA",
    departureDate: "2026-09-10",
    returnDate: "2026-09-16",
    travelers: 5,
    maxTravelers: 20,
    status: "budget",
    revenue: 5000,
    targetRevenue: 20000,
  },
  {
    id: "5",
    name: "Bonito MS",
    destination: "Bonito, MS",
    departureDate: "2026-06-01",
    returnDate: "2026-06-05",
    travelers: 22,
    maxTravelers: 22,
    status: "completed",
    revenue: 33000,
    targetRevenue: 33000,
  },
  {
    id: "6",
    name: "Canyon Itaimbezinho",
    destination: "Cambará do Sul, RS",
    departureDate: "2026-10-01",
    returnDate: "2026-10-04",
    travelers: 8,
    maxTravelers: 15,
    status: "budget",
    revenue: 9600,
    targetRevenue: 18000,
  },
]

export const mockPayments: MockPayment[] = [
  { id: "1", clientName: "Maria Silva", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-07-01", status: "paid" },
  { id: "2", clientName: "João Santos", group: "Serra Gaúcha", amount: 1500, dueDate: "2026-07-15", status: "pending" },
  { id: "3", clientName: "Ana Oliveira", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-06-20", status: "paid" },
  { id: "4", clientName: "Carlos Pereira", group: "Litoral Paulista", amount: 1200, dueDate: "2026-06-10", status: "overdue" },
  { id: "5", clientName: "Lucia Ferreira", group: "Bonito MS", amount: 1500, dueDate: "2026-05-25", status: "paid" },
  { id: "6", clientName: "Pedro Costa", group: "Serra Gaúcha", amount: 1500, dueDate: "2026-07-20", status: "partial" },
  { id: "7", clientName: "Fernanda Lima", group: "Chapada Diamantina", amount: 1000, dueDate: "2026-08-15", status: "pending" },
  { id: "8", clientName: "Ricardo Almeida", group: "Nordeste Cultural", amount: 1500, dueDate: "2026-07-05", status: "paid" },
]

export const pipelineStages = [
  { label: "Orcamento", key: "budget" as GroupStatus, count: 2 },
  { label: "Confirmado", key: "confirmed" as GroupStatus, count: 3 },
  { label: "Em preparacao", key: "preparing" as GroupStatus, count: 3 },
  { label: "Em viagem", key: "traveling" as GroupStatus, count: 2 },
  { label: "Concluído", key: "completed" as GroupStatus, count: 2 },
]

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}
```

**Step 2: Commit**

```bash
git add src/lib/mock-data.ts
git commit -m "feat: add dashboard mock data"
```

---

### Task 8: Create Sidebar layout component

**Files:**
- Create: `src/components/layouts/sidebar.tsx`
- Modify: `app/(app)/layout.tsx`

**Step 1: Create Sidebar component**

A client component with navigation links, logo area, and user avatar placeholder. Uses `next/link` and `next/navigation` for active state. Navigation items: Dashboard, Grupos, Clientes, Recebimentos, Configuracoes.

**Step 2: Create authenticated layout**

The `(app)/layout.tsx` wraps children with the Sidebar layout. Uses a responsive layout: sidebar fixed on desktop, sheet/drawer on mobile.

**Step 3: Verify dev server**

Run: `npm run dev`
Expected: Layout renders without errors

**Step 4: Commit**

```bash
git add src/components/layouts/ app/\(app\)/layout.tsx
git commit -m "feat: add sidebar layout for authenticated area"
```

---

### Task 9: Create Dashboard page with mock data

**Files:**
- Create: `app/(app)/dashboard/page.tsx`
- Create: `src/components/dashboard/metric-cards.tsx`
- Create: `src/components/dashboard/groups-table.tsx`
- Create: `src/components/dashboard/pipeline.tsx`
- Create: `src/components/dashboard/payments-table.tsx`

**Step 1: Create MetricCards component**

Displays 4 cards: active groups, total travelers, monthly revenue, average ticket. Each card shows the value with a label and an icon placeholder.

**Step 2: Create GroupsTable component**

Table showing active groups with columns: name, destination, dates, travelers/max, status badge, revenue with progress bar.

**Step 3: Create Pipeline component**

Visual pipeline showing 5 stages with counts. Uses colored badges and a horizontal flow layout.

**Step 4: Create PaymentsTable component**

Table showing recent payments with columns: client, group, amount, due date, status badge.

**Step 5: Create Dashboard page**

Assembles all components with proper spacing. Top bar with month selector and "Criar viagem" button.

**Step 6: Verify dev server renders dashboard**

Run: `npm run dev`
Expected: Dashboard renders at `/dashboard` with all mock data visible

**Step 7: Commit**

```bash
git add src/components/dashboard/ app/\(app\)/dashboard/
git commit -m "feat: implement dashboard with mock data"
```

---

### Task 10: Create empty protected route pages

**Files:**
- Create: `app/(app)/grupos/page.tsx`
- Create: `app/(app)/clientes/page.tsx`
- Create: `app/(app)/recebimentos/page.tsx`
- Create: `app/(app)/configuracoes/page.tsx`

**Step 1: Create empty placeholder pages**

Each page is a simple Server Component with a heading and a placeholder message:
- `/grupos` — "Grupos"
- `/clientes` — "Clientes"
- `/recebimentos` — "Recebimentos"
- `/configuracoes` — "Configuracoes"

All inherit the `(app)` layout with sidebar.

**Step 2: Verify navigation**

Run: `npm run dev`
Expected: Sidebar links navigate to each page, all render without errors

**Step 3: Commit**

```bash
git add app/\(app\)/grupos/ app/\(app\)/clientes/ app/\(app\)/recebimentos/ app/\(app\)/configuracoes/
git commit -m "feat: add empty protected route pages"
```

---

### Task 11: Create auth route placeholder and redirect root

**Files:**
- Create: `app/(auth)/login/page.tsx`
- Modify: `app/page.tsx`

**Step 1: Create login placeholder page**

Simple page with "Login" heading and placeholder content. Will be replaced with real Supabase Auth later.

**Step 2: Update root page to redirect**

Update `app/page.tsx` to redirect to `/dashboard` (temporary — will check auth later).

**Step 3: Commit**

```bash
git add app/\(auth\)/ app/page.tsx
git commit -m "feat: add login placeholder and root redirect"
```

---

### Task 12: Implement middleware for route protection

**Files:**
- Create: `src/middleware.ts` (or `middleware.ts` at root depending on Next.js version)

**Step 1: Create middleware**

Middleware that:
1. Checks for an auth cookie on `/(app)/*` routes
2. Redirects to `/login` if no cookie found
3. Skips static assets and `/login` route itself
4. Adds security headers (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy)

For now the auth check is a placeholder (checks for a `tripkit-auth` cookie) ready to be wired to Supabase Auth later.

**Step 2: Verify route protection**

Run: `npm run dev`
Expected: Navigating to `/dashboard` without the cookie redirects to `/login`

**Step 3: Commit**

```bash
git add src/middleware.ts
git commit -m "feat: add middleware with route protection and security headers"
```

---

### Task 13: Configure environment variables

**Files:**
- Create: `.env.example`
- Create: `.env.local` (gitignored)

**Step 1: Create .env.example**

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

**Step 2: Create .env.local with empty values**

Same as `.env.example` but in `.env.local` (already gitignored by Next.js).

**Step 3: Commit**

```bash
git add .env.example
git commit -m "chore: add environment variable template"
```

---

### Task 14: Final verification

**Step 1: Run lint**

Run: `npm run lint`
Expected: No errors

**Step 2: Run build**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Manual smoke test**

Run: `npm run dev`
- Verify `/` redirects to `/dashboard` (or `/login` if no auth cookie)
- Verify sidebar navigation works
- Verify dashboard renders with mock data
- Verify all protected routes render with sidebar

**Step 4: Final commit if any fixes needed**

```bash
git add .
git commit -m "fix: address lint/build issues from final verification"
```
