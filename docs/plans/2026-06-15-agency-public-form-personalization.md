# Agency Public Form Personalization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Allow agency owners/admins to personalize their public form page (`/f/[agencySlug]/[tripSlug]`) with logo, accent color (with auto contrast), and custom messages for success/closed/deadline states.

**Architecture:** New `agencies` domain with Zod schemas, repositories, services, and server actions. Branding stored as JSONB blob in `agencies.public_branding`. Storage bucket `agency-logos` with RLS for owner/admin. CSS custom properties injected at the public route wrapper, applied via conditional Tailwind classes. Shared `PublicFormHeader` component extracted from inline layout code.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Zod 4, Supabase (Postgres + Storage), shadcn/ui, Tailwind v4, Vitest 4 + @testing-library/react + vitest-axe.

**Spec:** `docs/superpowers/specs/2026-06-15-agency-public-form-personalization-design.md`

**Worktree:** `/Users/felipesousa/Projetos/tripkit/.worktrees/agency-public-form-personalization`

---

## Conventions

- **TDD discipline**: write the test first, watch it fail, write minimal code to pass, commit. Repeat.
- **Atomic commits**: one logical change per commit. Conventional prefixes (`feat:`, `test:`, `chore:`, `refactor:`, `docs:`).
- **Never commit `console.log`** or unused imports.
- **Run `npm run lint`** before each commit. Fix any new errors.
- **Server-only files** start with `import "server-only"`.
- **Zod discipline**: `.max()` BEFORE `.regex()` on every `z.string()` (ReDoS defense).
- **`revalidatePath` is NOT used** in this feature — public route is dynamic.
- **Test command**: `npm run test` (single run). Watch: `npm run test:watch`.
- **Migration workflow**: commit migration file BEFORE running `supabase db push`.

---

## Phase 1: Database migration & Storage bucket

**Goal:** Add `public_branding` column to `agencies`, create `agency-logos` bucket with RLS policies, generate TypeScript types.

### Task 1.1: Create migration file

**Files:**
- Create: `supabase/migrations/{timestamp}_add_agencies_public_branding_and_storage_bucket.sql`

**Step 1: Generate migration file**

Run from worktree root:
```bash
supabase migration new add_agencies_public_branding_and_storage_bucket
```

Expected: file created at `supabase/migrations/<timestamp>_add_agencies_public_branding_and_storage_bucket.sql`.

**Step 2: Write the migration SQL**

Replace file contents with:

```sql
-- Add public_branding JSONB column to agencies
alter table public.agencies
  add column if not exists public_branding jsonb not null default '{}'::jsonb;

-- Create agency-logos bucket (public read, 500KB, png/jpeg/webp only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-logos',
  'agency-logos',
  true,
  524288,
  array['image/png', 'image/jpeg', 'image/webp']
) on conflict (id) do nothing;

-- RLS: anon can read any logo (public form is anonymous)
create policy "agency_logos_read_anon"
  on storage.objects for select
  to anon
  using (bucket_id = 'agency-logos');

-- RLS: authenticated can read any logo (settings page preview)
create policy "agency_logos_read_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'agency-logos');

-- RLS: owner/admin can INSERT in their agency's folder
create policy "agency_logos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] in (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
    )
  );

-- RLS: owner/admin can UPDATE in their agency's folder
create policy "agency_logos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] in (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
    )
  );

-- RLS: owner/admin can DELETE in their agency's folder
create policy "agency_logos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1] in (
      select am.agency_id::text
      from public.agency_members am
      where am.user_id = auth.uid()
        and am.role in ('owner', 'admin')
    )
  );
```

**Step 3: Commit migration file (BEFORE applying)**

```bash
git add supabase/migrations/
git commit -m "feat: add agencies.public_branding column and agency-logos storage bucket"
```

### Task 1.2: Apply migration and regenerate types

**Step 1: Apply migration to local Supabase**

```bash
supabase db push
```

Expected: migration applies without errors. Verify with:
```bash
supabase db dump --schema public --table agencies | grep public_branding
```

**Step 2: Regenerate TypeScript types**

```bash
supabase gen types typescript --local > src/integrations/supabase/database.types.ts
```

(If `database.types.ts` is a new file, also update `src/integrations/supabase/types.ts` to import/re-export it. If types are inlined elsewhere, follow the existing pattern.)

**Step 3: Verify type for `public_branding` exists**

Run:
```bash
grep -A 2 "public_branding" src/integrations/supabase/database.types.ts
```

Expected: shows `public_branding: Json` (or `Jsonb`) under the `agencies` table type.

**Step 4: Commit types**

```bash
git add src/integrations/supabase/
git commit -m "chore: regenerate supabase types with public_branding column"
```

---

## Phase 2: Pure utilities (TDD-friendly, no dependencies)

**Goal:** Testable building blocks before any DB/UI work.

### Task 2.1: `computeAccentForeground` pure function

**Files:**
- Create: `src/domains/agencies/services/contrast.ts`
- Test: `src/domains/agencies/services/__tests__/contrast.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/services/__tests__/contrast.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { computeAccentForeground } from "../contrast"

describe("computeAccentForeground", () => {
  it("returns white (#FFFFFF) for dark backgrounds", () => {
    expect(computeAccentForeground("#000000")).toBe("#FFFFFF")
    expect(computeAccentForeground("#1A1A1A")).toBe("#FFFFFF")
    expect(computeAccentForeground("#0F2A44")).toBe("#FFFFFF") // dark blue
    expect(computeAccentForeground("#5B0F0F")).toBe("#FFFFFF") // dark red
  })

  it("returns off-black (#1A1A1A) for light backgrounds", () => {
    expect(computeAccentForeground("#FFFFFF")).toBe("#1A1A1A")
    expect(computeAccentForeground("#FFCC24")).toBe("#1A1A1A") // tripkit yellow
    expect(computeAccentForeground("#FCFAF4")).toBe("#1A1A1A") // tripkit bg
    expect(computeAccentForeground("#16A34A")).toBe("#1A1A1A") // medium green
  })

  it("handles edge cases around luma 0.5", () => {
    // #808080 = gray, luma ~0.18 → white
    expect(computeAccentForeground("#808080")).toBe("#FFFFFF")
    // #C0C0C0 = light gray, luma ~0.45 → white (close to threshold)
    // #E0E0E0 = lighter, luma ~0.66 → black
    expect(computeAccentForeground("#E0E0E0")).toBe("#1A1A1A")
  })

  it("is case-insensitive on input hex", () => {
    expect(computeAccentForeground("#ffcc24")).toBe("#1A1A1A")
    expect(computeAccentForeground("#FFCC24")).toBe("#1A1A1A")
  })

  it("always returns uppercase output", () => {
    expect(computeAccentForeground("#000000")).toMatch(/^#[0-9A-F]{6}$/)
    expect(computeAccentForeground("#FFFFFF")).toMatch(/^#[0-9A-F]{6}$/)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/services/__tests__/contrast.test.ts
```

Expected: FAIL with "Cannot find module '../contrast'".

**Step 3: Write minimal implementation**

Create `src/domains/agencies/services/contrast.ts`:

```ts
/**
 * Computes a contrasting foreground color (either #FFFFFF or #1A1A1A)
 * for a given background hex color, using WCAG relative luminance.
 *
 * Returns white if the background luminance is below 0.5, else off-black.
 * The off-black (#1A1A1A) matches the tripkit warm palette.
 */
export function computeAccentForeground(bg: `#${string}`): `#${string}` {
  const hex = bg.slice(1).toUpperCase()
  const r = parseInt(hex.slice(0, 2), 16) / 255
  const g = parseInt(hex.slice(2, 4), 16) / 255
  const b = parseInt(hex.slice(4, 6), 16) / 255

  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)

  const R = linearize(r)
  const G = linearize(g)
  const B = linearize(b)

  const luminance = 0.2126 * R + 0.7152 * G + 0.0722 * B

  return luminance < 0.5 ? "#FFFFFF" : "#1A1A1A"
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/services/__tests__/contrast.test.ts
```

Expected: PASS (all 5 tests).

**Step 5: Commit**

```bash
git add src/domains/agencies/services/contrast.ts src/domains/agencies/services/__tests__/contrast.test.ts
git commit -m "feat(agencies): add computeAccentForeground pure function"
```

### Task 2.2: Zod branding schemas

**Files:**
- Create: `src/domains/agencies/schemas/branding.ts`
- Test: `src/domains/agencies/schemas/__tests__/branding.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/schemas/__tests__/branding.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import {
  hexColorSchema,
  accentSchema,
  logoSchema,
  messagesSchema,
  publicBrandingSchema,
} from "../branding"

describe("hexColorSchema", () => {
  it("accepts valid #RRGGBB", () => {
    expect(hexColorSchema.safeParse("#FFCC24").success).toBe(true)
    expect(hexColorSchema.safeParse("#000000").success).toBe(true)
    expect(hexColorSchema.safeParse("#ffcc24").success).toBe(true) // lowercase ok
  })

  it("rejects invalid hex", () => {
    expect(hexColorSchema.safeParse("FFCC24").success).toBe(false) // missing #
    expect(hexColorSchema.safeParse("#FFC").success).toBe(false) // too short
    expect(hexColorSchema.safeParse("#FFCC24FF").success).toBe(false) // alpha
    expect(hexColorSchema.safeParse("#GGCC24").success).toBe(false) // non-hex chars
    expect(hexColorSchema.safeParse("red").success).toBe(false)
    expect(hexColorSchema.safeParse("rgb(255,0,0)").success).toBe(false)
  })

  it("rejects oversized inputs (ReDoS defense)", () => {
    expect(hexColorSchema.safeParse("#" + "F".repeat(100)).success).toBe(false)
  })
})

describe("accentSchema", () => {
  it("accepts valid accent pair", () => {
    const r = accentSchema.safeParse({ bg: "#FFCC24", fg: "#1A1A1A" })
    expect(r.success).toBe(true)
  })

  it("rejects partial accent", () => {
    expect(accentSchema.safeParse({ bg: "#FFCC24" }).success).toBe(false)
  })
})

describe("logoSchema", () => {
  it("accepts logo with storagePath (uploaded)", () => {
    const r = logoSchema.safeParse({
      value: "https://example.supabase.co/storage/v1/object/public/agency-logos/abc/logo-123.png",
      storagePath: "abc/logo-123.png",
    })
    expect(r.success).toBe(true)
  })

  it("accepts logo with null storagePath (external URL)", () => {
    const r = logoSchema.safeParse({
      value: "https://example.com/logo.png",
      storagePath: null,
    })
    expect(r.success).toBe(true)
  })

  it("rejects non-http protocols", () => {
    expect(
      logoSchema.safeParse({
        value: "javascript:alert(1)",
        storagePath: null,
      }).success
    ).toBe(false)
  })

  it("rejects oversized URLs", () => {
    expect(
      logoSchema.safeParse({
        value: "https://example.com/" + "a".repeat(3000),
        storagePath: null,
      }).success
    ).toBe(false)
  })
})

describe("messagesSchema", () => {
  it("accepts null in any field", () => {
    const r = messagesSchema.safeParse({
      success: null,
      closed: null,
      deadline_passed: null,
    })
    expect(r.success).toBe(true)
  })

  it("accepts string up to 280 chars", () => {
    const r = messagesSchema.safeParse({
      success: "a".repeat(280),
      closed: null,
      deadline_passed: null,
    })
    expect(r.success).toBe(true)
  })

  it("rejects string over 280 chars", () => {
    expect(
      messagesSchema.safeParse({
        success: "a".repeat(281),
        closed: null,
        deadline_passed: null,
      }).success
    ).toBe(false)
  })
})

describe("publicBrandingSchema", () => {
  it("accepts empty object (default)", () => {
    expect(publicBrandingSchema.safeParse({}).success).toBe(true)
  })

  it("accepts full branding", () => {
    const r = publicBrandingSchema.safeParse({
      logo: { value: "https://example.com/l.png", storagePath: null },
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: { success: "Obrigado!", closed: null, deadline_passed: null },
    })
    expect(r.success).toBe(true)
  })

  it("accepts partial branding", () => {
    expect(publicBrandingSchema.safeParse({ accent: null }).success).toBe(true)
    expect(
      publicBrandingSchema.safeParse({ logo: null, accent: null, copy: null })
        .success
    ).toBe(true)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/schemas/__tests__/branding.test.ts
```

Expected: FAIL with "Cannot find module '../branding'".

**Step 3: Write minimal implementation**

Create `src/domains/agencies/schemas/branding.ts`:

```ts
import { z } from "zod"

export const hexColorSchema = z
  .string()
  .max(7)
  .regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida. Use o formato #RRGGBB.")

export const accentSchema = z.object({
  bg: hexColorSchema,
  fg: hexColorSchema,
})

export const logoSchema = z.object({
  value: z
    .string()
    .max(2000)
    .url()
    .refine(
      (url) => url.startsWith("http://") || url.startsWith("https://"),
      "Use um link http ou https."
    ),
  storagePath: z.string().max(500).nullable(),
})

export const messagesSchema = z.object({
  success: z.string().max(280).nullable(),
  closed: z.string().max(280).nullable(),
  deadline_passed: z.string().max(280).nullable(),
})

export const publicBrandingSchema = z.object({
  logo: logoSchema.nullable(),
  accent: accentSchema.nullable(),
  copy: messagesSchema.nullable(),
})

export type Accent = z.infer<typeof accentSchema>
export type Logo = z.infer<typeof logoSchema>
export type Messages = z.infer<typeof messagesSchema>
export type PublicBranding = z.infer<typeof publicBrandingSchema>
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/schemas/__tests__/branding.test.ts
```

Expected: PASS (all tests).

**Step 5: Commit**

```bash
git add src/domains/agencies/schemas/
git commit -m "feat(agencies): add Zod branding schemas"
```

### Task 2.3: Lean domain `index.ts`

**Files:**
- Create: `src/domains/agencies/index.ts`
- Create: `src/domains/agencies/types.ts`

**Step 1: Create `types.ts`**

```ts
// src/domains/agencies/types.ts
// Client-safe types. No server-only modules.

export type {
  Accent,
  Logo,
  Messages,
  PublicBranding,
} from "./schemas/branding"
```

**Step 2: Create `index.ts` (lean barrel)**

```ts
// src/domains/agencies/index.ts
// Public surface: schemas, types, pure helpers.
// Server actions: import from "@/domains/agencies/actions".
// Repositories: never import directly from outside the domain.

export {
  hexColorSchema,
  accentSchema,
  logoSchema,
  messagesSchema,
  publicBrandingSchema,
} from "./schemas/branding"

export type {
  Accent,
  Logo,
  Messages,
  PublicBranding,
} from "./schemas/branding"

export { computeAccentForeground } from "./services/contrast"
```

**Step 3: Verify it builds**

```bash
npm run lint
```

Expected: PASS (no unused imports, no errors).

**Step 4: Commit**

```bash
git add src/domains/agencies/index.ts src/domains/agencies/types.ts
git commit -m "feat(agencies): add lean domain barrel and client-safe types"
```

---

## Phase 3: Auth helper `requireAgencyAdminRole()`

**Goal:** New helper in `_shared/current-agency.ts` for server-side admin role enforcement.

### Task 3.1: Add helper and tests

**Files:**
- Modify: `src/domains/_shared/current-agency.ts`
- Test: `src/domains/_shared/__tests__/current-agency.test.ts`

**Step 1: Read current state**

Read `src/domains/_shared/current-agency.ts` to understand the existing pattern (uses `auth.getClaims()`, queries `agency_members`).

**Step 2: Write the failing test**

Create `src/domains/_shared/__tests__/current-agency.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const getClaimsMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))
vi.mock("@/integrations/supabase/auth", () => ({
  getClaims: () => getClaimsMock(),
}))

import { requireAgencyAdminRole, AgencyRoleError } from "../current-agency"

describe("requireAgencyAdminRole", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getClaimsMock.mockResolvedValue({ sub: "user-1" })
  })

  it("returns agencyId when user is owner", async () => {
    createClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-1", role: "owner" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).resolves.toBe("agency-1")
  })

  it("returns agencyId when user is admin", async () => {
    createClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-2", role: "admin" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).resolves.toBe("agency-2")
  })

  it("throws AgencyRoleError when user is member", async () => {
    createClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { agency_id: "agency-3", role: "member" },
              }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).rejects.toBeInstanceOf(AgencyRoleError)
  })

  it("throws AgencyRoleError when user has no membership", async () => {
    createClientMock.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: null }),
          }),
        }),
      }),
    })

    await expect(requireAgencyAdminRole()).rejects.toBeInstanceOf(AgencyRoleError)
  })
})
```

**Step 3: Run test to verify it fails**

```bash
npm run test -- src/domains/_shared/__tests__/current-agency.test.ts
```

Expected: FAIL ("requireAgencyAdminRole is not exported").

**Step 4: Add helper to `current-agency.ts`**

Append to `src/domains/_shared/current-agency.ts`:

```ts
export class AgencyRoleError extends Error {
  constructor() {
    super("Sem permissão para editar a identidade visual.")
    this.name = "AgencyRoleError"
  }
}

/**
 * Returns the agencyId if the current user is owner or admin of an agency.
 * Throws AgencyRoleError otherwise. Also throws if user is not authenticated
 * or has no agency membership.
 *
 * Use this as the first call in any server action that mutates
 * agency-scoped data restricted to owner/admin.
 *
 * RLS continues to be the backstop defense.
 */
export async function requireAgencyAdminRole(): Promise<string> {
  const userId = await getCurrentUserId()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) {
    console.error("[requireAgencyAdminRole] supabase error", error)
    throw new AgencyRoleError()
  }

  if (!data || !["owner", "admin"].includes(data.role)) {
    throw new AgencyRoleError()
  }

  return data.agency_id
}
```

Add `createClient` import at top of file (if not already imported). Check current imports — likely needs `import { createClient } from "@/integrations/supabase/server"`.

**Step 5: Run test to verify it passes**

```bash
npm run test -- src/domains/_shared/__tests__/current-agency.test.ts
```

Expected: PASS (4 tests).

**Step 6: Commit**

```bash
git add src/domains/_shared/current-agency.ts src/domains/_shared/__tests__/
git commit -m "feat(_shared): add requireAgencyAdminRole helper"
```

---

## Phase 4: Agencies domain (repos, services, actions)

**Goal:** Full domain implementation with RLS-aware queries and Storage operations.

### Task 4.1: Repository — read/write `public_branding`

**Files:**
- Create: `src/domains/agencies/repositories/agencies.ts`
- Test: `src/domains/agencies/repositories/__tests__/agencies.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/repositories/__tests__/agencies.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  selectAgencyBranding,
  updateAgencyPublicBranding,
} from "../agencies"

describe("agencies repository", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("selectAgencyBranding", () => {
    it("returns parsed branding when row exists", async () => {
      createClientMock.mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    id: "agency-1",
                    public_branding: {
                      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
                    },
                  },
                }),
            }),
          }),
        }),
      })

      const result = await selectAgencyBranding("agency-1")
      expect(result).toEqual({
        id: "agency-1",
        public_branding: {
          accent: { bg: "#FFCC24", fg: "#1A1A1A" },
        },
      })
    })

    it("returns null when row does not exist", async () => {
      createClientMock.mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: null }),
            }),
          }),
        }),
      })

      const result = await selectAgencyBranding("missing")
      expect(result).toBeNull()
    })
  })

  describe("updateAgencyPublicBranding", () => {
    it("updates public_branding for given agency", async () => {
      const updateChain = {
        eq: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
      }

      createClientMock.mockReturnValue({
        from: () => ({
          update: (data: unknown) => {
            updateChain.__data = data
            return updateChain
            },
        }),
      })

      await updateAgencyPublicBranding("agency-1", {
        accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      })

      expect(updateChain.eq).toHaveBeenCalledWith("id", "agency-1")
    })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/repositories/__tests__/agencies.test.ts
```

Expected: FAIL.

**Step 3: Implement repository**

Create `src/domains/agencies/repositories/agencies.ts`:

```ts
import "server-only"

import { createClient } from "@/integrations/supabase/server"
import type { PublicBranding } from "../schemas/branding"

export type AgencyBrandingRow = {
  id: string
  public_branding: PublicBranding | Record<string, never>
}

export async function selectAgencyBranding(
  agencyId: string
): Promise<AgencyBrandingRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("agencies")
    .select("id, public_branding")
    .eq("id", agencyId)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

export async function updateAgencyPublicBranding(
  agencyId: string,
  branding: PublicBranding
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("agencies")
    .update({ public_branding: branding })
    .eq("id", agencyId)

  if (error) {
    throw error
  }
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/repositories/__tests__/agencies.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/agencies/repositories/
git commit -m "feat(agencies): add branding repository"
```

### Task 4.2: Storage service — upload/delete logo

**Files:**
- Create: `src/domains/agencies/services/storage.ts`
- Test: `src/domains/agencies/services/__tests__/storage.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/services/__tests__/storage.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  uploadAgencyLogo,
  deleteAgencyLogo,
  validateLogoFile,
  buildLogoPath,
} from "../storage"

describe("validateLogoFile", () => {
  it("accepts PNG under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.png", {
      type: "image/png",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("accepts JPEG under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.jpg", {
      type: "image/jpeg",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("accepts WEBP under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.webp", {
      type: "image/webp",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("rejects SVG", () => {
    const file = new File([new Uint8Array(1000)], "logo.svg", {
      type: "image/svg+xml",
    })
    expect(validateLogoFile(file)).toEqual({
      ok: false,
      error: "Tipo de arquivo não permitido.",
    })
  })

  it("rejects file over 500KB", () => {
    const oversized = new Uint8Array(524289) // 500KB + 1
    const file = new File([oversized], "logo.png", { type: "image/png" })
    expect(validateLogoFile(file)).toEqual({
      ok: false,
      error: "Arquivo excede 500 KB.",
    })
  })
})

describe("buildLogoPath", () => {
  it("builds path with agencyId and timestamp", () => {
    const path = buildLogoPath("agency-1", "png")
    expect(path).toMatch(/^agency-1\/logo-\d+\.png$/)
  })
})

describe("uploadAgencyLogo", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns url and storagePath on success", async () => {
    const uploadMock = vi.fn().mockResolvedValue({ data: { path: "agency-1/logo-x.png" }, error: null })
    const getPublicUrlMock = vi.fn().mockReturnValue({
      data: { publicUrl: "https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo-x.png" },
    })

    createClientMock.mockReturnValue({
      storage: {
        from: () => ({
          upload: uploadMock,
          getPublicUrl: getPublicUrlMock,
        }),
      },
    })

    const file = new File([new Uint8Array(1000)], "logo.png", {
      type: "image/png",
    })

    const result = await uploadAgencyLogo("agency-1", file)
    expect(result).toEqual({
      ok: true,
      url: "https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo-x.png",
      storagePath: "agency-1/logo-x.png",
    })
  })

  it("returns validation error for SVG without calling supabase", async () => {
    const file = new File([new Uint8Array(1000)], "logo.svg", {
      type: "image/svg+xml",
    })

    const result = await uploadAgencyLogo("agency-1", file)
    expect(result.ok).toBe(false)
    expect(createClientMock).not.toHaveBeenCalled()
  })
})

describe("deleteAgencyLogo", () => {
  it("deletes by storage path", async () => {
    const removeMock = vi.fn().mockResolvedValue({ data: null, error: null })

    createClientMock.mockReturnValue({
      storage: {
        from: () => ({
          remove: removeMock,
        }),
      },
    })

    const result = await deleteAgencyLogo("agency-1/logo-x.png")
    expect(result).toEqual({ ok: true })
    expect(removeMock).toHaveBeenCalledWith(["agency-1/logo-x.png"])
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/services/__tests__/storage.test.ts
```

Expected: FAIL.

**Step 3: Implement storage service**

Create `src/domains/agencies/services/storage.ts`:

```ts
import "server-only"

import { createClient } from "@/integrations/supabase/server"

const MAX_FILE_SIZE = 524288 // 500 KB
const ALLOWED_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const
const BUCKET_ID = "agency-logos"

export type LogoValidation =
  | { ok: true }
  | { ok: false; error: string }

export type LogoUploadResult =
  | { ok: true; url: string; storagePath: string }
  | { ok: false; error: string }

export type LogoDeleteResult =
  | { ok: true }
  | { ok: false; error: string }

export function validateLogoFile(file: File): LogoValidation {
  if (!ALLOWED_MIME_TYPES.includes(file.type as (typeof ALLOWED_MIME_TYPES)[number])) {
    return { ok: false, error: "Tipo de arquivo não permitido." }
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, error: "Arquivo excede 500 KB." }
  }
  return { ok: true }
}

export function buildLogoPath(agencyId: string, ext: string): string {
  return `${agencyId}/logo-${Date.now()}.${ext}`
}

function mimeToExt(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png"
    case "image/jpeg":
      return "jpg"
    case "image/webp":
      return "webp"
    default:
      return "bin"
  }
}

export async function uploadAgencyLogo(
  agencyId: string,
  file: File
): Promise<LogoUploadResult> {
  const validation = validateLogoFile(file)
  if (!validation.ok) {
    return { ok: false, error: validation.error }
  }

  const storagePath = buildLogoPath(agencyId, mimeToExt(file.type))

  try {
    const supabase = await createClient()
    const { error } = await supabase.storage
      .from(BUCKET_ID)
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      })

    if (error) {
      console.error("[uploadAgencyLogo] storage error", error)
      return {
        ok: false,
        error: "Não foi possível enviar o arquivo. Tente novamente.",
      }
    }

    const { data } = supabase.storage
      .from(BUCKET_ID)
      .getPublicUrl(storagePath)

    return {
      ok: true,
      url: data.publicUrl,
      storagePath,
    }
  } catch (err) {
    console.error("[uploadAgencyLogo] unexpected error", err)
    return {
      ok: false,
      error: "Não foi possível enviar o arquivo. Tente novamente.",
    }
  }
}

export async function deleteAgencyLogo(
  storagePath: string
): Promise<LogoDeleteResult> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.storage
      .from(BUCKET_ID)
      .remove([storagePath])

    if (error) {
      console.error("[deleteAgencyLogo] storage error", error)
      return { ok: false, error: "Logo não encontrado." }
    }

    return { ok: true }
  } catch (err) {
    console.error("[deleteAgencyLogo] unexpected error", err)
    return { ok: false, error: "Logo não encontrado." }
  }
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/services/__tests__/storage.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/agencies/services/storage.ts src/domains/agencies/services/__tests__/storage.test.ts
git commit -m "feat(agencies): add storage service for logo upload/delete"
```

### Task 4.3: Service — branding update with role check

**Files:**
- Create: `src/domains/agencies/services/agencies.ts`
- Test: `src/domains/agencies/services/__tests__/agencies.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/services/__tests__/agencies.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))

import {
  normalizeBranding,
  applyAccentContrast,
} from "../agencies"

describe("normalizeBranding", () => {
  it("returns default empty branding for {}", () => {
    const result = normalizeBranding({})
    expect(result).toEqual({
      logo: null,
      accent: null,
      copy: null,
    })
  })

  it("preserves explicit nulls", () => {
    const result = normalizeBranding({
      logo: null,
      accent: null,
      copy: null,
    })
    expect(result).toEqual({ logo: null, accent: null, copy: null })
  })

  it("passes through valid partial branding", () => {
    const result = normalizeBranding({
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
    })
    expect(result.accent).toEqual({ bg: "#FFCC24", fg: "#1A1A1A" })
    expect(result.logo).toBeNull()
    expect(result.copy).toBeNull()
  })
})

describe("applyAccentContrast", () => {
  it("adds fg if missing", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: { bg: "#000000", fg: "#000000" }, // wrong fg
      copy: null,
    })
    expect(result.accent?.fg).toBe("#FFFFFF")
  })

  it("keeps valid fg", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: null,
    })
    expect(result.accent?.fg).toBe("#1A1A1A")
  })

  it("no-ops when accent is null", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: null,
      copy: null,
    })
    expect(result.accent).toBeNull()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/services/__tests__/agencies.test.ts
```

Expected: FAIL.

**Step 3: Implement service**

Create `src/domains/agencies/services/agencies.ts`:

```ts
import "server-only"

import {
  publicBrandingSchema,
  computeAccentForeground,
  type PublicBranding,
} from "../schemas/branding"
import { computeAccentForeground as computeFg } from "./contrast"

/**
 * Normalizes raw JSONB (possibly empty object, possibly partial) into
 * the canonical PublicBranding shape with explicit nulls for missing keys.
 * Throws ZodError if shape is invalid.
 */
export function normalizeBranding(
  raw: unknown
): PublicBranding {
  const parsed = publicBrandingSchema.parse(raw)
  return {
    logo: parsed.logo ?? null,
    accent: parsed.accent ?? null,
    copy: parsed.copy ?? null,
  }
}

/**
 * Recomputes accent.fg from accent.bg using WCAG luminance.
 * Use on save to guarantee contrast is always derived server-side
 * (the client can't be trusted to send a correct fg).
 */
export function applyAccentContrast(
  branding: PublicBranding
): PublicBranding {
  if (!branding.accent) return branding
  return {
    ...branding,
    accent: {
      bg: branding.accent.bg,
      fg: computeFg(branding.accent.bg),
    },
  }
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/services/__tests__/agencies.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/agencies/services/agencies.ts src/domains/agencies/services/__tests__/agencies.test.ts
git commit -m "feat(agencies): add branding normalize + accent contrast service"
```

### Task 4.4: Server actions

**Files:**
- Create: `src/domains/agencies/actions.ts`
- Test: `src/domains/agencies/__tests__/actions.test.ts`

**Step 1: Write the failing test**

Create `src/domains/agencies/__tests__/actions.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const requireAdminMock = vi.fn()
const uploadLogoMock = vi.fn()
const deleteLogoMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyAdminRole: () => requireAdminMock(),
  AgencyRoleError: class extends Error {},
}))
vi.mock("../services/storage", () => ({
  uploadAgencyLogo: (...args: unknown[]) => uploadLogoMock(...args),
  deleteAgencyLogo: (...args: unknown[]) => deleteLogoMock(...args),
}))

import {
  updateAgencyBrandingAction,
  uploadAgencyLogoAction,
  removeAgencyLogoAction,
} from "../actions"

describe("updateAgencyBrandingAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminMock.mockResolvedValue("agency-1")
  })

  it("returns ok:true when valid branding is saved", async () => {
    const updateChain = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    }
    createClientMock.mockReturnValue({
      from: () => updateChain,
    })

    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: null,
    })

    expect(result).toEqual({ ok: true })
  })

  it("returns localized error when user lacks permission", async () => {
    requireAdminMock.mockRejectedValue(
      new (class extends Error {})("Sem permissão para editar a identidade visual.")
    )

    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: null,
      copy: null,
    })

    expect(result).toEqual({
      ok: false,
      error: "Sem permissão para editar a identidade visual.",
    })
  })

  it("returns localized error when branding is invalid", async () => {
    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: { bg: "not-a-hex", fg: "#000000" },
      copy: null,
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/inválida|inválido/i)
    }
  })
})

describe("uploadAgencyLogoAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminMock.mockResolvedValue("agency-1")
  })

  it("delegates to uploadAgencyLogo service", async () => {
    uploadLogoMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/l.png",
      storagePath: "agency-1/l.png",
    })

    const formData = new FormData()
    formData.append(
      "file",
      new File([new Uint8Array(100)], "l.png", { type: "image/png" })
    )

    const result = await uploadAgencyLogoAction(formData)

    expect(result).toEqual({
      ok: true,
      url: "https://example.com/l.png",
      storagePath: "agency-1/l.png",
    })
  })
})

describe("removeAgencyLogoAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminMock.mockResolvedValue("agency-1")
  })

  it("delegates to deleteAgencyLogo service", async () => {
    deleteLogoMock.mockResolvedValue({ ok: true })

    const result = await removeAgencyLogoAction({
      storagePath: "agency-1/l.png",
    })

    expect(result).toEqual({ ok: true })
  })

  it("returns localized error when storagePath is missing", async () => {
    const result = await removeAgencyLogoAction({
      storagePath: "",
    })

    expect(result.ok).toBe(false)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/domains/agencies/__tests__/actions.test.ts
```

Expected: FAIL.

**Step 3: Implement actions**

Create `src/domains/agencies/actions.ts`:

```ts
"use server"

import "server-only"

import {
  AgencyRoleError,
  requireAgencyAdminRole,
} from "@/domains/_shared/current-agency"
import {
  publicBrandingSchema,
  type PublicBranding,
} from "./schemas/branding"
import { applyAccentContrast } from "./services/agencies"
import {
  deleteAgencyLogo,
  uploadAgencyLogo,
} from "./services/storage"

type ActionError = { ok: false; error: string }
type ActionOk = { ok: true }
type ActionResult = ActionOk | ActionError

export async function updateAgencyBrandingAction(
  input: PublicBranding
): Promise<ActionResult> {
  try {
    const agencyId = await requireAgencyAdminRole()

    const parsed = publicBrandingSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: "Dados inválidos." }
    }

    const finalBranding = applyAccentContrast(parsed.data)

    const { updateAgencyPublicBranding } = await import(
      "./repositories/agencies"
    )
    await updateAgencyPublicBranding(agencyId, finalBranding)

    return { ok: true }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[updateAgencyBrandingAction]", err)
    return {
      ok: false,
      error: "Não foi possível salvar. Tente novamente.",
    }
  }
}

export async function uploadAgencyLogoAction(
  formData: FormData
): Promise<
  | { ok: true; url: string; storagePath: string }
  | ActionError
> {
  try {
    const agencyId = await requireAgencyAdminRole()
    const file = formData.get("file")

    if (!(file instanceof File)) {
      return { ok: false, error: "Nenhum arquivo selecionado." }
    }

    const result = await uploadAgencyLogo(agencyId, file)
    if (!result.ok) {
      return { ok: false, error: result.error }
    }

    return {
      ok: true,
      url: result.url,
      storagePath: result.storagePath,
    }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[uploadAgencyLogoAction]", err)
    return {
      ok: false,
      error: "Não foi possível enviar o arquivo. Tente novamente.",
    }
  }
}

export async function removeAgencyLogoAction(input: {
  storagePath: string
}): Promise<ActionResult> {
  try {
    if (!input.storagePath) {
      return { ok: false, error: "Caminho do logo ausente." }
    }
    await requireAgencyAdminRole()

    const result = await deleteAgencyLogo(input.storagePath)
    if (!result.ok) {
      return { ok: false, error: result.error }
    }

    return { ok: true }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[removeAgencyLogoAction]", err)
    return {
      ok: false,
      error: "Não foi possível remover o logo. Tente novamente.",
    }
  }
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/domains/agencies/__tests__/actions.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/agencies/actions.ts src/domains/agencies/__tests__/
git commit -m "feat(agencies): add server actions for branding + storage"
```

---

## Phase 5: `PublicFormHeader` extraction & public form rendering

**Goal:** Extract inline header into shared component; wire branding.

### Task 5.1: Extract `PublicFormHeader` component

**Files:**
- Create: `src/components/trips/public-form-header.tsx`
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx` (delete inline header, use component)
- Test: `src/components/trips/__tests__/public-form-header.test.tsx`

**Step 1: Write the failing test**

Create `src/components/trips/__tests__/public-form-header.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { PublicFormHeader } from "../public-form-header"

describe("PublicFormHeader", () => {
  it("renders agency name", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText("FS Travels")).toBeInTheDocument()
  })

  it("renders 'Powered by TripKit' subtitle", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText(/powered by tripkit/i)).toBeInTheDocument()
  })

  it("renders initials avatar when no logo", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText("FS")).toBeInTheDocument()
  })

  it("renders logo image when branding.logo is set", () => {
    render(
      <PublicFormHeader
        agency={{
          name: "FS Travels",
          branding: {
            logo: {
              value: "https://example.com/logo.png",
              storagePath: null,
            },
            accent: null,
            copy: null,
          },
        }}
      />
    )
    const img = screen.getByAltText("Logo de FS Travels")
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute("src", "https://example.com/logo.png")
  })

  it("uses initials fallback when agency name is single-word", () => {
    render(<PublicFormHeader agency={{ name: "Turismo", branding: null }} />)
    expect(screen.getByText("TU")).toBeInTheDocument()
  })

  it("applies bg-primary when no accent", () => {
    const { container } = render(
      <PublicFormHeader agency={{ name: "Test", branding: null }} />
    )
    const avatar = container.querySelector(".bg-primary")
    expect(avatar).toBeInTheDocument()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test -- src/components/trips/__tests__/public-form-header.test.tsx
```

Expected: FAIL ("Cannot find module '../public-form-header'").

**Step 3: Create component**

Create `src/components/trips/public-form-header.tsx`:

```tsx
import { computeInitials } from "@/lib/initials"
import type { PublicBranding } from "@/domains/agencies"

type PublicFormHeaderProps = {
  agency: { name: string; branding: PublicBranding | null }
}

export function PublicFormHeader({ agency }: PublicFormHeaderProps) {
  const { name, branding } = agency
  const initials = computeInitials(name)
  const hasAccent = Boolean(branding?.accent)
  const logo = branding?.logo

  const avatarClass = hasAccent
    ? "flex size-9 items-center justify-center rounded-md bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] overflow-hidden"
    : "flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground overflow-hidden"

  return (
    <header
      aria-label={`Cabeçalho — ${name}`}
      className="border-b border-border bg-card"
    >
      <div
        className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4"
        data-testid="public-form-header"
      >
        <div className={avatarClass}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo.value}
              alt={`Logo de ${name}`}
              className="size-full object-cover"
            />
          ) : (
            <span className="text-[13px] font-bold leading-none" aria-hidden="true">
              {initials}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
            Powered by TripKit
          </p>
        </div>
      </div>
    </header>
  )
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/components/trips/__tests__/public-form-header.test.tsx
```

Expected: PASS.

**Step 5: Commit (component only — wire-up in next task)**

```bash
git add src/components/trips/public-form-header.tsx src/components/trips/__tests__/public-form-header.test.tsx
git commit -m "feat(public-form): extract PublicFormHeader shared component"
```

### Task 5.2: Wire `PublicFormHeader` into public route + inject CSS vars

**Files:**
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx`
- Modify: `src/domains/trips/repositories/trip-groups.ts` (extend join)
- Modify: `src/domains/trips/services/public-form.ts` (update type)

**Step 1: Extend the join in `selectTripGroupPublic`**

In `src/domains/trips/repositories/trip-groups.ts`, find `selectTripGroupPublic` (around line 46-60). Change:

```ts
.select("*, agencies!inner(slug, name)")
```

To:

```ts
.select("*, agencies!inner(slug, name, public_branding)")
```

**Step 2: Update `PublicTripGroup` type**

In `src/domains/trips/services/public-form.ts`:

```ts
import type { PublicBranding } from "@/domains/agencies"

export type PublicTripGroup = TripGroupRow & {
  agencies: {
    slug: string
    name: string
    public_branding: PublicBranding | Record<string, never> | null
  }
}
```

(Note: `public_branding` from Supabase might come as `Json` type — handle the normalization in the layout. Use `publicBrandingSchema.safeParse(...)` if needed.)

**Step 3: Refactor the public route layout**

Replace the header section in `src/app/(public)/f/[agencySlug]/[tripSlug]/layout.tsx`:

```tsx
import { PublicFormHeader } from "@/components/trips/public-form-header"
import { publicBrandingSchema, type PublicBranding } from "@/domains/agencies"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ agencySlug: string; tripSlug: string }>
  children: React.ReactNode
}) {
  const { agencySlug, tripSlug } = await params
  const bundle = await getPublicFormBundle(agencySlug, tripSlug)

  if (!bundle) {
    notFound()
  }

  const agencyName = bundle.trip.agencies?.name ?? "Agência"
  const rawBranding = bundle.trip.agencies?.public_branding ?? {}
  const parsed = publicBrandingSchema.safeParse(rawBranding)
  const branding: PublicBranding | null = parsed.success ? parsed.data : null

  const hasAccent = Boolean(branding?.accent)
  const wrapperStyle = hasAccent
    ? ({
        "--agency-accent": branding!.accent!.bg,
        "--agency-accent-fg": branding!.accent!.fg,
      } as React.CSSProperties)
    : undefined

  return (
    <div className="min-h-screen bg-background" style={wrapperStyle}>
      <PublicFormHeader agency={{ name: agencyName, branding }} />
      <main>{children}</main>
    </div>
  )
}
```

(Keep the `notFound` import and other imports from the current file.)

**Step 4: Run existing tests to ensure nothing broke**

```bash
npm run test -- src/app/\(public\)/
```

Expected: existing public form tests pass.

**Step 5: Commit**

```bash
git add src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/layout.tsx src/domains/trips/
git commit -m "refactor(public-form): wire PublicFormHeader + branding CSS vars"
```

### Task 5.3: Apply accent to `PublicInterestForm` (CTA + focus rings)

**Files:**
- Modify: `src/components/trips/public-interest-form.tsx`

**Step 1: Pass `branding` prop to form**

In `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`, pass branding to `<PublicInterestForm>`:

```tsx
<PublicInterestForm
  trip={trip}
  fields={fields}
  agencySlug={agencySlug}
  branding={branding}
  messages={branding?.copy ?? null}
/>
```

**Step 2: Update `PublicInterestForm` props and apply accent**

In `src/components/trips/public-interest-form.tsx`, extend props:

```tsx
import type { PublicBranding } from "@/domains/agencies"

type PublicInterestFormProps = {
  trip: PublicTripGroup
  fields: FormFieldRow[]
  agencySlug: string
  branding: PublicBranding | null
  messages: { success: string | null; closed: string | null; deadline_passed: string | null } | null
}
```

Apply accent to the submit button:

```tsx
const hasAccent = Boolean(branding?.accent)
const buttonClass = hasAccent
  ? "bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] hover:opacity-90"
  : "bg-primary text-primary-foreground hover:bg-primary-hover"
```

Apply to inputs (focus ring):

```tsx
const inputClass = hasAccent
  ? "focus-visible:ring-[var(--agency-accent)]"
  : "focus-visible:ring-ring"
```

Replace the success message hard-coded string with the `messages?.success` fallback:

```tsx
<h2 className="mt-4 text-lg font-semibold">
  {messages?.success ?? `Interesse enviado para ${trip.agencies?.name ?? "a agência"}.`}
</h2>
```

(The `closed` and `deadline_passed` messages are rendered in `page.tsx` — update those similarly to use `messages?.closed` and `messages?.deadline_passed` with defaults.)

**Step 3: Update `page.tsx` for closed/deadline messages**

In `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`:

```tsx
{trip.status === "closed" && (
  <p className="mt-3 text-sm text-muted-foreground">
    {messages?.closed ?? "As inscrições para esta viagem foram encerradas."}
  </p>
)}

{isDeadlinePassed && (
  <p className="mt-3 text-sm text-muted-foreground">
    {messages?.deadline_passed ?? "O prazo para manifestar interesse nesta viagem já passou."}
  </p>
)}
```

(Pass `messages` from layout's `branding?.copy` — needs page to receive it. Either via params or by re-reading bundle.)

**Step 4: Run tests**

```bash
npm run test -- src/components/trips/__tests__/public-interest-form
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/trips/public-interest-form.tsx src/app/\(public\)/f/\[agencySlug\]/\[tripSlug\]/page.tsx
git commit -m "feat(public-form): apply accent + custom messages to form"
```

---

## Phase 6: Settings UI

**Goal:** Build `/settings/agency` page with all panels, preview, save flow, permissions.

### Task 6.1: Color picker component

**Files:**
- Create: `src/components/settings/color-picker.tsx`
- Test: `src/components/settings/__tests__/color-picker.test.tsx`

**Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ColorPicker } from "../color-picker"

describe("ColorPicker", () => {
  it("renders current hex value", () => {
    render(<ColorPicker value="#FFCC24" onChange={() => {}} />)
    expect(screen.getByDisplayValue("#FFCC24")).toBeInTheDocument()
  })

  it("calls onChange when typing valid hex", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ColorPicker value="#FFCC24" onChange={onChange} />)

    const input = screen.getByDisplayValue("#FFCC24")
    await user.clear(input)
    await user.type(input, "#FF0000")

    expect(onChange).toHaveBeenCalledWith("#FF0000")
  })

  it("does not call onChange for invalid hex", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ColorPicker value="#FFCC24" onChange={onChange} />)

    const input = screen.getByDisplayValue("#FFCC24")
    await user.clear(input)
    await user.type(input, "red")

    // onChange called only when valid
    expect(onChange).not.toHaveBeenCalledWith("red")
  })

  it("shows aria-invalid when hex is invalid", async () => {
    const user = userEvent.setup()
    render(<ColorPicker value="#FFCC24" onChange={() => {}} />)

    const input = screen.getByDisplayValue("#FFCC24")
    await user.clear(input)
    await user.type(input, "red")

    expect(input).toHaveAttribute("aria-invalid", "true")
  })
})
```

**Step 2: Run to verify it fails**

```bash
npm run test -- src/components/settings/__tests__/color-picker.test.tsx
```

Expected: FAIL.

**Step 3: Implement `ColorPicker`**

Create `src/components/settings/color-picker.tsx`:

```tsx
"use client"

import { useState, useId } from "react"
import { hexColorSchema } from "@/domains/agencies"

const CURATED_COLORS = [
  "#FFCC24", "#F5B800", "#16A34A", "#B54708",
  "#D92D20", "#2563EB", "#111111", "#FCFAF4",
] as const

type ColorPickerProps = {
  value: string | null
  onChange: (hex: string) => void
  disabled?: boolean
}

export function ColorPicker({ value, onChange, disabled }: ColorPickerProps) {
  const inputId = useId()
  const helperId = `${inputId}-helper`
  const errorId = `${inputId}-error`
  const [inputValue, setInputValue] = useState(value ?? "")
  const [isInvalid, setIsInvalid] = useState(false)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setInputValue(next)
    const parsed = hexColorSchema.safeParse(next)
    if (parsed.success) {
      setIsInvalid(false)
      onChange(next.toUpperCase())
    } else {
      setIsInvalid(next.length > 0)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium">
        Cor de destaque
      </label>
      <div className="flex items-stretch gap-2">
        <div className="flex items-stretch rounded-lg border border-border">
          <button
            type="button"
            disabled={disabled}
            aria-label={`Cor atual ${value ?? "não definida"}`}
            className="size-10 rounded-l-lg border-r border-border"
            style={{ backgroundColor: value ?? "#FFCC24" }}
            onClick={() => {/* Open curated popover (next task) */}}
          />
          <input
            id={inputId}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            disabled={disabled}
            maxLength={7}
            placeholder="#FFCC24"
            aria-describedby={isInvalid ? errorId : helperId}
            aria-invalid={isInvalid}
            className="w-24 bg-background px-3 font-mono text-sm outline-none rounded-r-lg min-h-11 md:min-h-10"
          />
        </div>
      </div>
      {!isInvalid && (
        <p id={helperId} className="text-xs text-muted-foreground">
          Amarelo TripKit por padrão. Escolha outra cor para destacar sua marca.
        </p>
      )}
      {isInvalid && (
        <p id={errorId} className="text-xs text-destructive">
          Formato inválido. Use #RRGGBB (ex: #FFCC24).
        </p>
      )}
    </div>
  )
}
```

**Step 4: Run test to verify it passes**

```bash
npm run test -- src/components/settings/__tests__/color-picker.test.tsx
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/settings/
git commit -m "feat(settings): add ColorPicker component"
```

### Task 6.2: Logo uploader component

**Files:**
- Create: `src/components/settings/logo-uploader.tsx`
- Test: `src/components/settings/__tests__/logo-uploader.test.tsx`

(Follow TDD pattern. Component renders drop zone, file input, current logo preview, Trocar/Remover buttons. Calls `uploadAgencyLogoAction` on file select. Tracks pending storagePath for cleanup.)

**Step 1-5**: Write failing test → verify fail → implement → verify pass → commit. Refer to spec Section "Painel 1: Identidade visual" for exact behavior.

Commit message: `feat(settings): add LogoUploader component`

### Task 6.3: Messages editor component

**Files:**
- Create: `src/components/settings/messages-editor.tsx`
- Test: `src/components/settings/__tests__/messages-editor.test.tsx`

(Follow TDD. Three textareas with 2-state counter (neutral/destructive at 280).)

Commit message: `feat(settings): add MessagesEditor component`

### Task 6.4: Settings page assembly

**Files:**
- Create: `src/app/(app)/settings/agency/page.tsx`
- Create: `src/components/settings/agency-branding-form.tsx` (client component)
- Create: `src/app/(app)/settings/agency/loading.tsx`

**Step 1: Server component page**

Create `src/app/(app)/settings/agency/page.tsx`:

```tsx
import "server-only"

import { redirect } from "next/navigation"
import { PageHeader } from "@/components/layouts/page-header"
import { Panel } from "@/components/ui/panel"
import { getCurrentUserId } from "@/domains/_shared/current-agency"
import { createClient } from "@/integrations/supabase/server"
import { AgencyBrandingForm } from "@/components/settings/agency-branding-form"
import { publicBrandingSchema } from "@/domains/agencies"

export default async function SettingsAgencyPage() {
  const supabase = await createClient()
  const userId = await getCurrentUserId()

  // Fetch agency + role + branding in parallel
  const { data: membership } = await supabase
    .from("agency_members")
    .select("agency_id, role, agencies(id, name, slug, public_branding)")
    .eq("user_id", userId)
    .maybeSingle()

  if (!membership) {
    redirect("/login")
  }

  const agency = membership.agencies as {
    id: string
    name: string
    slug: string
    public_branding: unknown
  }

  const branding = publicBrandingSchema
    .safeParse(agency.public_branding ?? {})
    .success
    ? publicBrandingSchema.parse(agency.public_branding ?? {})
    : { logo: null, accent: null, copy: null }

  const canEdit = membership.role === "owner" || membership.role === "admin"

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 pb-24">
      <PageHeader
        title="Personalização da página pública"
        description="Como sua agência aparece para os viajantes no link público de captação."
      />
      <AgencyBrandingForm
        agencyId={agency.id}
        agencyName={agency.name}
        initialBranding={branding}
        canEdit={canEdit}
      />
    </div>
  )
}
```

**Step 2: Client form component**

Create `src/components/settings/agency-branding-form.tsx` with:
- Layout: `grid gap-6 md:grid-cols-3`
- Left col (span 2): Panel 1 (Identidade) + Panel 2 (Mensagens) + Save footer
- Right col (span 1): Preview card with `<PublicFormHeader>` rendered at real size
- State: `useState` for dirty branding, computed `pristine` flag
- Save: `useTransition` + `updateAgencyBrandingAction`
- Toast on error via centralized feedback module (`showError`)
- beforeunload guard when dirty
- Member read-only mode: inputs disabled, banner shown, Save hidden

(See spec for full details. Implement step-by-step with intermediate tests.)

**Step 3: Loading skeleton**

Create `src/app/(app)/settings/agency/loading.tsx`:

```tsx
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/layouts/page-header"

export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12 pb-24">
      <PageHeader.Skeleton />
      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
          <div className="flex justify-end pt-2">
            <Skeleton className="h-11 w-40 rounded-lg" />
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    </div>
  )
}
```

(If `PageHeader.Skeleton` doesn't exist, use raw Skeletons for the header.)

**Step 4: Test permissions and save flow**

Write `src/app/(app)/settings/agency/__tests__/page.test.tsx` covering:
- owner/admin: form renders, save enabled when dirty
- member: read-only, banner shown, save hidden
- save flow: success → toast, error → toast

**Step 5: Commit**

```bash
git add src/app/\(app\)/settings/ src/components/settings/agency-branding-form.tsx
git commit -m "feat(settings): add /settings/agency page with branding form"
```

### Task 6.5: A11y test for settings page

**Files:**
- Test: `src/app/(app)/settings/agency/__tests__/page.a11y.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"
import { AgencyBrandingForm } from "@/components/settings/agency-branding-form"

describe("AgencyBrandingForm a11y", () => {
  it("has no axe violations in owner mode", async () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={{ logo: null, accent: null, copy: null }}
        canEdit={true}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("has no axe violations in member mode (read-only)", async () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={{ logo: null, accent: null, copy: null }}
        canEdit={false}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
```

**Commit**: `test(settings): add a11y tests for /settings/agency`

---

## Phase 7: Navigation entries

**Goal:** Make `/settings/agency` reachable.

### Task 7.1: Sidebar user card dropdown

**Files:**
- Modify: `src/app/(app)/layout.tsx` (add dropdown to user card)
- Modify: `src/components/ui/dropdown-menu.tsx` (if not already exported, ensure `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem` are)

**Step 1: Add dropdown to user card**

In `src/app/(app)/layout.tsx`, wrap the existing user card at the bottom of the sidebar (around line 36-56) with a `DropdownMenu`:

```tsx
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { Settings, ChevronUp } from "lucide-react"
import Link from "next/link"

// In JSX where the user card currently lives:
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <button className="... (existing user card classes)" aria-label="Menu da conta">
      {/* existing avatar + name + email */}
      <ChevronUp className="size-4 opacity-50" />
    </button>
  </DropdownMenuTrigger>
  <DropdownMenuContent side="top" align="start" className="w-56">
    <DropdownMenuItem asChild>
      <Link href="/settings/agency">
        <Settings className="size-4" />
        Configurações
      </Link>
    </DropdownMenuItem>
    {/* Add logout here too if it's not already */}
  </DropdownMenuContent>
</DropdownMenu>
```

**Step 2: Verify on dev server**

```bash
npm run dev
```

Manual check: log in, click user card in sidebar, see "Configurações" item, click, land on `/settings/agency`.

**Step 3: Commit**

```bash
git add src/app/\(app\)/layout.tsx
git commit -m "feat(app): add settings link to sidebar user card dropdown"
```

### Task 7.2: Bottom nav "Conta" item

**Files:**
- Modify: `src/components/layouts/bottom-navigation.tsx`

**Step 1: Add 3rd nav item**

```tsx
import { UserCircle } from "lucide-react" // or Settings

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trips", label: "Viagens", icon: Users },
  { href: "/settings/agency", label: "Conta", icon: UserCircle },
]
```

The existing flex layout (`flex-1` per `<li>`) handles 3 items naturally.

**Step 2: Verify on mobile viewport**

Manual check at viewport < 768px: 3 items fit, touch targets 44×44.

**Step 3: Commit**

```bash
git add src/components/layouts/bottom-navigation.tsx
git commit -m "feat(nav): add 'Conta' item to bottom nav for settings access"
```

---

## Phase 8: Final verification

### Task 8.1: Full test run

**Step 1: Run all tests with coverage**

```bash
npm run test:coverage
```

Expected: all tests pass. Coverage ≥ 75% (lines/statements/functions), ≥ 70% branches.

**Step 2: Run lint**

```bash
npm run lint
```

Expected: no errors.

**Step 3: Run build**

```bash
npm run build
```

Expected: build succeeds.

### Task 8.2: Dogfood smoke test

**Step 1: Manual smoke**

Run dev server, log in as owner:
- Navigate to `/settings/agency` via sidebar dropdown
- Upload a logo PNG, verify preview updates
- Pick an accent color, verify preview updates
- Write custom messages, verify preview
- Save, see "Salvo ✓" flash
- Navigate to a published trip's public form
- Verify: logo shown, accent on CTA + focus rings, custom success message after submit
- Log in as member, navigate to settings, verify read-only

**Step 2: Write dogfood report**

Create `docs/dogfood/agency-personalization.md`:

```markdown
# Agency Personalization — Dogfood Report

**Date:** YYYY-MM-DD
**Tester:** [name]
**Agency:** [dogfood agency name]

## Setup
- [ ] Migration applied
- [ ] Storage bucket created
- [ ] Types regenerated

## Owner/admin flow
- [ ] Settings page reachable from sidebar dropdown
- [ ] Settings page reachable from bottom nav (mobile)
- [ ] Logo upload works (PNG/JPG/WEBP)
- [ ] Logo URL field works
- [ ] Accent picker accepts hex
- [ ] Accent picker rejects invalid hex
- [ ] Messages save with max 280 chars
- [ ] Save shows "Salvando…" then "Salvo ✓"
- [ ] Toast on save error
- [ ] beforeunload warns on unsaved changes

## Member flow
- [ ] Settings page reachable
- [ ] Read-only banner shown
- [ ] Inputs disabled
- [ ] Save button hidden

## Public form rendering
- [ ] Logo appears in header
- [ ] Accent on avatar
- [ ] Accent on CTA button
- [ ] Accent on focus rings
- [ ] Custom success message
- [ ] Custom closed message
- [ ] Custom deadline_passed message
- [ ] Fallback to defaults when branding null

## Edge cases
- [ ] Save with no changes (pristine → button disabled)
- [ ] Upload then leave without save (beforeunload fires)
- [ ] Remove logo (storage delete + DB update)
- [ ] Two admins save simultaneously (last-write-wins, no crash)
```

**Step 3: Commit**

```bash
git add docs/dogfood/agency-personalization.md
git commit -m "docs: dogfood report for agency personalization"
```

### Task 8.3: AGENTS.md update (if needed)

If any new conventions were discovered (e.g., "use conditional className for runtime theming, not CSS var fallback"), append to AGENTS.md.

**Commit**: `docs: update AGENTS.md with personalization conventions`

---

## Definition of Done

- [ ] Migration committed and applied
- [ ] Types regenerated
- [ ] All Phase 1-7 tasks complete with passing tests
- [ ] `npm run test:coverage` ≥ 75% lines, ≥ 70% branches
- [ ] `npm run lint` clean
- [ ] `npm run build` succeeds
- [ ] Dogfood report filled
- [ ] Settings page reachable from both desktop sidebar and mobile bottom nav
- [ ] Public form renders with branding (logo + accent + messages) end-to-end
- [ ] Fallback behavior intact when branding is null
- [ ] Member read-only mode functional
- [ ] No `console.log` in committed code
- [ ] No `href="#"` anywhere
- [ ] No emojis in product UI

---

## Risk register (carry into implementation)

1. **Supabase local types generation**: if `supabase gen types typescript --local` produces different path/format than current types file, adapt the script or hand-merge.
2. **Storage RLS subquery performance**: `(storage.foldername(name))[1] in (select ...)` may need index. Test with 100+ files. If slow, add index on `agency_members(user_id, role)`.
3. **CSP allows inline style** — confirmed in reconnaissance (`style-src 'unsafe-inline'`). No issue.
4. **`<img>` vs `next/image`**: spec locked `<img>` plain. ESLint may warn `@next/next/no-img-element` — disable inline per usage.
5. **Zod v4 specifics**: this codebase uses `zod ^4.4.3`. The schemas above use v4 syntax. No v3 → v4 migration needed.

---

## Reference

- Spec: `docs/superpowers/specs/2026-06-15-agency-public-form-personalization-design.md`
- Existing patterns:
  - Repository: `src/domains/trips/repositories/trip-groups.ts`
  - Server action: `src/domains/trips/actions.ts`
  - Action test: `src/domains/leads/__tests__/actions-bulk.test.ts`
  - Skeleton: `src/app/(public)/f/[agencySlug]/[tripSlug]/loading.tsx`
  - Settings form pattern: `src/components/trips/trip-settings-form.tsx`
  - Composition: `PageHeader`, `Panel`, `EmptyState` (locked primitives)
