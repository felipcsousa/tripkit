/**
 * Public action result type used by domains that prefer an explicit
 * `{ ok, data, error }` shape over the bare `{ error }` discriminated
 * by `isActionError`. The payments action maps its four distinct error
 * classes (unauthenticated / forbidden / not_found / validation) to
 * four distinct localized strings, so it deliberately stays on its
 * own try/catch path rather than collapsing them via `runAction`.
 *
 * This module is intentionally client-safe: no `server-only` import,
 * no `next/cache` or `@/integrations/supabase/server` references.
 * Client components import `isActionError` from here to narrow the
 * return type of server actions without dragging the server runtime
 * into the client bundle.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string }

/**
 * Narrow an `ActionResult<T>` (or `T | { error: string }` from
 * `runAction`) to the error branch. We require the non-error branch
 * to expose `ok: true` so a successful T that happens to contain an
 * `error` key does not silently misclassify.
 *
 * Accepts `unknown` so callers can pass the raw result of a
 * `Promise<void | { error: string }>` server action without first
 * narrowing — `void` (`undefined`) trivially classifies as
 * non-error, which matches the M6 contract.
 */
export function isActionError(v: unknown): v is { error: string } {
  if (typeof v !== "object" || v === null) return false
  if (!("error" in v)) return false
  if ("ok" in v && (v as { ok: unknown }).ok === true) return false
  return true
}
