import { permanentRedirect } from "next/navigation"

/**
 * /settings/agency permanently redirects to /settings.
 *
 * The settings screen consolidated to `/settings` as the canonical
 * Agência destination (agency branding form) under the shared
 * `settings/layout.tsx` (H1 `Configurações` + `NavTabs` between
 * Agência and Mensagens). The legacy `/settings/agency` segment is
 * kept as a permanent server redirect for any deep links that still
 * point at it.
 */
export default function SettingsAgencyPage() {
  permanentRedirect("/settings")
}