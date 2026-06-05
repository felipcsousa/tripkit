import { notFound } from "next/navigation"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"
import { PublicInterestForm } from "@/components/trips/public-interest-form"

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export default async function PublicFormPage({ params }: {
  params: Promise<{ agencySlug: string; tripSlug: string }>
}) {
  const { agencySlug, tripSlug } = await params
  const bundle = await getPublicFormBundle(agencySlug, tripSlug)
  if (!bundle) notFound()
  const { trip, fields } = bundle

  if (trip.status === "draft") notFound()
  if (trip.status === "closed") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Inscrições encerradas.</p>
      </div>
    )
  }
  if (trip.interest_deadline && new Date(trip.interest_deadline) < new Date()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Prazo para manifestações encerrado.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {trip.cover_image_url && (
        <div className="mb-6 h-48 w-full rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${trip.cover_image_url})` }} aria-hidden />
      )}
      <header>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{trip.destination}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{trip.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{fmt(trip.departure_date)} → {fmt(trip.return_date)}</p>
        {trip.public_description && (
          <p className="mt-4 whitespace-pre-line text-sm text-foreground/80">{trip.public_description}</p>
        )}
      </header>
      <div className="mt-8">
        <PublicInterestForm trip={trip} fields={fields} agencySlug={agencySlug} />
      </div>
    </div>
  )
}
