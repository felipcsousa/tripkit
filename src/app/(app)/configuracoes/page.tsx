import { permanentRedirect } from "next/navigation"

/**
 * Legacy `/configuracoes` permanently redirects to `/settings`.
 *
 * The settings surface consolidated to `/settings` as the canonical
 * agency/messages destination; `/configuracoes` is preserved as a
 * permanent server redirect for any deep link that still points at it.
 */
export default function ConfiguracoesPage() {
  permanentRedirect("/settings")
}
