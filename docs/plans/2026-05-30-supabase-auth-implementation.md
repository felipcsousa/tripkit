# Supabase Auth + Multi-Agency Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Integrate Supabase Auth with email/password login, public signup, and multi-agency data model into TripKit.

**Architecture:** Uses `@supabase/ssr` with three client factories (browser, server, proxy). Proxy (`proxy.ts`) refreshes sessions and protects routes. Signup creates user + agency + membership in one flow. Server components fetch user/agency data via Supabase server client.

**Tech Stack:** @supabase/ssr, @supabase/supabase-js, Next.js 16 App Router, Tailwind CSS, shadcn/ui

**Project ref:** `ifbbedmqvieusatmzpnr`
**Supabase URL:** `https://ifbbedmqvieusatmzpnr.supabase.co`
**Publishable key:** `sb_publishable_LSMFKQNzDE5QrnKOkfaFEw_SsAUgOC2`

---

### Task 1: Install dependencies and configure environment

**Files:**
- Modify: `package.json`
- Modify: `.env.example`
- Create: `.env.local`

**Step 1: Install Supabase packages**

```bash
npm install @supabase/ssr @supabase/supabase-js
```

**Step 2: Update .env.example**

Replace existing content with:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

**Step 3: Create .env.local**

```
NEXT_PUBLIC_SUPABASE_URL=https://ifbbedmqvieusatmzpnr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_LSMFKQNzDE5QrnKOkfaFEw_SsAUgOC2
```

**Step 4: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "chore: install @supabase/ssr and configure env vars"
```

---

### Task 2: Create Supabase client utilities

**Files:**
- Create: `src/integrations/supabase/client.ts` (browser client)
- Create: `src/integrations/supabase/server.ts` (server client)
- Create: `src/integrations/supabase/middleware.ts` (proxy client)

**`src/integrations/supabase/client.ts`:**

```typescript
import { createBrowserClient } from "@supabase/ssr"

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  )
}
```

**`src/integrations/supabase/server.ts`:**

```typescript
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // setAll called from Server Component — cookie setting handled by proxy
          }
        },
      },
    }
  )
}
```

**`src/integrations/supabase/middleware.ts`:**

```typescript
import { createServerClient } from "@supabase/ssr"
import { type NextRequest, NextResponse } from "next/server"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          )
        },
      },
    }
  )

  const { data: { claims } } = await supabase.auth.getClaims()

  const { pathname } = request.nextUrl
  const isAuthRoute = pathname.startsWith("/login")

  if (!claims && !isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  if (claims && isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    return NextResponse.redirect(url)
  }

  supabaseResponse.headers.set("X-Frame-Options", "DENY")
  supabaseResponse.headers.set("X-Content-Type-Options", "nosniff")
  supabaseResponse.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  supabaseResponse.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

  return supabaseResponse
}
```

**Step 2: Remove old .gitkeep**

```bash
rm src/integrations/supabase/.gitkeep
```

**Step 3: Commit**

```bash
git add src/integrations/supabase/
git commit -m "feat: add Supabase client utilities (browser, server, middleware)"
```

---

### Task 3: Migrate middleware.ts to proxy.ts

**Files:**
- Delete: `src/middleware.ts`
- Create: `src/proxy.ts`

**`src/proxy.ts`:**

```typescript
import { type NextRequest } from "next/server"
import { updateSession } from "@/integrations/supabase/middleware"

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}
```

**Step 2: Remove old middleware**

```bash
rm src/middleware.ts
```

**Step 3: Commit**

```bash
git add .
git commit -m "refactor: migrate middleware.ts to proxy.ts with Supabase session"
```

---

### Task 4: Create database migration

**Files:**
- Create: `supabase/migrations/<timestamp>_create_agencies_profiles.sql`

**Step 1: Create migration**

```bash
supabase migration new create_agencies_profiles
```

**Step 2: Write migration SQL**

```sql
-- Agencies
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

-- Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now()
);

-- Agency members (many-to-many)
create table public.agency_members (
  agency_id uuid not null references public.agencies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (agency_id, user_id)
);

-- RLS
alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.agency_members enable row level security;

-- Agencies policies
create policy "Agency members can view their agency"
  on public.agencies for select
  to authenticated
  using (
    id in (select agency_id from public.agency_members where user_id = auth.uid())
  );

create policy "Owners and admins can update their agency"
  on public.agencies for update
  to authenticated
  using (
    id in (
      select agency_id from public.agency_members
      where user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid());

-- Agency members policies
create policy "Members can view memberships in their agencies"
  on public.agency_members for select
  to authenticated
  using (
    agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  );

create policy "Owners and admins can manage members"
  on public.agency_members for all
  to authenticated
  using (
    agency_id in (
      select agency_id from public.agency_members
      where user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

-- Indexes
create index idx_agency_members_user on public.agency_members(user_id);
create index idx_agencies_slug on public.agencies(slug);
```

**Step 3: Commit migration**

```bash
git add supabase/migrations/
git commit -m "feat: add migration for agencies, profiles, agency_members"
```

**Step 4: Apply migration**

```bash
supabase db push --project-ref ifbbedmqvieusatmzpnr
```

---

### Task 5: Create auth error mapping and slug utility

**Files:**
- Create: `src/lib/auth-errors.ts`
- Create: `src/lib/slug.ts`

**`src/lib/auth-errors.ts`:**

```typescript
const authErrorMap: Record<string, string> = {
  invalid_credentials: "Email ou senha incorretos.",
  email_address_invalid: "O endereco de email e invalido.",
  user_already_exists: "Este email ja esta cadastrado.",
  weak_password: "A senha precisa ter pelo menos 6 caracteres.",
  signup_disabled: "O cadastro esta temporariamente desabilitado.",
  over_request_rate_limit: "Muitas tentativas. Tente novamente em alguns instantes.",
  default: "Ocorreu um erro inesperado. Tente novamente.",
}

export function getAuthErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code && authErrorMap[error.code]) {
    return authErrorMap[error.code]
  }
  return authErrorMap.default
}
```

**`src/lib/slug.ts`:**

```typescript
function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function generateSlug(name: string): string {
  const base = normalize(name)
  const suffix = Math.random().toString(36).substring(2, 6)
  return `${base}-${suffix}`
}
```

**Step 2: Commit**

```bash
git add src/lib/auth-errors.ts src/lib/slug.ts
git commit -m "feat: add auth error mapping and slug utility"
```

---

### Task 6: Create auth server actions

**Files:**
- Create: `src/app/(auth)/login/actions.ts`
- Create: `src/app/(app)/actions.ts`

**`src/app/(auth)/login/actions.ts`:**

```typescript
"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/integrations/supabase/server"
import { getAuthErrorMessage } from "@/lib/auth-errors"
import { generateSlug } from "@/lib/slug"

export async function login(formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get("email") as string,
    password: formData.get("password") as string,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get("email") as string
  const password = formData.get("password") as string
  const fullName = formData.get("fullName") as string
  const agencyName = formData.get("agencyName") as string

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) {
    return { error: getAuthErrorMessage(error) }
  }

  if (data.user) {
    const slug = generateSlug(agencyName)

    const { data: agency } = await supabase
      .from("agencies")
      .insert({ name: agencyName, slug })
      .select("id")
      .single()

    if (agency) {
      await supabase.from("agency_members").insert({
        agency_id: agency.id,
        user_id: data.user.id,
        role: "owner",
      })
    }

    await supabase.from("profiles").insert({
      id: data.user.id,
      full_name: fullName,
    })
  }

  revalidatePath("/", "layout")
  redirect("/dashboard")
}
```

**`src/app/(app)/actions.ts`:**

```typescript
"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/integrations/supabase/server"

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}
```

**Step 2: Commit**

```bash
git add src/app/\(auth\)/login/actions.ts src/app/\(app\)/actions.ts
git commit -m "feat: add auth server actions (login, signup, logout)"
```

---

### Task 7: Update login page with real auth

**Files:**
- Modify: `src/app/(auth)/login/page.tsx`

Replace the current login page with a client component that has two modes: "Entrar" and "Criar conta". Uses the server actions from Task 6.

Key elements:
- Toggle between login and signup modes
- Login mode: email + password
- Signup mode: full name + email + password + agency name
- Error display using `useActionState` or form action with error return
- Show server-returned error messages in Portuguese

The page should be a client component (`"use client"`) that calls the server actions via form actions.

**Step 2: Commit**

```bash
git add src/app/\(auth\)/login/page.tsx
git commit -m "feat: implement login/signup page with Supabase auth"
```

---

### Task 8: Update app layout to fetch user/agency data

**Files:**
- Modify: `src/app/(app)/layout.tsx`

Update the layout to:
1. Create a Supabase server client
2. Get the current user via `supabase.auth.getClaims()`
3. If claims exist, fetch the user's profile and first agency from `profiles` + `agency_members` + `agencies`
4. Pass user name, agency name, and agency initials as props to Sidebar

The layout remains a Server Component.

**Step 2: Commit**

```bash
git add src/app/\(app\)/layout.tsx
git commit -m "feat: fetch user/agency data in app layout"
```

---

### Task 9: Update sidebar with user data and logout

**Files:**
- Modify: `src/components/layouts/sidebar.tsx`

Update the Sidebar to:
1. Accept props: `userName`, `agencyName`, `userInitials`
2. Replace hardcoded "Agencia Exemplo" and "AE" avatar with real data
3. Replace bottom section with a DropdownMenu:
   - Trigger: Avatar with user initials
   - Header: user name + agency name
   - Items: "Sair" (calls logout server action via form)
4. Add a hidden form with `action={logout}` for the "Sair" button

**Step 2: Commit**

```bash
git add src/components/layouts/sidebar.tsx
git commit -m "feat: add user data and logout dropdown to sidebar"
```

---

### Task 10: Update root layout metadata

**Files:**
- Modify: `src/app/layout.tsx`

Update metadata from "Create Next App" to "TripKit" with proper description.

**Step 2: Commit**

```bash
git add src/app/layout.tsx
git commit -m "chore: update root layout metadata"
```

---

### Task 11: Final verification

**Step 1: Run lint**

Run: `npm run lint`
Expected: No errors

**Step 2: Run build**

Run: `npm run build`
Expected: Build succeeds with no TypeScript errors

**Step 3: Manual smoke test**

Run: `npm run dev`
- Navigate to `/` → should redirect to `/login` (no session)
- Create account with name, email, password, agency name → should redirect to `/dashboard`
- Verify sidebar shows user name and agency name
- Verify logout works → redirects to `/login`
- Verify login works with created credentials → redirects to `/dashboard`

**Step 4: Final commit if any fixes needed**
