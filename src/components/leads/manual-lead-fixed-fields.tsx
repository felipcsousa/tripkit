"use client"

import { Button } from "@/components/ui/button"
import { formatPhoneBR } from "@/lib/contact"
import { type ManualLeadFormState } from "./use-manual-lead-form"

const inputClass =
  "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-11 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive/30"

const textareaClass =
  "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 flex min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive/30"

const ID_PREFIX = "manual_lead_"

function inputId(key: "full_name" | "email" | "phone" | "party_size" | "notes"): string {
  return `${ID_PREFIX}${key}`
}

export function ManualLeadFixedFields({
  state,
  onChange,
  disabled,
}: {
  state: ManualLeadFormState
  onChange: (next: ManualLeadFormState) => void
  disabled?: boolean
}) {
  function update<K extends keyof ManualLeadFormState>(key: K, value: ManualLeadFormState[K]) {
    onChange({ ...state, [key]: value })
  }

  return (
    <div className="space-y-4">
      <Field id={inputId("full_name")} label="Nome completo">
        <input
          id={inputId("full_name")}
          type="text"
          value={state.fullName}
          onChange={(e) => update("fullName", e.target.value)}
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          disabled={disabled}
          className={inputClass}
        />
      </Field>
      <Field id={inputId("email")} label="Email">
        <input
          id={inputId("email")}
          type="email"
          value={state.email}
          onChange={(e) => update("email", e.target.value)}
          required
          maxLength={255}
          autoComplete="email"
          disabled={disabled}
          className={inputClass}
        />
      </Field>
      <Field id={inputId("phone")} label="Telefone / WhatsApp">
        <input
          id={inputId("phone")}
          type="tel"
          value={state.phone}
          onChange={(e) => update("phone", formatPhoneBR(e.target.value))}
          required
          minLength={8}
          maxLength={16}
          inputMode="numeric"
          autoComplete="tel"
          placeholder="(11) 99999-9999"
          disabled={disabled}
          className={inputClass}
        />
      </Field>
      <Field id={inputId("party_size")} label="Pessoas" helpText="Incluindo você. Mínimo 1.">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => update("partySize", Math.max(1, state.partySize - 1))}
            aria-label="Diminuir"
            className="min-h-11 min-w-11"
            disabled={disabled}
          >
            −
          </Button>
          <span className="w-8 text-center" aria-live="polite">
            {state.partySize}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={() => update("partySize", Math.min(99, state.partySize + 1))}
            aria-label="Aumentar"
            className="min-h-11 min-w-11"
            disabled={disabled}
          >
            +
          </Button>
        </div>
      </Field>
      <Field id={inputId("notes")} label="Observação">
        <textarea
          id={inputId("notes")}
          value={state.notes}
          onChange={(e) => update("notes", e.target.value)}
          maxLength={1000}
          rows={3}
          disabled={disabled}
          placeholder="Restrições alimentares, datas flexíveis, dúvidas…"
          className={textareaClass}
        />
      </Field>
    </div>
  )
}

function Field({
  id,
  label,
  helpText,
  children,
}: {
  id: string
  label: string
  helpText?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {helpText && <p className="text-xs text-muted-foreground">{helpText}</p>}
      {children}
    </div>
  )
}
