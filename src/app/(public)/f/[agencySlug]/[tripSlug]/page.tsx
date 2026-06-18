import { notFound } from "next/navigation"
import { Lock, Clock } from "lucide-react"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"
import { publicBrandingSchema, type PublicBranding } from "@/domains/agencies"
import { PublicInterestForm } from "@/components/trips/public-interest-form"
import { formatDate } from "@/lib/format"

export default async function PublicFormPage({ params }: {
  params: Promise<{ agencySlug: string; tripSlug: string }>
}) {
  const { agencySlug, tripSlug } = await params
  const bundle = await getPublicFormBundle(agencySlug, tripSlug)
  if (!bundle) notFound()
  const { trip, fields } = bundle

  const rawBranding = trip.agencies?.public_branding ?? {}
  const parsedBranding = publicBrandingSchema.safeParse(rawBranding)
  const branding: PublicBranding | null = parsedBranding.success ? parsedBranding.data : null
  const messages = branding?.copy ?? null

  if (trip.status === "draft") notFound()
  // Workstream E, issue #20: distinct copy + icon for closed trips
  // vs trips whose interest deadline has passed. Both are "you can't
  // submit", but the cause is different and the user deserves to know
  // which one.
  if (trip.status === "closed") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center" data-testid="public-form-closed">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
          <Lock className="size-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {messages?.closed ?? "As inscrições para esta viagem foram encerradas."}
        </p>
      </div>
    )
  }
  if (trip.interest_deadline && new Date(trip.interest_deadline) < new Date()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center" data-testid="public-form-deadline-passed">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
          <Clock className="size-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {messages?.deadline_passed ?? "O prazo para manifestar interesse nesta viagem já passou."}
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {trip.cover_image_url ? (
        <div
          className="mb-6 aspect-[2/1] w-full rounded-lg border border-border/50 bg-cover bg-center bg-muted"
          style={{ backgroundImage: `url(${trip.cover_image_url})` }}
          role="img"
          aria-label={`Imagem de capa da viagem ${trip.name}`}
        />
      ) : (
        <div className="mb-6 aspect-[2/1] w-full rounded-lg border border-border/50 bg-muted" aria-hidden="true" />
      )}
      <header className="max-w-prose">
        <h1 className="text-2xl font-semibold tracking-tight">{trip.name}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {formatDate(trip.departure_date)} → {formatDate(trip.return_date)}
          {trip.interest_deadline && ` · prazo ${formatDate(trip.interest_deadline)}`}
        </p>
        {trip.public_description && (
          <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-foreground/75">
            {trip.public_description}
          </p>
        )}
      </header>
      <div className="mt-8">
        <PublicInterestForm
          trip={trip}
          fields={fields}
          agencySlug={agencySlug}
          branding={branding}
          messages={messages}
        />
      </div>
    </div>
  )
}
