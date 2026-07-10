"use client"

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import type { createTripGroupAction } from "@/domains/trips/actions"
import { brlToCents, fmtBRL } from "@/lib/brl"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input } from "@/components/ui/input"

interface Props {
  action: typeof createTripGroupAction
}

type ActionState = {
  error?: string
  values?: Record<string, string>
  fieldErrors?: Record<string, string>
} | null

const FIELD_ORDER = [
  "name",
  "destination",
  "departureDate",
  "returnDate",
  "totalSpots",
  "pricePerPerson",
] as const

type FieldName = (typeof FIELD_ORDER)[number]

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-destructive">
      {error}
    </p>
  )
}

export function CreateTripForm({ action }: Props) {
  const [state, setState] = useState<ActionState>(null)
  const [pending, startTransition] = useTransition()
  const [typedPriceCents, setTypedPriceCents] = useState<number>(0)
  // Pending focus target (ref so we can focus after commit without setState-in-effect).
  const focusFieldRef = useRef<FieldName | null>(null)

  const v = state?.values
  const fe = state?.fieldErrors ?? {}
  const hasFieldErrors = Object.keys(fe).length > 0
  // Prefer the canonical cents returned by the action (echo back after a
  // server-side validation error) over the user's in-flight typed value.
  // This is pure derivation — no useEffect, no setState-in-render.
  const priceCents = v?.pricePerPerson !== undefined ? brlToCents(v.pricePerPerson) : typedPriceCents

  // Focus first invalid field after React commits aria-invalid / FieldError.
  useEffect(() => {
    const field = focusFieldRef.current
    if (!field || !state?.fieldErrors?.[field]) return
    document.getElementById(field)?.focus()
    focusFieldRef.current = null
  }, [state?.fieldErrors])

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    if (priceCents > 0) {
      formData.set("pricePerPerson", fmtBRL(priceCents))
    }
    startTransition(async () => {
      const result = await action(state, formData)
      if (result?.fieldErrors) {
        focusFieldRef.current =
          FIELD_ORDER.find((k) => result.fieldErrors?.[k]) ?? null
      } else {
        focusFieldRef.current = null
      }
      setState(result)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      {state?.error && !hasFieldErrors && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {state.error}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        Todos os campos são necessários para criar o rascunho.
      </p>

      <section className="space-y-5" aria-labelledby="create-trip-identity">
        <h2 id="create-trip-identity" className="text-sm font-medium text-muted-foreground">
          Identidade
        </h2>
        <div className="space-y-2">
          <label htmlFor="name" className="text-sm font-medium">Nome do grupo</label>
          <Input
            id="name"
            name="name"
            required
            aria-required
            minLength={2}
            maxLength={120}
            defaultValue={v?.name ?? ""}
            placeholder="Ex.: Jalapão Aventura"
            aria-invalid={!!fe.name}
            aria-describedby={fe.name ? "name-error" : undefined}
          />
          <FieldError id="name-error" error={fe.name} />
        </div>

        <div className="space-y-2">
          <label htmlFor="destination" className="text-sm font-medium">Destino</label>
          <Input
            id="destination"
            name="destination"
            required
            aria-required
            minLength={2}
            maxLength={120}
            defaultValue={v?.destination ?? ""}
            placeholder="Ex.: Palmas, TO"
            aria-invalid={!!fe.destination}
            aria-describedby={fe.destination ? "destination-error" : undefined}
          />
          <FieldError id="destination-error" error={fe.destination} />
        </div>
      </section>

      <section className="space-y-5" aria-labelledby="create-trip-dates">
        <h2 id="create-trip-dates" className="text-sm font-medium text-muted-foreground">
          Datas
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="departureDate" className="text-sm font-medium">Data de ida</label>
            <Input
              id="departureDate"
              name="departureDate"
              type="date"
              required
              aria-required
              defaultValue={v?.departureDate ?? ""}
              className="h-11 font-mono tabular-nums"
              aria-invalid={!!fe.departureDate}
              aria-describedby={fe.departureDate ? "departureDate-error" : undefined}
            />
            <FieldError id="departureDate-error" error={fe.departureDate} />
          </div>
          <div className="space-y-2">
            <label htmlFor="returnDate" className="text-sm font-medium">Data de volta</label>
            <Input
              id="returnDate"
              name="returnDate"
              type="date"
              required
              aria-required
              defaultValue={v?.returnDate ?? ""}
              className="h-11 font-mono tabular-nums"
              aria-invalid={!!fe.returnDate}
              aria-describedby={fe.returnDate ? "returnDate-error" : undefined}
            />
            <FieldError id="returnDate-error" error={fe.returnDate} />
          </div>
        </div>
      </section>

      <section className="space-y-5" aria-labelledby="create-trip-commercial">
        <h2 id="create-trip-commercial" className="text-sm font-medium text-muted-foreground">
          Comercial
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="totalSpots" className="text-sm font-medium">Vagas totais</label>
            <Input
              id="totalSpots"
              name="totalSpots"
              type="number"
              min={1}
              max={9999}
              required
              aria-required
              defaultValue={v?.totalSpots ?? ""}
              placeholder="Ex.: 20"
              className="h-11 font-mono tabular-nums"
              aria-invalid={!!fe.totalSpots}
              aria-describedby={fe.totalSpots ? "totalSpots-error" : undefined}
            />
            <FieldError id="totalSpots-error" error={fe.totalSpots} />
          </div>
          <div className="space-y-2">
            <label htmlFor="pricePerPerson" className="text-sm font-medium">Valor por pessoa</label>
            <CurrencyInput
              id="pricePerPerson"
              name="pricePerPerson"
              value={priceCents}
              onChange={setTypedPriceCents}
              required
              placeholder="0,00"
              inputClassName="h-11 font-mono tabular-nums"
              aria-invalid={!!fe.pricePerPerson}
              aria-describedby={fe.pricePerPerson ? "pricePerPerson-error" : undefined}
            />
            <FieldError id="pricePerPerson-error" error={fe.pricePerPerson} />
          </div>
        </div>
      </section>

      <div className="mt-8 flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Criando…" : "Criar viagem"}
        </Button>
      </div>
    </form>
  )
}
