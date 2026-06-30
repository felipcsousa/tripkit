"use client"

import { useState, useTransition, type FormEvent } from "react"
import Link from "next/link"
import type { createTripGroupAction } from "@/domains/trips/actions"
import { brlToCents, fmtBRL } from "@/lib/brl"
import { Button, buttonVariants } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input } from "@/components/ui/input"
import { RequiredIndicator } from "@/components/ui/required-indicator"

interface Props {
  action: typeof createTripGroupAction
}

type ActionState = { error?: string; values?: Record<string, string> } | null

export function CreateTripForm({ action }: Props) {
  const [state, setState] = useState<ActionState>(null)
  const [pending, startTransition] = useTransition()
  const [typedPriceCents, setTypedPriceCents] = useState<number>(0)

  const v = state?.values
  // Prefer the canonical cents returned by the action (echo back after a
  // server-side validation error) over the user's in-flight typed value.
  // This is pure derivation — no useEffect, no setState-in-render.
  const priceCents = v?.pricePerPerson !== undefined ? brlToCents(v.pricePerPerson) : typedPriceCents

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    if (priceCents > 0) {
      formData.set("pricePerPerson", fmtBRL(priceCents))
    }
    startTransition(async () => {
      const result = await action(state, formData)
      setState(result)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {state?.error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">Nome do grupo<RequiredIndicator className="ml-1" /></label>
        <Input id="name" name="name" required minLength={2} maxLength={120} defaultValue={v?.name ?? ""} placeholder="Ex.: Jalapão Aventura" />
      </div>

      <div className="space-y-2">
        <label htmlFor="destination" className="text-sm font-medium">Destino<RequiredIndicator className="ml-1" /></label>
        <Input id="destination" name="destination" required minLength={2} maxLength={120} defaultValue={v?.destination ?? ""} placeholder="Ex.: Palmas, TO" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="departureDate" className="text-sm font-medium">Data de ida<RequiredIndicator className="ml-1" /></label>
          <Input id="departureDate" name="departureDate" type="date" required defaultValue={v?.departureDate ?? ""} />
        </div>
        <div className="space-y-2">
          <label htmlFor="returnDate" className="text-sm font-medium">Data de volta<RequiredIndicator className="ml-1" /></label>
          <Input id="returnDate" name="returnDate" type="date" required defaultValue={v?.returnDate ?? ""} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="totalSpots" className="text-sm font-medium">Vagas totais<RequiredIndicator className="ml-1" /></label>
          <Input id="totalSpots" name="totalSpots" type="number" min={1} max={9999} required defaultValue={v?.totalSpots ?? ""} placeholder="Ex.: 20" />
        </div>
        <div className="space-y-2">
          <label htmlFor="pricePerPerson" className="text-sm font-medium">Valor por pessoa<RequiredIndicator className="ml-1" /></label>
          <CurrencyInput
            id="pricePerPerson"
            name="pricePerPerson"
            value={priceCents}
            onChange={setTypedPriceCents}
            required
            placeholder="0,00"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Link href="/trips" className={buttonVariants({ variant: "outline" })}>
          Cancelar
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "Criando…" : "Criar viagem"}
        </Button>
      </div>
    </form>
  )
}
