"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"
import { type FormFieldRow, type FormFieldValue, type PublicTripGroup } from "@/domains/trips"
import { publicSubmissionPayloadSchema } from "@/domains/leads"
import { submitPublicInterestAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { type PublicBranding } from "@/domains/agencies"
import { formatPhoneBR } from "@/lib/contact"
import { CustomFieldValuesSection } from "./custom-field-values-section"
import { useCustomFieldValidation } from "@/hooks/use-custom-field-validation"
import { scrollAndFocusField } from "./form-field-error"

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

export function PublicInterestForm({ trip, fields, agencySlug, branding, messages }: Props) {
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [customValues, setCustomValues] = useState<Record<string, FormFieldValue>>({})
  const [pending, startTransition] = useTransition()

  const validation = useCustomFieldValidation(fields)

  const hasAccent = Boolean(branding?.accent)
  const buttonClass = hasAccent
    ? "inline-flex h-10 w-full items-center justify-center rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 bg-[var(--agency-accent)] text-[var(--agency-accent-fg)] hover:opacity-90"
    : "inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
  const inputFocusClass = hasAccent
    ? "focus-visible:ring-[var(--agency-accent)]"
    : "focus-visible:ring-ring"

  function setCustomValue(id: string, next: FormFieldValue) {
    setCustomValues((prev) => ({ ...prev, [id]: next }))
    validation.clearError(id)
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError(null)
    const formData = new FormData(e.currentTarget)
    const fixed = {
      full_name: String(formData.get("full_name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      party_size: Number(formData.get("party_size") ?? 1),
      notes: formData.get("notes") ? String(formData.get("notes")) : undefined,
    }
    const result = validation.validate(customValues)
    if (!result.success) {
      const firstId = result.missingFieldIds[0]
      if (firstId) scrollAndFocusField(firstId)
      return
    }
    const parsed = publicSubmissionPayloadSchema.safeParse({ fixed, custom: customValues })
    if (!parsed.success) {
      setServerError("Verifique os campos e tente novamente.")
      return
    }
    startTransition(async () => {
      const response = await submitPublicInterestAction(agencySlug, trip.slug, { fixed, custom: customValues })
      if (isActionError(response)) {
        setServerError(response.error)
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

  const topLevelError = validation.topLevelError ?? serverError

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-border bg-card p-6 sm:p-7" data-pending={pending || undefined}>
      <p className="text-sm text-muted-foreground">Leva menos de 1 minuto.</p>
      {topLevelError && (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {topLevelError}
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
        <CustomFieldValuesSection
          fields={fields}
          values={customValues}
          onChange={setCustomValue}
          errors={validation.fieldErrors}
          disabled={pending}
        />
        <button type="submit" disabled={pending} className={buttonClass}>
          <span aria-live="polite">{pending ? "Enviando…" : "Enviar interesse"}</span>
        </button>
      </fieldset>
    </form>
  )
}
