"use client"

import { useActionState } from "react"
import Link from "next/link"
import type { createTripGroupAction } from "@/domains/trips/actions"

interface Props {
  action: typeof createTripGroupAction
}

function brlToCents(v: string) {
  const d = v.replace(/\D/g, "")
  return Math.round(Number(d))
}

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const inputClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function CreateTripForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null)
  const v = state?.values

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">Nome do grupo</label>
        <input id="name" name="name" required minLength={2} maxLength={120} defaultValue={v?.name ?? ""} placeholder="Ex.: Jalapão Aventura" className={inputClass} />
      </div>

      <div className="space-y-2">
        <label htmlFor="destination" className="text-sm font-medium">Destino</label>
        <input id="destination" name="destination" required minLength={2} maxLength={120} defaultValue={v?.destination ?? ""} placeholder="Ex.: Palmas, TO" className={inputClass} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="departureDate" className="text-sm font-medium">Data de ida</label>
          <input id="departureDate" name="departureDate" type="date" required defaultValue={v?.departureDate ?? ""} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="returnDate" className="text-sm font-medium">Data de volta</label>
          <input id="returnDate" name="returnDate" type="date" required defaultValue={v?.returnDate ?? ""} className={inputClass} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="totalSpots" className="text-sm font-medium">Vagas totais</label>
          <input id="totalSpots" name="totalSpots" type="number" min={1} max={9999} required defaultValue={v?.totalSpots ?? ""} placeholder="Ex.: 20" className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="pricePerPerson" className="text-sm font-medium">Valor por pessoa</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
            <input
              id="pricePerPerson"
              name="pricePerPersonDisplay"
              type="text"
              inputMode="decimal"
              required
              placeholder="0,00"
              defaultValue={v?.pricePerPersonDisplay ?? ""}
              onChange={(e) => {
                const cents = brlToCents(e.target.value)
                e.target.value = fmtBRL(cents)
                ;(e.currentTarget.form?.elements.namedItem("pricePerPerson") as HTMLInputElement).value = String(cents)
              }}
              className="h-10 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <input type="hidden" name="pricePerPerson" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Link href="/trips" className="inline-flex h-10 items-center rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-muted">
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {pending ? "Criando…" : "Criar viagem"}
        </button>
      </div>
    </form>
  )
}
