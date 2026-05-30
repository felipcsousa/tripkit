# Supabase Auth + Multi-Agency Design

**Date:** 2026-05-30
**Status:** Approved

## Overview

Integrate Supabase Auth into TripKit with email/password login, public signup, and a multi-agency data model. Each signup creates a user, an agency, and an owner membership.

## Auth Flow

- **Login:** email + password via `signInWithPassword`. On success, redirect to `/dashboard`.
- **Signup:** full name + email + password + agency name. Creates user, then creates `agencies` row, `profiles` row, and `agency_members` row with role `owner`.
- **Logout:** dropdown on sidebar avatar, calls server action to sign out.
- **Email confirmation:** disabled for MVP. Signup creates everything immediately.
- **Error handling:** translate common Supabase error codes to Portuguese messages. Unmapped errors get generic fallback.

## Data Model

### `agencies`

| Column      | Type        | Notes                |
|-------------|-------------|----------------------|
| id          | uuid (PK)   | auto-generated       |
| name        | text        | from signup form     |
| slug        | text        | auto-generated from name, unique |
| created_at  | timestamptz | default now()        |

### `profiles`

| Column     | Type        | Notes                          |
|------------|-------------|--------------------------------|
| id         | uuid (PK)   | references auth.users(id)      |
| full_name  | text        | from signup form               |
| created_at | timestamptz | default now()                  |

### `agency_members`

| Column      | Type        | Notes                          |
|-------------|-------------|--------------------------------|
| agency_id   | uuid (FK)   | references agencies(id)        |
| user_id     | uuid (FK)   | references auth.users(id)      |
| role        | text        | 'owner', 'admin', 'member'     |
| created_at  | timestamptz | default now()                  |

PK: (agency_id, user_id)

## Supabase Client Architecture

Uses `@supabase/ssr` with three client factories:

1. **Browser client** — singleton for client components, reads session from browser.
2. **Server client (cookies)** — for server actions and server components, reads/writes session via cookies.
3. **Middleware client** — for `proxy.ts`, refreshes session on every request.

All clients use the publishable key (`sb_publishable_...`), never the secret key.

## Route Protection

- `src/proxy.ts` (migrated from `middleware.ts` for Next 16 compatibility):
  - Refreshes Supabase session via `@supabase/ssr`.
  - No valid session on `/(app)/*` → redirect to `/login`.
  - Valid session on `/login` → redirect to `/dashboard`.
  - Security headers on all responses.

## UI Changes

### Login page (`/login`)

- Two modes: "Entrar" and "Criar conta", togglable.
- **Entrar:** email + password.
- **Criar conta:** full name + email + password + agency name.
- Client component with server actions.
- Error messages in Portuguese.

### Sidebar

- Bottom section: avatar dropdown with user name, agency name, "Sair" option.
- User and agency data fetched in server component layout, passed as props.

### Sidebar user data

- `(app)/layout.tsx` fetches profile + agency via Supabase server client.
- Passes to Sidebar as props.

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=https://ifbbedmqvieusatmzpnr.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_LSMFKQNzDE5QrnKOkfaFEw_SsAUgOC2
```

Stored in `.env.local` (gitignored). Template in `.env.example`.

## Slug Generation

- Auto-generated from agency name: lowercase, replace spaces with hyphens, remove special chars, append short random suffix if collision.
- Editable later in agency settings.

## Migrations

- Single migration creating `agencies`, `profiles`, `agency_members` tables with RLS policies.
- Committed to repo before execution (per AGENTS.md rule).

## Future (not in scope)

- Email confirmation with SMTP.
- Agency invite flow (add members by email).
- Agency switching for multi-membership users.
- Profile editing.
- Agency slug in public URLs.
