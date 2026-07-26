import "server-only"

import { AgencyRoleError } from "@/domains/_shared/errors"
import type { ActionResult } from "@/domains/_shared/action-result"

/**
 * Canonical wrapper for server-action try/catch boilerplate.
 *
 * Domain actions repeat the same three-step pattern: call a service,
 * catch `AgencyRoleError` and surface its message, log + return a
 * generic localized fallback for anything else. This helper centralizes
 * that contract so each action only declares its business logic.
 *
 * Usage:
 *   return runAction("updateBranding", async () => {
 *     const { agencyId } = await requireAgencyContext()
 *     await updateAgencyPublicBranding(...)
 *     return { ok: true } as const
 *   })
 *
 * The error string returned to the client is always one of:
 *  - The thrown `AgencyRoleError.message` (localized, set by the caller)
 *  - `GENERIC_ERROR` for anything unexpected
 *
 * The full error is always logged server-side via `console.error` so the
 * correlation between the client-facing string and the server log is
 * preserved.
 *
 * Type-contract trade-off (documented explicitly per code review):
 * `runAction<T>` returns `T | { error: string }`. Discrimination is
 * safe as long as `T` does NOT contain a plain `error` field — that is,
 * T must either be void, or a discriminated union like
 * `{ ok: true } | { needs_confirmation: true } | { error: string }`
 * where `error` only appears on a clearly distinct failure branch.
 *
 * Callbacks that need to signal failure should EITHER:
 *  - throw (caught here and translated to `{ error: GENERIC_ERROR }`
 *    unless the throw is an `AgencyRoleError` whose `.message` is the
 *    user-facing string), OR
 *  - return a discriminated union that includes an `error`-only branch
 *    so the caller can narrow with `isActionError`.
 *
 * Callbacks must NOT return `{ someField: ..., error: "..." }` with a
 * bare `error` field outside a tagged union — that would collide with
 * the failure shape and break discrimination.
 */
const GENERIC_ERROR = "Não foi possível concluir a operação. Tente novamente."

type ErrorShape = { error: string }

type ActionOutcome<T> = T | ErrorShape

export async function runAction<T>(
  label: string,
  fn: () => Promise<T>
): Promise<ActionOutcome<T>> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { error: err.message }
    }
    console.error(`[${label}]`, err instanceof Error ? err.message : String(err))
    return { error: GENERIC_ERROR }
  }
}

export type { ActionResult }
