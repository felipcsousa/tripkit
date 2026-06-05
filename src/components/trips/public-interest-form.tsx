"use client"

import { useState } from "react"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

interface Props {
  trip: TripGroupRow
  fields: FormFieldRow[]
}

function FieldInput({ field }: { field: FormFieldRow }) {
  const base = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
  switch (field.type) {
    case "long_text":
      return <textarea name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    case "number":
      return <input type="number" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "date":
      return <input type="date" name={`field_${field.id}`} required={field.is_required} className={base} />
    case "email":
      return <input type="email" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "phone":
      return <input type="tel" name={`field_${field.id}`} placeholder={field.placeholder ?? "(11) 99999-9999"} required={field.is_required} className={base} />
    case "single_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name={`field_${field.id}`} value={opt.value} required={field.is_required} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    case "multi_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`field_${field.id}`} value={opt.value} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    default:
      return <input type="text" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
  }
}

export function PublicInterestForm({ trip, fields }: Props) {
  void trip
  const [submitted, setSubmitted] = useState(false)
  const submitNoop = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center">
        <h2 className="text-lg font-semibold">Recebemos seu interesse!</h2>
        <p className="mt-1 text-sm text-muted-foreground">A agência entrará em contato em breve.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submitNoop} className="space-y-5 rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Demonstrar interesse</h2>
      <div className="space-y-2">
        <label htmlFor="full_name" className="text-sm font-medium">Nome completo</label>
        <input id="full_name" name="full_name" required minLength={2} maxLength={120} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required maxLength={255} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="phone" className="text-sm font-medium">Telefone (com DDD)</label>
        <input id="phone" name="phone" type="tel" required minLength={8} maxLength={20} placeholder="(11) 99999-9999" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="party_size" className="text-sm font-medium">Quantas pessoas vão com você?</label>
        <input id="party_size" name="party_size" type="number" min={1} max={99} defaultValue={1} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">Observações (opcional)</label>
        <textarea id="notes" name="notes" maxLength={1000} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {fields.length > 0 && (
        <div className="space-y-4 border-t border-border pt-4">
          {fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <label className="text-sm font-medium">
                {field.label}
                {field.is_required && <span className="ml-1 text-destructive">*</span>}
              </label>
              {field.help_text && <p className="text-xs text-muted-foreground">{field.help_text}</p>}
              <FieldInput field={field} />
            </div>
          ))}
        </div>
      )}
      <button type="submit" className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
        Quero participar
      </button>
    </form>
  )
}
