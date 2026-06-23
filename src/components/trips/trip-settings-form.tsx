"use client"

import { useEffect, useRef, useState, useActionState } from "react"
import { Lock } from "lucide-react"
import type { TripGroupRow } from "@/domains/trips"
import { brlToCents } from "@/lib/brl"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { RequiredIndicator } from "@/components/ui/required-indicator"

type UpdateActionState = { error?: string; values?: Record<string, string> } | null
type UpdateAction = (_prev: UpdateActionState, formData: FormData) => Promise<UpdateActionState>

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

interface Props {
  trip: TripWithAgency
  isPublished: boolean
  action: UpdateAction
}

const inputClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function TripSettingsForm({ trip, isPublished, action }: Props) {
  const [state, formAction, pending] = useActionState<UpdateActionState, FormData>(action, null)
  const v = state?.values
  const [typedPriceCents, setTypedPriceCents] = useState<number>(trip.price_per_person_cents)
  // Tracks the last server-echoed value so a keystroke after a failed
  // submit isn't immediately overridden by the still-set `v.pricePerPerson`.
  const lastEchoedPricePerPerson = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (v?.pricePerPerson === undefined) return
    // Only sync typedPriceCents when the server-side value actually changed
    // (new submit); otherwise the user's in-flight typing would be clobbered.
    if (v.pricePerPerson !== lastEchoedPricePerPerson.current) {
      lastEchoedPricePerPerson.current = v.pricePerPerson
      setTypedPriceCents(brlToCents(v.pricePerPerson))
    }
  }, [v?.pricePerPerson])

  const priceCents = typedPriceCents

  return (
    <form action={formAction} className="space-y-5 rounded-lg border border-border bg-card p-5">
      {state?.error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">Nome do grupo<RequiredIndicator className="ml-1" /></label>
        <input id="name" name="name" defaultValue={v?.name ?? trip.name} minLength={2} maxLength={120} className={inputClass} />
      </div>
      <div className="space-y-2">
        <label htmlFor="destination" className="text-sm font-medium">Destino<RequiredIndicator className="ml-1" /></label>
        <input id="destination" name="destination" defaultValue={v?.destination ?? trip.destination} minLength={2} maxLength={120} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="departureDate" className="text-sm font-medium">Data de ida<RequiredIndicator className="ml-1" /></label>
          <input id="departureDate" name="departureDate" type="date" defaultValue={v?.departureDate ?? trip.departure_date} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="returnDate" className="text-sm font-medium">Data de volta<RequiredIndicator className="ml-1" /></label>
          <input id="returnDate" name="returnDate" type="date" defaultValue={v?.returnDate ?? trip.return_date} className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="totalSpots" className="text-sm font-medium">Vagas totais<RequiredIndicator className="ml-1" /></label>
          <input id="totalSpots" name="totalSpots" type="number" min={1} defaultValue={v?.totalSpots ?? trip.total_spots} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="pricePerPerson" className="text-sm font-medium">Valor por pessoa</label>
          <CurrencyInput
            id="pricePerPerson"
            name="pricePerPerson"
            value={priceCents}
            onChange={setTypedPriceCents}
            placeholder="0,00"
            wrapperClassName="relative"
            inputClassName="h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="coverImageUrl" className="text-sm font-medium">URL da imagem de capa (opcional)</label>
        <input id="coverImageUrl" name="coverImageUrl" type="url" defaultValue={v?.coverImageUrl ?? trip.cover_image_url ?? ""} placeholder="https://exemplo.com/imagem.jpg" className={inputClass} />
      </div>
      <div className="space-y-2">
        <label htmlFor="publicDescription" className="text-sm font-medium">Descrição pública (opcional)</label>
        <textarea id="publicDescription" name="publicDescription" defaultValue={v?.publicDescription ?? trip.public_description ?? ""} maxLength={2000} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="interestDeadline" className="text-sm font-medium">Prazo para manifestações (opcional)</label>
        <input id="interestDeadline" name="interestDeadline" type="date" defaultValue={v?.interestDeadline ?? trip.interest_deadline ?? ""} className={inputClass} />
      </div>
      {isPublished && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <div>
            <p className="font-medium text-foreground">Slug e moeda travados após publicação</p>
            <p className="mt-0.5">A URL pública <span className="font-mono">/f/{trip.agencies?.slug ?? trip.agency_id}/{trip.slug}</span> já pode ter sido compartilhada.</p>
          </div>
        </div>
      )}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  )
}
