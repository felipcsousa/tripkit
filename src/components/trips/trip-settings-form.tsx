"use client"

import { useEffect, useRef, useState, useActionState } from "react"
import { Lock } from "lucide-react"
import type { TripGroupRow } from "@/domains/trips"
import { brlToCents } from "@/lib/brl"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input, Textarea } from "@/components/ui/input"
import { RequiredIndicator } from "@/components/ui/required-indicator"
import { AutoSaveIndicator, type AutoSaveStatus } from "@/components/trips/auto-save-indicator"

type UpdateActionState = {
  error?: string
  values?: Record<string, string>
  fieldErrors?: Record<string, string>
} | null
type UpdateAction = (_prev: UpdateActionState, formData: FormData) => Promise<UpdateActionState>

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

interface Props {
  trip: TripWithAgency
  isPublished: boolean
  action: UpdateAction
}

// Inline label style — matches CreateTripForm. The previous eyebrow style
// (`text-[11px] font-semibold uppercase tracking-[0.2em]`) was the AI-slop
// tell on this surface: 8 identical small-caps tags above 8 inputs reads
// as scaffolding by reflex, not deliberate design. Inline `text-sm
// font-medium` is calmer, matches the new-trip form, and lets the Fraunces
// section H2s carry the editorial weight alone.
const labelClass = "text-sm font-medium block mb-2"

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-destructive">
      {error}
    </p>
  )
}

export function TripSettingsForm({ trip, isPublished, action }: Props) {
  const [state, formAction, pending] = useActionState<UpdateActionState, FormData>(action, null)
  const v = state?.values
  const fe = state?.fieldErrors ?? {}
  const [typedPriceCents, setTypedPriceCents] = useState<number>(trip.price_per_person_cents)
  const [isDirty, setIsDirty] = useState(false)
  const lastEchoedPricePerPerson = useRef<string | undefined>(undefined)
  const formRef = useRef<HTMLFormElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const prevPending = useRef(pending)
  const [savedTimestamp, setSavedTimestamp] = useState<string | null>(null)

  useEffect(() => {
    if (v?.pricePerPerson === undefined) return
    if (v.pricePerPerson !== lastEchoedPricePerPerson.current) {
      lastEchoedPricePerPerson.current = v.pricePerPerson
      setTypedPriceCents(brlToCents(v.pricePerPerson))
    }
  }, [v?.pricePerPerson])

  useEffect(() => {
    if (state?.error && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "center" })
    }
  }, [state?.error])

  useEffect(() => {
    if (prevPending.current && !pending && state === null) {
      const now = new Date().toISOString()
      setSavedTimestamp(now)
      setIsDirty(false)
      // Single-channel save feedback: the inline "Salvo" indicator below
      // is enough. A toast on top of it was triple-channel feedback
      // (toast + inline + button label flip) for a 200ms round-trip —
      // celebratory overkill that broke the concierge tone.
    }
    prevPending.current = pending
  }, [state, pending])

  // Unsaved-changes guard. Mirrors the agency-branding-form pattern: any
  // edit flips isDirty; successful save or Descartar clears it. The guard
  // fires on `beforeunload` (tab close, refresh, navigation away from the
  // SPA) so the operator doesn't silently lose field edits mid-task.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [isDirty])

  const handleDiscard = () => {
    formRef.current?.reset()
    setTypedPriceCents(trip.price_per_person_cents)
    setSavedTimestamp(null)
    setIsDirty(false)
  }

  // Derive the AutoSaveIndicator status from useActionState. The indicator
  // replaces the hand-rolled "Salvo" text and aligns with the form-builder
  // pattern — one design-system component for save status across the app.
  const autoSaveStatus: AutoSaveStatus = state?.error
    ? "error"
    : pending
      ? "saving"
      : savedTimestamp
        ? "saved"
        : "idle"

  const priceCents = typedPriceCents

  return (
    <form
      ref={formRef}
      action={formAction}
      aria-label="Editar dados da viagem"
      onChange={() => setIsDirty(true)}
      className="space-y-0"
    >
      {state?.error && (
        <div
          ref={errorRef}
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="mb-8 flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span>{state.error}</span>
        </div>
      )}

      <section className="py-8 md:py-10">
        <h2 className="font-display text-xl font-normal mb-5">Identificação</h2>
        <div className="space-y-5 max-w-2xl">
          <div>
            <label htmlFor="name" className={labelClass}>
              Nome do grupo <RequiredIndicator className="ml-1" />
            </label>
            <Input
              id="name"
              name="name"
              variant="editorial"
              defaultValue={v?.name ?? trip.name}
              minLength={2}
              maxLength={120}
              aria-invalid={!!fe.name}
              aria-describedby={[
                fe.name ? "name-error" : null,
                isPublished ? "slug-notice" : null,
              ].filter(Boolean).join(" ") || undefined}
            />
            <FieldError id="name-error" error={fe.name} />
            {isPublished && (
              <p id="slug-notice" className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                <Lock
                  className="mt-0.5 size-3 shrink-0"
                  role="img"
                  aria-label="Bloqueado após publicação"
                />
                <span>
                  O slug da URL pública{" "}
                  <span className="font-mono break-all">
                    /f/{trip.agencies?.slug ?? trip.agency_id}/{trip.slug}
                  </span>{" "}
                  é gerado a partir do nome e fica travado após a publicação.
                </span>
              </p>
            )}
          </div>
          <div>
            <label htmlFor="destination" className={labelClass}>
              Destino <RequiredIndicator className="ml-1" />
            </label>
            <Input
              id="destination"
              name="destination"
              variant="editorial"
              defaultValue={v?.destination ?? trip.destination}
              minLength={2}
              maxLength={120}
              aria-invalid={!!fe.destination}
              aria-describedby={fe.destination ? "destination-error" : undefined}
            />
            <FieldError id="destination-error" error={fe.destination} />
          </div>
        </div>
      </section>

      <section className="border-t border-border-hairline py-8 md:py-10">
        <h2 className="font-display text-xl font-normal mb-5">Período e capacidade</h2>
        <div className="space-y-5 max-w-2xl">
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="departureDate" className={labelClass}>
                  Data de ida <RequiredIndicator className="ml-1" />
                </label>
                <Input
                  id="departureDate"
                  variant="editorial"
                  name="departureDate"
                  type="date"
                  className="font-mono tabular-nums"
                  defaultValue={v?.departureDate ?? trip.departure_date}
                  aria-invalid={!!fe.departureDate}
                  aria-describedby="date-pair-hint"
                />
                <FieldError id="departureDate-error" error={fe.departureDate} />
              </div>
              <div>
                <label htmlFor="returnDate" className={labelClass}>
                  Data de volta <RequiredIndicator className="ml-1" />
                </label>
                <Input
                  id="returnDate"
                  variant="editorial"
                  name="returnDate"
                  type="date"
                  className="font-mono tabular-nums"
                  defaultValue={v?.returnDate ?? trip.return_date}
                  aria-invalid={!!fe.returnDate}
                  aria-describedby="date-pair-hint"
                />
                <FieldError id="returnDate-error" error={fe.returnDate} />
              </div>
            </div>
            <p id="date-pair-hint" className="text-xs text-muted-foreground">
              A volta precisa ser no mesmo dia ou depois da ida.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="totalSpots" className={labelClass}>
                Vagas totais <RequiredIndicator className="ml-1" />
              </label>
              <Input
                id="totalSpots"
                variant="editorial"
                name="totalSpots"
                type="number"
                min={1}
                max={9999}
                className="font-mono tabular-nums"
                defaultValue={v?.totalSpots ?? trip.total_spots}
                aria-invalid={!!fe.totalSpots}
                aria-describedby={fe.totalSpots ? "totalSpots-error" : undefined}
              />
              <FieldError id="totalSpots-error" error={fe.totalSpots} />
            </div>
            <div>
              <label htmlFor="pricePerPerson" className={labelClass}>
                Valor por pessoa
              </label>
              <CurrencyInput
                id="pricePerPerson"
                name="pricePerPerson"
                value={priceCents}
                onChange={setTypedPriceCents}
                placeholder="0,00"
                wrapperClassName="relative"
                inputClassName="pl-8 font-mono tabular-nums"
                variant="editorial"
                aria-invalid={!!fe.pricePerPerson}
                aria-describedby={fe.pricePerPerson ? "pricePerPerson-error" : undefined}
              />
              <FieldError id="pricePerPerson-error" error={fe.pricePerPerson} />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border-hairline py-8 md:py-10">
        <h2 className="font-display text-xl font-normal mb-5">Conteúdo público</h2>
        <div className="space-y-5 max-w-2xl">
          <div>
            <label htmlFor="coverImageUrl" className={labelClass}>
              URL da imagem de capa (opcional)
            </label>
            <Input
              id="coverImageUrl"
              variant="editorial"
              name="coverImageUrl"
              type="url"
              maxLength={2000}
              defaultValue={v?.coverImageUrl ?? trip.cover_image_url ?? ""}
              placeholder="https://exemplo.com/imagem.jpg"
              aria-invalid={!!fe.coverImageUrl}
              aria-describedby={fe.coverImageUrl ? "coverImageUrl-error" : undefined}
            />
            <FieldError id="coverImageUrl-error" error={fe.coverImageUrl} />
          </div>
          <div>
            <label htmlFor="publicDescription" className={labelClass}>
              Descrição pública (opcional)
            </label>
            <Textarea
              id="publicDescription"
              variant="editorial"
              name="publicDescription"
              defaultValue={v?.publicDescription ?? trip.public_description ?? ""}
              maxLength={2000}
              rows={4}
              aria-invalid={!!fe.publicDescription}
              aria-describedby={fe.publicDescription ? "publicDescription-error" : undefined}
            />
            <FieldError id="publicDescription-error" error={fe.publicDescription} />
          </div>
          <div>
            <label htmlFor="interestDeadline" className={labelClass}>
              Prazo limite para interesse (opcional)
            </label>
            <Input
              id="interestDeadline"
              variant="editorial"
              name="interestDeadline"
              type="date"
              className="font-mono tabular-nums"
              defaultValue={v?.interestDeadline ?? trip.interest_deadline ?? ""}
              aria-invalid={!!fe.interestDeadline}
              aria-describedby={fe.interestDeadline ? "interestDeadline-error" : undefined}
            />
            <FieldError id="interestDeadline-error" error={fe.interestDeadline} />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 mt-8 pb-4 max-w-2xl">
        <div className="flex items-center gap-3">
          <AutoSaveIndicator status={autoSaveStatus} error={state?.error ?? null} />
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleDiscard}
            disabled={pending}
          >
            Descartar
          </Button>
          <Button type="submit" variant="dark" disabled={pending} aria-busy={pending}>
            {pending ? "Salvando…" : "Salvar alterações"}
          </Button>
        </div>
      </div>
    </form>
  )
}
