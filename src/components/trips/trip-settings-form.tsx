"use client"

import { useEffect, useRef, useState, useActionState } from "react"
import { Lock } from "lucide-react"
import type { TripGroupRow } from "@/domains/trips"
import { brlToCents } from "@/lib/brl"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input, Textarea } from "@/components/ui/input"

type UpdateActionState = { error?: string; values?: Record<string, string> } | null
type UpdateAction = (_prev: UpdateActionState, formData: FormData) => Promise<UpdateActionState>

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

interface Props {
  trip: TripWithAgency
  isPublished: boolean
  action: UpdateAction
}

const labelClass =
  "text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground block mb-2"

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
    <form action={formAction} className="space-y-12">
      {state?.error && (
        <div className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <section className="border-t border-border-hairline pt-8">
        <h2 className="font-display text-xl font-normal mb-5">Identificação</h2>
        <div className="space-y-5 max-w-2xl">
          <div>
            <label htmlFor="name" className={labelClass}>
              Nome do grupo <span className="text-destructive ml-0.5" aria-label="obrigatório">*</span>
            </label>
            <Input id="name" name="name" variant="editorial" defaultValue={v?.name ?? trip.name} minLength={2} maxLength={120} />
          </div>
          <div>
            <label htmlFor="destination" className={labelClass}>
              Destino <span className="text-destructive ml-0.5" aria-label="obrigatório">*</span>
            </label>
            <Input id="destination" name="destination" variant="editorial" defaultValue={v?.destination ?? trip.destination} minLength={2} maxLength={120} />
          </div>
        </div>
      </section>

      <section className="border-t border-border-hairline pt-8">
        <h2 className="font-display text-xl font-normal mb-5">Período e capacidade</h2>
        <div className="space-y-5 max-w-2xl">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="departureDate" className={labelClass}>
                Data de ida <span className="text-destructive ml-0.5" aria-label="obrigatório">*</span>
              </label>
              <Input id="departureDate" variant="editorial" name="departureDate" type="date" defaultValue={v?.departureDate ?? trip.departure_date} />
            </div>
            <div>
              <label htmlFor="returnDate" className={labelClass}>
                Data de volta <span className="text-destructive ml-0.5" aria-label="obrigatório">*</span>
              </label>
              <Input id="returnDate" variant="editorial" name="returnDate" type="date" defaultValue={v?.returnDate ?? trip.return_date} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="totalSpots" className={labelClass}>
                Vagas totais <span className="text-destructive ml-0.5" aria-label="obrigatório">*</span>
              </label>
              <Input id="totalSpots" variant="editorial" name="totalSpots" type="number" min={1} defaultValue={v?.totalSpots ?? trip.total_spots} />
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
                inputClassName="pl-8"
                variant="editorial"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border-hairline pt-8">
        <h2 className="font-display text-xl font-normal mb-5">Conteúdo público</h2>
        <div className="space-y-5 max-w-2xl">
          <div>
            <label htmlFor="coverImageUrl" className={labelClass}>
              URL da imagem de capa (opcional)
            </label>
            <Input id="coverImageUrl" variant="editorial" name="coverImageUrl" type="url" defaultValue={v?.coverImageUrl ?? trip.cover_image_url ?? ""} placeholder="https://exemplo.com/imagem.jpg" />
          </div>
          <div>
            <label htmlFor="publicDescription" className={labelClass}>
              Descrição pública (opcional)
            </label>
            <Textarea id="publicDescription" variant="editorial" name="publicDescription" defaultValue={v?.publicDescription ?? trip.public_description ?? ""} maxLength={2000} rows={4} />
          </div>
          <div>
            <label htmlFor="interestDeadline" className={labelClass}>
              Prazo para manifestações (opcional)
            </label>
            <Input id="interestDeadline" variant="editorial" name="interestDeadline" type="date" defaultValue={v?.interestDeadline ?? trip.interest_deadline ?? ""} />
          </div>
        </div>
      </section>

      {isPublished && (
        <div className="flex items-start gap-2 border-l-2 border-border-hairline pl-4 py-2 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <div>
            <p className="font-medium text-foreground">Slug e moeda travados após publicação</p>
            <p className="mt-0.5">A URL pública <span className="font-mono">/f/{trip.agencies?.slug ?? trip.agency_id}/{trip.slug}</span> já pode ter sido compartilhada.</p>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-4">
        <Button type="submit" variant="dark" disabled={pending}>
          {pending ? "Salvando…" : "Salvar alterações"}
        </Button>
      </div>
    </form>
  )
}