import "server-only"

import { notFound } from "next/navigation"
import { PublicFormHeader } from "@/components/trips/public-form-header"
import { accentStyle, publicBrandingSchema, type PublicBranding } from "@/domains/agencies"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"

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
  const rawBranding = bundle.trip.agencies?.public_branding ?? {}
  const parsed = publicBrandingSchema.safeParse(rawBranding)
  const branding: PublicBranding | null = parsed.success ? parsed.data : null

  return (
    <div className="min-h-screen bg-background" style={accentStyle(branding)}>
      <PublicFormHeader agency={{ name: agencyName, branding }} />
      <main>{children}</main>
    </div>
  )
}
