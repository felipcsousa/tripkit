"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"
import { createClient } from "@/integrations/supabase/client"
import { type FormFieldRow, type PublicTripGroup } from "@/domains/trips"
import { publicSubmissionPayloadSchema, validateRequiredCustomFields } from "@/domains/leads"
import { type PublicBranding } from "@/domains/agencies"
import { RequiredIndicator } from "@/components/ui/required-indicator"

type FormMessages = {
  success: string | null
  closed: string | null
  deadline_passed: string | null
}

interface Props {
  trip: PublicTripGroup
  fields: FormFieldRow[]
  agencySlug: string
  branding: PublicBranding | null
  messages: FormMessages | null
}

function formatPhoneBR(value: string): string {
  // Workstream E, issue #12: progressive BR phone mask. The user types
  // digits only; we insert parens/dash/space on the fly. Accepts
  // 10-digit (landline) and 11-digit (mobile) numbers.
  const digits = value.replace(/\D/g, "").slice(0, 11)
  if (digits.length === 0) return ""
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

function FieldInput({ field, disabled, focusClass }: { field: FormFieldRow; disabled?: boolean; focusClass?: string }) {
  const base = `h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 disabled:opacity-60 ${focusClass ?? "focus-visible:ring-ring"}`
  const inputId = `field_${field.id}`
  switch (field.type) {
    case "long_text":
      return <textarea id={inputId} name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} disabled={disabled} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-60" />
    case "number":
      return <input id={inputId} type="number" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} disabled={disabled} className={base} />
    case "date":
      return <input id={inputId} type="date" name={inputId} required={field.is_required} disabled={disabled} className={base} />
    case "email":
      return <input id={inputId} type="email" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} disabled={disabled} className={base} />
    case "phone":
      return (
        <input
          id={inputId}
          name={inputId}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder={field.placeholder ?? "(11) 99999-9999"}
          required={field.is_required}
          disabled={disabled}
          maxLength={16}
          onChange={(e) => {
            const masked = formatPhoneBR(e.target.value)
            e.target.value = masked
          }}
          className={base}
        />
      )
    case "single_choice":
      return (
        <fieldset className="space-y-2" aria-required={field.is_required || undefined} disabled={disabled}>
          <legend className="sr-only">{field.label}{field.is_required ? " (obrigatório)" : ""}</legend>
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name={inputId} value={opt.value} required={field.is_required} disabled={disabled} />
              {opt.label}
            </label>
          ))}
        </fieldset>
      )
    case "multi_choice":
      return (
        <fieldset className="space-y-2" disabled={disabled}>
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={inputId} value={opt.value} disabled={disabled} />
              {opt.label}
            </label>
          ))}
        </fieldset>
      )
    default:
      return <input id={inputId} type="text" name={inputId} placeholder={field.placeholder ?? ""} required={field.is_required} disabled={disabled} className={base} />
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

export function PublicInterestForm({ trip, fields, agencySlug, branding, messages }: Props) {
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()
  const supabase = createClient()

  const hasAccent = Boolean(branding?.accent)
  const buttonClass = hasAccent
    ? "inline-flex h-10 w-full items-center justify-center rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] hover:opacity-90"
    : "inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
  const inputFocusClass = hasAccent
    ? "focus-visible:ring-[var(--agency-accent)]"
    : "focus-visible:ring-ring"

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setFieldErrors({})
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
      // Workstream B, issue #18: surface per-field errors (where they
      // exist) and a generic banner for the rest. The form already
      // handles `required` browser-side, so reaching this branch means
      // a custom field's required check failed.
      const next: Record<string, string> = {}
      for (const f of fields) {
        if (f.is_required && (custom[f.id] === null || custom[f.id] === undefined || custom[f.id] === "" || (Array.isArray(custom[f.id]) && (custom[f.id] as unknown[]).length === 0))) {
          next[f.id] = "Este campo é obrigatório."
        }
      }
      setFieldErrors(next)
      setError("Revise os campos marcados e envie novamente.")
      // Workstream E, issue #14: scroll to the first errored field so
      // keyboard/screen-reader users don't have to hunt for it.
      const firstErroredId = Object.keys(next)[0]
      if (firstErroredId) {
        const el = document.getElementById(`field_${firstErroredId}`)
        el?.scrollIntoView({ behavior: "smooth", block: "center" })
        el?.focus()
      }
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
      <div
        className="rounded-lg border border-success/30 bg-success/5 p-6 text-center ring-1 ring-success/20"
        role="status"
        aria-live="polite"
        data-testid="public-form-success"
      >
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15">
          <CheckCircle2 className="size-7 text-success" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">
          {messages?.success ?? `Interesse enviado para ${trip.agencies?.name ?? "a agência"}.`}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A agência recebe os dados agora e entra em contato pelo email ou telefone informados.
        </p>
        <div className="mt-6 border-t border-border/50 pt-4">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted"
          >
            Voltar
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Seus dados foram registrados.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-lg border border-border bg-card p-6 sm:p-7" data-pending={pending || undefined}>
      <p className="text-sm text-muted-foreground">Leva menos de 1 minuto.</p>
      {error && (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}
      <fieldset disabled={pending} className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="full_name" className="text-sm font-medium">Nome completo</label>
        <input id="full_name" name="full_name" required minLength={2} maxLength={120} disabled={pending} className={`h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 disabled:opacity-60 ${inputFocusClass}`} />
      </div>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required maxLength={255} disabled={pending} className={`h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 disabled:opacity-60 ${inputFocusClass}`} />
      </div>
      <div className="space-y-2">
        <label htmlFor="phone" className="text-sm font-medium">Telefone</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          required
          minLength={8}
          maxLength={16}
          placeholder="(11) 99999-9999"
          disabled={pending}
          onChange={(e) => { e.target.value = formatPhoneBR(e.target.value) }}
          className={`h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 disabled:opacity-60 ${inputFocusClass}`}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="party_size" className="text-sm font-medium">Acompanhantes</label>
        <p className="text-xs text-muted-foreground">Incluindo você. Mínimo 1.</p>
        <input id="party_size" name="party_size" type="number" min={1} max={99} defaultValue={1} required disabled={pending} className={`h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 disabled:opacity-60 ${inputFocusClass}`} />
      </div>
      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">Observações (opcional)</label>
        <textarea id="notes" name="notes" maxLength={1000} rows={3} disabled={pending} placeholder="Restrições alimentares, datas flexíveis, dúvidas…" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-60" />
      </div>
      {fields.length > 0 && (
        <div className="space-y-4 border-t border-border pt-4">
          {fields.map((field) => {
            const fieldErr = fieldErrors[field.id]
            return (
              <div key={field.id} className="space-y-2">
                <label htmlFor={`field_${field.id}`} className="text-sm font-medium">
                  {field.label}
                  {field.is_required && <RequiredIndicator className="ml-1" />}
                </label>
                {field.help_text && <p className="text-xs text-muted-foreground">{field.help_text}</p>}
                <FieldInput field={field} disabled={pending} focusClass={inputFocusClass} />
                {fieldErr && <p role="alert" className="text-xs text-destructive">{fieldErr}</p>}
              </div>
            )
          })}
        </div>
      )}
      <button type="submit" disabled={pending} className={buttonClass}>
        <span aria-live="polite">{pending ? "Enviando…" : "Enviar interesse"}</span>
      </button>
      </fieldset>
    </form>
  )
}
