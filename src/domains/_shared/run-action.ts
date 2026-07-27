import "server-only"

import { AgencyRoleError } from "@/domains/_shared/errors"
import type { ActionResult } from "@/domains/_shared/action-result"

/**
 * Canonical server-action wrappers.
 *
 * Both helpers always return `ActionResult<T>`:
 *   - `{ ok: true, data }` on success
 *   - `{ ok: false, error }` on failure (never a bare `{ error }` catch shape)
 *
 * Use `runAction` when the callback returns success **data** only.
 * Use `runActionResult` when the callback already returns `ActionResult`
 * (early business failures via `{ ok: false, error }` without throwing).
 *
 * Catch policy (identical for both):
 *  1. `AgencyRoleError` → `{ ok: false, error: err.message }`
 *  2. else `opts.mapError?.(err)` if provided
 *  3. else log `[label]` + `{ ok: false, error: GENERIC_ACTION_ERROR }`
 *
 * Multi-branch action unions (manual lead `needs_confirmation`, branding
 * `uploadedLogo` on error, public `void | { error }`) stay outside these
 * helpers — they are not `ActionResult`.
 */
export const GENERIC_ACTION_ERROR =
  "Não foi possível concluir a operação. Tente novamente."

export type RunActionOptions = {
  mapError?: (err: unknown) => string
}

function failureFromCatch(
  label: string,
  err: unknown,
  opts?: RunActionOptions,
): ActionResult<never> {
  if (err instanceof AgencyRoleError) {
    return { ok: false, error: err.message }
  }
  if (opts?.mapError) {
    return { ok: false, error: opts.mapError(err) }
  }
  console.error(`[${label}]`, err instanceof Error ? err.message : String(err))
  return { ok: false, error: GENERIC_ACTION_ERROR }
}

/**
 * Callback returns success data; wrapper builds ActionResult.
 */
export async function runAction<T>(
  label: string,
  fn: () => Promise<T>,
  opts?: RunActionOptions,
): Promise<ActionResult<T>> {
  try {
    const data = await fn()
    return { ok: true, data }
  } catch (err) {
    return failureFromCatch(label, err, opts)
  }
}

/**
 * Callback already returns ActionResult; wrapper only normalizes throws.
 */
export async function runActionResult<T>(
  label: string,
  fn: () => Promise<ActionResult<T>>,
  opts?: RunActionOptions,
): Promise<ActionResult<T>> {
  try {
    return await fn()
  } catch (err) {
    return failureFromCatch(label, err, opts)
  }
}

export type { ActionResult }
