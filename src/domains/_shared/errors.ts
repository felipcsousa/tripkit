/**
 * Domain-specific error class (AgencyRoleError). These throw in
 * server actions and are caught + sanitized at the action boundary.
 *
 * For the *return-shape* contract used by client components to narrow a
 * server action's result (`{ ok, data, error }`), see
 * `./action-result.ts` — that module is client-safe (no `server-only`,
 * no Supabase, no Next runtime imports) and is what components import.
 */
import "server-only"

export class AgencyRoleError extends Error {
  constructor(message = "Sem permissão para realizar esta ação.") {
    super(message)
    this.name = "AgencyRoleError"
  }
}
