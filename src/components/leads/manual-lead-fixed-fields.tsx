"use client"

import { Input, Textarea } from "@/components/ui/input"
import { formatPhoneBR } from "@/lib/contact"
import { type ManualLeadFormState } from "./use-manual-lead-form"

const ID_PREFIX = "manual_lead_"

function inputId(key: "full_name" | "email" | "phone" | "notes"): string {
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
        <Input
          id={inputId("full_name")}
          type="text"
          value={state.fullName}
          onChange={(e) => update("fullName", e.target.value)}
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          disabled={disabled}
          className="min-h-11 md:min-h-9"
        />
      </Field>
      <Field id={inputId("email")} label="Email">
        <Input
          id={inputId("email")}
          type="email"
          value={state.email}
          onChange={(e) => update("email", e.target.value)}
          required
          maxLength={255}
          autoComplete="email"
          disabled={disabled}
          className="min-h-11 md:min-h-9"
        />
      </Field>
      <Field id={inputId("phone")} label="Telefone / WhatsApp">
        <Input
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
          className="min-h-11 md:min-h-9"
        />
      </Field>
      <Field id={inputId("notes")} label="Observação">
        <Textarea
          id={inputId("notes")}
          value={state.notes}
          onChange={(e) => update("notes", e.target.value)}
          maxLength={1000}
          rows={3}
          disabled={disabled}
          placeholder="Restrições alimentares, datas flexíveis, dúvidas…"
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
