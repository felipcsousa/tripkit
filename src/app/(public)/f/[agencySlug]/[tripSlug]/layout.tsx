import Link from "next/link"
import { notFound } from "next/navigation"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"

/**
 * Public route layout for /f/[agencySlug]/[tripSlug]/.
 *
 * Renders the header with the agency name (looked up from the trip
 * bundle) instead of the generic TripKit brand, so the traveller
 * sees who is hosting the trip, not the SaaS vendor.
 *
 * Workstream F, issue #17.
 */
export default async function PublicTripLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ agencySlug: string; tripSlug: string }>
}) {
  const { agencySlug, tripSlug } = await params
  const bundle = await getPublicFormBundle(agencySlug, tripSlug)
  if (!bundle) notFound()
  const agencyName = bundle.trip.agencies?.name ?? "Agência"
  const initials = agencyName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("") || "A"

  return (
    <div className="min-h-screen bg-background">
      <header
        aria-label={`Cabeçalho — ${agencyName}`}
        className="border-b border-border bg-card"
      >
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4" data-testid="public-form-header">
          <div className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <span className="text-[13px] font-bold leading-none" aria-hidden="true">{initials}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{agencyName}</p>
            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">Powered by TripKit</p>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
