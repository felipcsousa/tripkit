"use client"

import { useId } from "react"
import {
  defaultClosedMessage,
  defaultDeadlinePassedMessage,
  defaultSuccessMessage,
  type Messages,
} from "@/domains/agencies"

const MAX_CHARS = 280

type FieldKey = keyof Messages

const FIELDS: Array<{
  key: FieldKey
  label: string
  helper: string
}> = [
  {
    key: "success",
    label: "Mensagem de sucesso",
    helper: "Exibida quando o viajante envia o formulário com sucesso.",
  },
  {
    key: "closed",
    label: "Inscrições encerradas",
    helper: "Mostrada quando as vagas do grupo já foram preenchidas.",
  },
  {
    key: "deadline_passed",
    label: "Prazo expirado",
    helper: "Mostrada quando o prazo para manifestações já passou.",
  },
]

type MessagesEditorProps = {
  agencyName: string
  value: Messages
  onChange: (messages: Messages) => void
  disabled?: boolean
}

type MessageFieldProps = {
  fieldKey: FieldKey
  label: string
  helper: string
  value: string
  placeholder: string
  disabled?: boolean
  onChange: (next: string | null) => void
}

function MessageField({
  fieldKey,
  label,
  helper,
  value,
  placeholder,
  disabled,
  onChange,
}: MessageFieldProps) {
  const fieldId = useId()
  const helperId = `${fieldId}-helper`
  const counterId = `${fieldId}-counter`
  const charCount = value.length
  const isOver = charCount > MAX_CHARS

  return (
    <div className="space-y-2" data-testid={`message-field-${fieldKey}`}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={fieldId} className="text-sm font-medium text-foreground">
          {label}
        </label>
        <p
          id={counterId}
          aria-live="polite"
          data-testid={`${fieldKey}-counter`}
          className={`shrink-0 text-xs font-mono tabular-nums ${
            isOver ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {charCount}/{MAX_CHARS}
        </p>
      </div>
      <p
        id={helperId}
        data-testid={`${fieldKey}-helper`}
        className="text-xs text-muted-foreground"
      >
        {helper}
      </p>
      <textarea
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value || null)}
        placeholder={placeholder}
        disabled={disabled}
        rows={4}
        maxLength={MAX_CHARS}
        aria-describedby={`${helperId} ${counterId}`}
        aria-invalid={isOver}
        className="min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 resize-y aria-[invalid=true]:border-destructive"
      />
    </div>
  )
}

function placeholdersFor(agencyName: string): Record<FieldKey, string> {
  return {
    success: defaultSuccessMessage(agencyName),
    closed: defaultClosedMessage(),
    deadline_passed: defaultDeadlinePassedMessage(),
  }
}

export function MessagesEditor({
  agencyName,
  value,
  onChange,
  disabled,
}: MessagesEditorProps) {
  const placeholders = placeholdersFor(agencyName)

  return (
    <div className="space-y-5">
      {FIELDS.map(({ key, label, helper }) => (
        <MessageField
          key={key}
          fieldKey={key}
          label={label}
          helper={helper}
          value={value[key] ?? ""}
          placeholder={placeholders[key]}
          disabled={disabled}
          onChange={(next) => onChange({ ...value, [key]: next })}
        />
      ))}
    </div>
  )
}
