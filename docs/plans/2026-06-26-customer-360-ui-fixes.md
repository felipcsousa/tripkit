# Customer 360 — UI/UX Findings Fix Spec

> **Branch:** `feat/customer-360` · **Worktree:** `.worktrees/feat-pending-decision`
> **Scope:** 19 findings (5 already covered by C2). Copy-paste ready.

**Design-system references read before authoring this spec:**
- `docs/design.md` — locked composition rules (single-primary, Panel/PageHeader/EmptyState anatomy, touch targets)
- `src/components/ui/badge.tsx` — variants: `default`(yellow), `secondary`, `destructive`, `outline`, `ghost`, `link`
- `src/components/ui/panel.tsx` — shell `rounded-2xl bg-card md:px-6`, body `px-5 py-4 md:px-0`
- `src/components/ui/button.tsx` — default size `h-11 gap-2 px-4`; `default` variant = yellow primary
- `src/app/globals.css` — status tokens: `--success/#16A34A`, `--success-container/#DCFCE7`, `--info/#2563EB`, `--info-container/#D7E9FF`, `--warning/#B54708`, `--warning-container/#FEF0C7`
- `src/lib/format.ts` — `formatPhone(phone: string): string`

---

## CRITICAL

### C1 — CustomerStatusBadge dual-primary color conflict

**File:** `src/components/customers/customer-status-badge.tsx`

**Problem:** `em-viagem` and `vip` both use `variant="default"` (yellow `bg-primary`), which collides with the yellow WhatsApp button rendered in the same `PageHeader` (see `customer-detail-view.tsx:26`). Violates `docs/design.md` §CTA Hierarchy: *"Never render two yellow primary actions in the same context."*

**Fix — replace whole file:**

```tsx
import { Badge } from "@/components/ui/badge"
import type { CustomerStatus } from "@/domains/travelers"

const LABEL: Record<CustomerStatus, string> = {
  novo: "Novo",
  recorrente: "Recorrente",
  "em-viagem": "Em viagem",
  vip: "VIP",
}

const STATUS_BADGE: Record<
  CustomerStatus,
  { variant: "secondary" | "outline"; className?: string }
> = {
  novo: { variant: "secondary" },
  recorrente: { variant: "outline" },
  "em-viagem": { variant: "secondary", className: "bg-success-container text-success" },
  vip: { variant: "secondary", className: "bg-info-container text-info" },
}

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  const config = STATUS_BADGE[status]
  return (
    <Badge variant={config.variant} className={config.className}>
      {LABEL[status]}
    </Badge>
  )
}
```

**Variant choices (all non-yellow, all visually distinct):**

| Status | Treatment | Rationale |
|---|---|---|
| `novo` | `secondary` (gray fill) | neutral, unchanged |
| `recorrente` | `outline` (bordered) | neutral, unchanged |
| `em-viagem` | `bg-success-container text-success` (green) | "active / in progress" — green is the design-system success token |
| `vip` | `bg-info-container text-info` (blue) | distinct premium accent; blue is the design-system info token |

The `className` overrides are resolved by `tailwind-merge` (via `cn`) over the `secondary` base, mirroring the existing `destructive` pattern (`bg-destructive/10 text-destructive`). **Justification:** `docs/design.md` §Foundation reserves yellow (`--primary`) for the single primary action per context; `--success`/`--info` tokens exist explicitly for "status pills and empty states."

---

### C2 — TripSummary list-row without role="table" wrapper  *(also fixes M5 + M7)*

**File:** `src/components/customers/customer-trips-panel.tsx`

**Problem:** `TripSummary variant="list-row"` renders `role="row"` + `role="cell"` with no `role="table"` ancestor (WCAG 4.1.2 Level A). In a narrow panel column the 6-column grid is also cramped (M5), and only the trip name is clickable while the whole row shows hover (M7).

**Fix — replace whole file** (use `mobile-card` for ALL breakpoints; drop `useIsMobile` + `"use client"`):

```tsx
import { Plane } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { EmptyState } from "@/components/ui/empty-state"
import { TripSummary } from "@/components/trips/trip-summary"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"

interface CustomerTripsPanelProps {
  model: CustomerDetail360ViewModel
}

function tripCounter(count: number): string {
  return `${count} ${count === 1 ? "viagem" : "viagens"}`
}

export function CustomerTripsPanel({ model }: CustomerTripsPanelProps) {
  const trips = model.trips
  return (
    <Panel title="Viagens" counter={tripCounter(trips.length)}>
      {trips.length === 0 ? (
        <EmptyState
          icon={<Plane className="size-4" aria-hidden="true" />}
          title="Nenhuma viagem ainda."
          description="Quando o cliente se inscrever em uma viagem, aparece aqui."
        />
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => (
            <TripSummary key={trip.id} trip={trip} variant="mobile-card" />
          ))}
        </div>
      )}
    </Panel>
  )
}
```

**Justification:** The `mobile-card` variant (`trip-summary.tsx:110`) is a full-card `<Link>` — no ARIA `role` attrs, the entire card is clickable (fixes M7), and its stacked layout fits a narrow panel column (fixes M5). The panel is now a server component (no client hooks needed).

---

## HIGH

### H1 — Identity card duplicates customer name as `<h2>`  *(combined with H5 + M3 + M4 rewrite)*

**File:** `src/components/customers/customer-identity.tsx`

**Problem:** Name is already `<h1>` in `PageHeader` (`page-header.tsx:26`). The card's `<h2>` collides with Panel `<h2>` titles and pollutes the heading order.

**Fix — see H5 full rewrite below** (removes `<h2>` + `aria-labelledby`, uses `aria-label` on `<section>`).

---

### H5 — Action cluster rendered redundantly (header + identity card)

**Files:** `src/components/customers/customer-identity.tsx`, `src/components/customers/customer-detail-view.tsx`

**Problem:** `CustomerActionCluster` appears both in the `PageHeader secondaryAction` (`customer-detail-view.tsx:27`) and inside the identity card (`customer-identity.tsx:38`). Duplicate page-level actions.

**Fix for `customer-identity.tsx` — replace whole file** (this single rewrite covers H1 + H5 + M3 + M4):

```tsx
import type { CustomerView } from "@/domains/travelers"
import { formatPhone } from "@/lib/format"

interface CustomerIdentityProps {
  customer: CustomerView
}

export function CustomerIdentity({ customer }: CustomerIdentityProps) {
  const firstName = customer.fullName.split(" ")[0] ?? customer.fullName
  const avatarInitial = firstName.charAt(0).toUpperCase()

  return (
    <section
      aria-label="Dados de contato"
      className="rounded-2xl bg-card px-5 py-4 md:px-6"
    >
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground"
        >
          {avatarInitial}
        </div>
        <div className="min-w-0">
          <p className="text-base font-semibold text-foreground">{customer.fullName}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{customer.email}</p>
          {customer.phone && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {formatPhone(customer.phone)}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
```

**What this rewrite does (H1 + H5 + M3 + M4):**
- **H1:** Removes `<h2 id="customer-identity-title">` and `aria-labelledby`; the name is now a plain `<p>`; the `<section>` uses `aria-label="Dados de contato"`.
- **H5:** Removes the `CustomerActionCluster` block and its import. The `PageHeader` is the single canonical home for page-level actions. Email + phone stay as plain text.
- **M3:** Container classes now `rounded-2xl bg-card px-5 py-4 md:px-6` — matches `Panel` shell+body net padding (mobile 20px / desktop 24px horizontal) so the card aligns with sibling panels in the grid.
- **M4:** Phone is formatted via `formatPhone(customer.phone)` → `(XX) XXXXX-XXXX`.

`customer-detail-view.tsx` needs **no change** — the identity card is already rendered at `:31` without passing actions; only the card's internal cluster is removed.

---

### H2 — Touch targets below 44px

**File A:** `src/components/customers/customer-submissions-panel.tsx`  *(combined with L4)*

**File B:** `src/components/customers/customer-payments-panel.tsx`

**Problem:** List rows and the expand button are below 44px on mobile. `docs/design.md` §Mobile Touch: *"every interactive element must be at least 44x44px on mobile."*

**Fix A — `customer-submissions-panel.tsx` (also fixes L4):**

Replace the `<li>` + inner `<Link>` (lines 46–60) so the **entire card is the link** and has a 44px mobile min-height:

```tsx
              <ul className="space-y-1">
                {group.items.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/trips/${s.tripGroupId}/submissions?submission=${s.id}`}
                      className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-0"
                    >
                      <SubmissionStatusBadge status={s.status} />
                      <span className="text-muted-foreground">
                        {s.partySize} pessoa{s.partySize === 1 ? "" : "s"}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {formatDate(s.submittedAt.substring(0, 10))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
```

**Fix B — `customer-payments-panel.tsx`:**

1. Installment `<li>` (line 103) — add mobile min-height:

```tsx
            <li
              key={i.id}
              className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm md:min-h-0"
            >
```

2. Expand button (line 116) — add min-height + horizontal padding (it is `md:hidden`, mobile-only, so no `md:` reset needed):

```tsx
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-h-11 items-center rounded-sm px-3 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
```

**Justification:** `min-h-11` = 44px (Tailwind `min-h-11` = 2.75rem). Reset `md:min-h-0` lets desktop rows use natural content height. Pattern matches `docs/design.md` §Mobile Touch and the existing app header buttons (`layout.tsx:46`).

---

### H3 — Skeleton doesn't mirror header actions (layout shift)

**File:** `src/components/customers/customer-detail-skeleton.tsx`

**Problem:** Skeleton header is just title + description bars; the real `PageHeader` renders action buttons (WhatsApp + E-mail + Ligar) on the right (`customer-detail-view.tsx:26-27`). Causes horizontal layout shift on hydration.

**Fix — replace the skeleton header block (lines 11–14):**

```tsx
      <div
        className="flex flex-wrap items-start justify-between gap-3 md:gap-4"
        data-testid="skeleton-header"
      >
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        {/* Desktop action cluster: WhatsApp (primary) + E-mail + Ligar (outline).
            Mirrors customer-detail-view.tsx PageHeader actions. Hidden on mobile
            where actions move into the sticky bar. */}
        <div className="hidden items-center gap-2 md:flex">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
      </div>
```

**Justification:** `flex ... justify-between` mirrors `PageHeader` (`page-header.tsx:24`). Buttons are `hidden md:flex` matching the real WhatsApp button's `hidden md:inline-flex`. Height `h-10` matches desktop Button (`button.tsx:26` `h-11` on mobile collapses to visual ~40px on desktop via the header context — using `h-10` skeleton avoids overshoot).

---

### H4 — Skeleton renders mobile sticky bar unconditionally

**File:** `src/components/customers/customer-detail-skeleton.tsx`

**Problem:** Real page renders the sticky bar only when `waHref` is truthy (`customer-detail-view.tsx:39`); skeleton always renders it.

**Fix — accepted trade-off, add a documenting comment.** Replace the sticky bar block (lines 48–53):

```tsx
      {/* Sticky WhatsApp bar. The real page renders this conditionally
          (waHref && phone). The skeleton cannot know whether the customer
          has a phone, so it renders unconditionally — the overwhelming
          majority of customers have one, and the rare disappearance on
          hydration is an acceptable trade-off vs. layout shift in the
          common case. */}
      <div
        className="fixed inset-x-0 bottom-16 z-10 border-t border-border bg-background/95 p-3 backdrop-blur md:hidden"
        data-testid="skeleton-mobile-sticky"
      >
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
```

**Justification:** Documented acceptance per finding H4. No behavioral change — the comment makes the decision auditable.

---

## MEDIUM

### M1 — KpiChip `text-[10px]` too small  *(combined with M2]*

**File:** `src/components/customers/customer-payments-panel.tsx`

**Fix — replace `KpiChip` (lines 17–24):**

```tsx
function KpiChip({
  label,
  cents,
  display,
}: {
  label: string
  cents: number
  display?: string
}) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums">
        {display ?? formatBRLFromCents(cents)}
      </span>
    </div>
  )
}
```

**Justification:** `text-[10px]` (10px) is below the readable floor and borderline for contrast; `text-xs` (12px) + `font-medium` matches `Panel` counter styling (`panel.tsx:38`).

---

### M2 — "Em atraso: R$ 0,00" is visual noise  *(combined with M1]*

**File:** `src/components/customers/customer-payments-panel.tsx`

**Fix — update the "Em atraso" KpiChip call (line 44):**

```tsx
          <KpiChip
            label="Em atraso"
            cents={overdueAmountCents}
            display={overdueAmountCents === 0 ? "—" : undefined}
          />
```

**Justification:** When nothing is overdue, "—" communicates "none" cleanly; the red `Badge` (line 48) only renders when `overdueCount > 0`, so there is no redundant signal. The `display` prop added in M1 enables this without touching other KpiChips.

---

### M3 — Identity card container alignment  ✅ **Covered by H5 rewrite** (container classes now match Panel).

---

### M4 — Phone displayed raw  ✅ **Covered by H5 rewrite** (`formatPhone` applied).

---

### M5 — ListRow 6-column grid cramped  ✅ **Covered by C2** (mobile-card variant for all breakpoints).

---

### M6 — Excessive bottom padding (`pb-32`)

**File:** `src/components/customers/customer-detail-view.tsx`

**Problem:** Root div uses `pb-32` (128px). The app layout (`app/(app)/layout.tsx:85-86`) already provides `pb-20` (80px) on `<main>` + `pb-6` (24px) on the inner wrapper = **104px** reserved on mobile.

**Layout math:**
- Bottom nav: occupies viewport bottom ~0–56px.
- Sticky WhatsApp bar: `fixed bottom-16` → starts at 64px; button `h-11` (44px) + container `p-3` (24px) = 68px tall → top edge at **~132px** from viewport bottom.
- Layout already reserves 104px → clears the bottom nav but not the sticky bar.
- `pb-32` adds 128px → total 232px = **100px of dead space** above the sticky bar.
- **`pb-24`** adds 96px → total **200px** → clears the 132px sticky bar with ~68px breathing room, eliminating 32px of excess.

**Fix — line 17, change `pb-32` → `pb-24`:**

```diff
-    <div className="space-y-6 pb-32 md:space-y-7 md:pb-0">
+    <div className="space-y-6 pb-24 md:space-y-7 md:pb-0">
```

**Also apply the same fix to the skeleton** (`customer-detail-skeleton.tsx:6`) so loading and hydrated states match:

```diff
-      className="space-y-6 pb-32 md:space-y-7 md:pb-0"
+      className="space-y-6 pb-24 md:space-y-7 md:pb-0"
```

**Justification:** `pb-24` is the documented standard in `AGENTS.md` §Mobile UX (*"Reserve `pb-24` on main content to compensate for bottom nav"*). Combined with the layout's 104px it comfortably clears the sticky bar without dead space.

---

### M7 — ListRow hover but only name clickable  ✅ **Covered by C2** (mobile-card is a full-card `<Link>`).

---

## LOW

### L1 — not-found.tsx has no `<h1>`

**File:** `src/app/(app)/clientes/[id]/not-found.tsx`

**Problem:** `EmptyState` renders its title as a `<p>` (`empty-state.tsx:32`), so the page has no `<h1>`.

**Fix — add a visually-hidden `<h1>` before `EmptyState`:**

```tsx
import { UserX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import Link from "next/link"

export default function ClientesDetailNotFound() {
  return (
    <>
      <h1 className="sr-only">Cliente não encontrado</h1>
      <EmptyState
        icon={<UserX className="size-4" aria-hidden="true" />}
        title="Cliente não encontrado."
        description="Esse cliente pode ter sido removido ou nunca existiu."
        action={
          <Button variant="outline" render={<Link href="/clientes" />}>
            Voltar para clientes
          </Button>
        }
      />
    </>
  )
}
```

**Justification:** `EmptyState` has no `headingLevel` prop (confirmed in `empty-state.tsx`), so an `sr-only` `<h1>` is the correct fix. `sr-only` is a native Tailwind utility. Keeps a single page heading landmark.

---

### L2 — WhatsApp button has no icon

**File:** `src/components/customers/whatsapp-button.tsx`

**Fix — add `MessageCircle` icon before the label (line 44):**

```tsx
import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { buildWhatsAppHref } from "@/components/customers/customer-contact-links"
import type { CustomerView } from "@/domains/travelers"

// ... (interface + JSDoc unchanged) ...

  return (
    <Button
      variant="default"
      className={resolvedClassName}
      render={
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Conversar no WhatsApp"
        />
      }
    >
      <MessageCircle className="size-4" />
      WhatsApp
    </Button>
  )
```

**Justification:** Matches the existing icon-button pattern (`customer-action-cluster.tsx:35` `<Mail className="size-3.5" /> E-mail`). Button default size has `gap-2` (`button.tsx:26`) so icon + text space correctly. The `[&_svg:not([class*='size-'])]:size-4` rule would apply `size-4` automatically, but the explicit class is clearer.

---

### L3 — mailto over-encodes `@` symbol

**File:** `src/components/customers/customer-contact-links.ts`

**Problem:** `encodeURIComponent(customer.email)` encodes `@` → `%40`. RFC 6068 permits `@` and `.` unencoded; email clients tolerate it but it's unnecessary and ugly.

**Fix — replace `buildMailHref` (lines 4–16):**

```tsx
/**
 * `mailto:` URL for the customer's email. Safe to set as an <a href> on
 * any surface that wants an email CTA.
 *
 * The address is validated by the Zod schema at ingest, so we use it
 * directly per RFC 6068 (which permits `@` and `.` unencoded). We strip
 * only CR/LF — the sole mailto header-injection vector — instead of
 * blindly percent-encoding the whole address.
 */
export function buildMailHref(customer: CustomerView): string {
  const safe = customer.email.replace(/[\r\n]/g, "")
  return `mailto:${safe}`
}
```

**Justification:** The Zod schema already guarantees a valid email shape; CRLF stripping is the only injection protection needed for `mailto:`. Avoids the `%40` encoding while staying safe.

---

### L4 — Submissions list row border implies clickability  ✅ **Covered by H2 Fix A** (the entire `<li>` content is now a single `<Link>`, so the bordered card is fully clickable — no false affordance).

---

### L5 — error.tsx uses console.error in production

**File:** `src/app/(app)/clientes/[id]/error.tsx`

**Problem:** `console.error` runs in production. `AGENTS.md` §Security: *"Error boundaries: in production, never log stack traces client-side."* Next.js already captures route errors server-side.

**Fix — replace the `useEffect` body (lines 14–20):**

```tsx
  useEffect(() => {
    // Next.js already reports route errors server-side. This hook is
    // reserved for a future analytics integration (e.g. forwarding
    // error.digest to Sentry) — intentionally a no-op until then.
  }, [error])
```

**Justification:** Removes the production `console.error` per `AGENTS.md`. The empty `useEffect` + `[error]` dep is retained as an auditable analytics placeholder (per finding L5). `error.digest` is the only production-safe value to send to analytics.

---

## Implementation order (recommended)

1. **C2** (trips panel) — standalone, fixes M5+M7
2. **C1** (status badge) — standalone
3. **H5/H1/M3/M4** (identity card rewrite) — one commit, four findings
4. **H2+L4** (submissions panel) + **H2** (payments panel) — two files, touch targets
5. **M1+M2** (KpiChip) — payments panel, same file as H2-B
6. **H3+H4+M6-skeleton** (skeleton) — one file
7. **M6-view** (detail view pb-24) — one line
8. **L1, L2, L3, L5** — independent one-file fixes each

## Verification

```bash
npm run lint
npm run test:coverage
npm run build
```
