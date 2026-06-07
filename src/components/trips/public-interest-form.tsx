"use client"

import { useState, useTransition } from "react"
import { createClient } from "@/integrations/supabase/client"
import { type FormFieldRow, type TripGroupRow } from "@/domains/trips"
import { publicSubmissionPayloadSchema, validateRequiredCustomFields } from "@/domains/leads"

interface Props {
  trip: TripGroupRow
  fields: FormFieldRow[]
  agencySlug: string
}

function FieldInput({ field }: { field: FormFieldRow }) {
  const base = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
  const inputId = `field_${field.id}`
  switch (field.type) {
    case "long_text":
      return <textarea id={inputId} name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    case "number":
      return <input id={inputId} type="number" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "date":
      return <input id={inputId} type="date" name={inputId} required={field.is_required} className={base} />
    case "email":
      return <input id={inputId} type="email" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "phone":
      return <input id={inputId} type="tel" name={inputId} placeholder={field.placeholder ?? "(11) 99999-9999"} required={field.is_required} className={base} />
    case "single_choice":
      return (
        <fieldset className="space-y-2" aria-required={field.is_required || undefined}>
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name={inputId} value={opt.value} required={field.is_required} />
              {opt.label}
            </label>
          ))}
        </fieldset>
      )
    case "multi_choice":
      return (
        <fieldset className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={inputId} value={opt.value} />
              {opt.label}
            </label>
          ))}
        </fieldset>
      )
    default:
      return <input id={inputId} type="text" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
  }
}

function extractCustomValues(formData: FormData, fields: FormFieldRow[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    const key = `field_${field.id}`
    if (field.type === "multi_choice") {
      out[field.id] = formData.getAll(key)
    } else if (field.type === "single_choice") {
      out[field.id] = formData.get(key) ?? null
    } else {
      out[field.id] = formData.get(key) ?? null
    }
  }
  return out
}

export function PublicInterestForm({ trip, fields, agencySlug }: Props) {
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const supabase = createClient()

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)
    const fixed = {
      full_name: String(formData.get("full_name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      party_size: Number(formData.get("party_size") ?? 1),
      notes: formData.get("notes") ? String(formData.get("notes")) : undefined,
    }
    const custom = extractCustomValues(formData, fields)
    const requiredCustomFields = validateRequiredCustomFields(custom, fields)
    if (!requiredCustomFields.success) {
      setError("Preencha os campos obrigatórios e tente novamente.")
      return
    }
    const parsed = publicSubmissionPayloadSchema.safeParse({ fixed, custom })
    if (!parsed.success) {
      setError("Verifique os campos e tente novamente.")
      return
    }
    startTransition(async () => {
      const { data, error: rpcErr } = await supabase.rpc("submit_public_interest", {
        p_agency_slug: agencySlug,
        p_trip_slug: trip.slug,
        p_payload: parsed.data,
      })
      if (rpcErr || !data) {
        setError("Não foi possível enviar. Tente novamente em instantes.")
        return
      }
      setSubmitted(true)
    })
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
    <form onSubmit={submit} className="space-y-5 rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Demonstrar interesse</h2>
      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}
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
              <label htmlFor={`field_${field.id}`} className="text-sm font-medium">
                {field.label}
                {field.is_required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}
              </label>
              {field.help_text && <p className="text-xs text-muted-foreground">{field.help_text}</p>}
              <FieldInput field={field} />
            </div>
          ))}
        </div>
      )}
      <button type="submit" disabled={pending} className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
        {pending ? "Enviando…" : "Quero participar"}
      </button>
    </form>
  )
}
