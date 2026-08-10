import * as React from "react"
import { PageHeader } from "@/components/layouts/page-header"
import { NavTabs, type NavTabItem } from "@/components/ui/nav-tabs"
import { SettingsDirtyProvider } from "@/components/settings/settings-dirty-provider"

/**
 * Shared settings layout.
 *
 * Owns exactly one H1 (`Configurações`) for every settings screen, a
 * short agency-configuration description, and route-based `NavTabs`
 * between Agência and Mensagens. Page-level padding remains owned by
 * the authenticated `app/(app)/layout.tsx`.
 *
 * The dirty-state `SettingsDirtyProvider` is mounted here (and only
 * here) so that sub-pages register their `useSettingsDirtyState(id,
 * isDirty)` sources into a single shared store — the single
 * document-level guard listener lives inside the provider and would
 * double-fire if mounted twice.
 *
 * Active tab detection is delegated to `NavTabs` via `usePathname`,
 * so the parent H1 and the tabs always agree on which surface is
 * current. There are no query-string or hash-based tab toggles —
 * Agência is the exact-match index (`/settings`) and Mensagens is
 * `/settings/messages`.
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const items: NavTabItem[] = [
    { href: "/settings", label: "Agência", exact: true },
    { href: "/settings/messages", label: "Mensagens" },
  ]

  return (
    <SettingsDirtyProvider>
      <div className="space-y-6 md:space-y-8">
        <PageHeader
          editorial
          title="Configurações"
          description="Personalize como a agência se apresenta e os templates de mensagem enviados aos viajantes."
        />
        <NavTabs
          items={items}
          ariaLabel="Seções de configurações"
          layoutId="settings-tabs-active"
        />
        {children}
      </div>
    </SettingsDirtyProvider>
  )
}