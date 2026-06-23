import "server-only"

import { AgencyRoleError } from "./current-agency"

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
 *     await requireAgencyAdminRole()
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
 */
const GENERIC_ERROR = "Não foi possível concluir a operação. Tente novamente."

type ErrorShape = { error: string }

type ActionResult<T> = T | ErrorShape

export async function runAction<T>(
  label: string,
  fn: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { error: err.message }
    }
    console.error(`[${label}]`, err)
    return { error: GENERIC_ERROR }
  }
}

/**
 * Narrow an ActionResult<T> to the error branch. We require the
 * non-error branch to expose `ok: true` so a successful T that happens
 * to contain an `error` key does not silently misclassify.
 */
export function isActionError<T extends object>(
  v: ActionResult<T>
): v is ErrorShape {
  if (typeof v !== "object" || v === null) return false
  if (!("error" in v)) return false
  // Success discriminators used in the codebase: `ok: true`.
  // If a T grows one of these, isActionError narrows correctly.
  if ("ok" in v && (v as { ok: unknown }).ok === true) return false
  return true
}
