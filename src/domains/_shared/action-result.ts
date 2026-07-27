/**
 * Canonical action result for server actions that succeed with data or
 * fail with a single user-facing error string.
 *
 * Prefer this over bare `{ error: string }` for new actions. Multi-branch
 * unions (e.g. manual-lead `needs_confirmation`, branding `uploadedLogo`
 * on error) stay as dedicated types outside `ActionResult`.
 *
 * This module is intentionally client-safe: no `server-only` import,
 * no `next/cache` or `@/integrations/supabase/server` references.
 * Client components import `isActionError` from here to narrow results
 * without dragging the server runtime into the client bundle.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string }

/**
 * Narrow a server-action result to a failure carrying `error: string`.
 *
 * Dual contract (intentional for this migration wave):
 *  - Canonical: `{ ok: false, error }` (`ActionResult` failure)
 *  - Legacy bare: `{ error }` without `ok` (manual lead, branding,
 *    public interest, and any remaining `T | { error }` unions)
 *
 * Never treats `{ ok: true, ... }` as failure even if a stray `error`
 * key is present. `void` / `undefined` success is non-error.
 */
export function isActionError(v: unknown): v is { error: string } {
  if (typeof v !== "object" || v === null) return false
  if (!("error" in v)) return false
  if ("ok" in v && v.ok === true) return false
  return true
}
