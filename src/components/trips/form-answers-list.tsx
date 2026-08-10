"use client"

import { useState } from "react"
import { showSuccess, showError } from "@/lib/feedback"
import { updateLeadCustomFieldsAction } from "@/domains/leads/actions"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

interface FieldRef {
  id: string
  label: string
  type: string
  options?: Array<{ value: string; label: string }> | null
}

interface Props {
  answers: Record<string, unknown>
  fields: FieldRef[]
  submissionId: string
  onMutate: () => void
}

function resolveChoiceValue(field: FieldRef, raw: unknown): string {
  if (!field.options) return resolveSimpleValue(raw)
  const optMap = new Map(field.options.map((o) => [o.value, o.label]))
  if (Array.isArray(raw)) {
    return raw.map((v) => optMap.get(String(v)) ?? String(v)).join(", ")
  }
  return optMap.get(String(raw)) ?? String(raw)
}

function resolveSimpleValue(raw: unknown): string {
  if (Array.isArray(raw)) return raw.join(", ")
  return String(raw)
}

function resolveValue(field: FieldRef | undefined, raw: unknown): string {
  if (raw == null || raw === "") return "—"
  if (field && (field.type === "single_choice" || field.type === "multi_choice")) {
    return resolveChoiceValue(field, raw)
  }
  return resolveSimpleValue(raw)
}

function coerceValue(field: FieldRef, draft: unknown): unknown {
  if (draft == null || draft === "") return null
  if (field.type === "number") {
    const n = Number(draft)
    return Number.isFinite(n) ? n : null
  }
  return draft
}

function inputTypeFor(fieldType: string): string {
  if (fieldType === "number") return "number"
  if (fieldType === "date") return "date"
  if (fieldType === "email") return "email"
  if (fieldType === "phone") return "tel"
  return "text"
}

function EditActions({
  onConfirm,
  onCancel,
  saving,
}: {
  onConfirm: () => void
  onCancel: () => void
  saving: boolean
}) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <Button type="button" variant="ghost" size="xs" onClick={onCancel} disabled={saving}>
        Cancelar
      </Button>
      <Button type="button" variant="dark" size="xs" onClick={onConfirm} disabled={saving}>
        {saving && <Loader2 className="mr-1.5 size-3 animate-spin" aria-hidden="true" />}
        Salvar
      </Button>
    </div>
  )
}

function editorKeys({
  onEscape,
  onEnter,
  allowEnter,
}: {
  onEscape: () => void
  onEnter?: () => void
  allowEnter?: boolean
}) {
  return (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation()
      e.preventDefault()
      onEscape()
    }
    if (e.key === "Enter" && allowEnter && onEnter) {
      e.preventDefault()
      onEnter()
    }
  }
}

export function FormAnswersList({ answers, fields, submissionId, onMutate }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<unknown>(null)
  const [saving, setSaving] = useState(false)

  const entries = Object.entries(answers)
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma resposta adicional do formulário.
      </p>
    )
  }

  const fieldById = new Map(fields.map((f) => [f.id, f]))

  async function handleSave() {
    if (!editingId) return
    const field = fieldById.get(editingId)
    if (!field) return
    const newValues = { ...answers, [editingId]: coerceValue(field, draft) }
    setSaving(true)
    const res = await updateLeadCustomFieldsAction({ submissionId, values: newValues })
    setSaving(false)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setEditingId(null)
    setDraft(null)
    showSuccess("Resposta atualizada.")
    onMutate()
  }

  function handleCancel() {
    setEditingId(null)
    setDraft(null)
  }

  function startEdit(id: string, raw: unknown) {
    if (saving) return
    setEditingId(id)
    if (Array.isArray(raw)) {
      setDraft(raw)
    } else {
      setDraft(raw ?? "")
    }
  }

  function renderEditor(field: FieldRef) {
    const label = field.label
    if (field.type === "long_text") {
      const onKeyDown = editorKeys({ onEscape: handleCancel, allowEnter: false })
      return (
        <div className="flex flex-col items-end gap-2">
          <textarea
            aria-label={label}
            value={String(draft ?? "")}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={saving}
            autoFocus
            className="w-full rounded border border-input bg-background px-2 py-1 text-sm"
          />
          <EditActions onConfirm={handleSave} onCancel={handleCancel} saving={saving} />
        </div>
      )
    }

    if (field.type === "single_choice") {
      const onKeyDown = editorKeys({ onEscape: handleCancel, onEnter: handleSave, allowEnter: true })
      return (
        <div className="flex flex-col items-end gap-2">
          <select
            aria-label={label}
            value={String(draft ?? "")}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={saving}
            autoFocus
            className="rounded border border-input bg-background px-2 py-1 text-sm"
          >
            {field.options?.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <EditActions onConfirm={handleSave} onCancel={handleCancel} saving={saving} />
        </div>
      )
    }

    if (field.type === "multi_choice") {
      const onKeyDown = editorKeys({ onEscape: handleCancel, allowEnter: false })
      const draftArray = Array.isArray(draft) ? draft.map(String) : []
      return (
        <fieldset className="space-y-2">
          <legend className="sr-only">{label}</legend>
          {field.options?.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 text-sm text-foreground"
            >
              <input
                type="checkbox"
                checked={draftArray.includes(opt.value)}
                disabled={saving}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...draftArray, opt.value]
                    : draftArray.filter((v) => v !== opt.value)
                  setDraft(next)
                }}
                onKeyDown={onKeyDown}
                className="size-4 rounded border-input text-primary focus-visible:ring-ring"
              />
              <span>{opt.label}</span>
            </label>
          ))}
          <EditActions onConfirm={handleSave} onCancel={handleCancel} saving={saving} />
        </fieldset>
      )
    }

    // short_text, email, phone, number, date
    const onKeyDown = editorKeys({ onEscape: handleCancel, onEnter: handleSave, allowEnter: true })
    return (
      <div className="flex flex-col items-end gap-2">
        <input
          type={inputTypeFor(field.type)}
          aria-label={label}
          value={String(draft ?? "")}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={saving}
          autoFocus
          className="w-full rounded border border-input bg-background px-2 py-1 text-sm"
        />
        <EditActions onConfirm={handleSave} onCancel={handleCancel} saving={saving} />
      </div>
    )
  }

  return (
    <dl className="space-y-4">
      {entries
        .map(([id, raw]) => {
          const field = fieldById.get(id)
          // DESIGN.md voice: don't leak implementation labels. A field
          // without a label shouldn't render its answer at all — the
          // form-builder must enforce labels before reaching this surface.
          const label = field?.label?.trim() || ""
          if (!label) return null
          const display = resolveValue(field, raw)
          const isEmpty = display === "—"
          const isEditing = editingId === id
          return (
            <div key={id} className="flex items-start justify-between gap-3">
              <dt className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              </dt>
              <dd className="text-right max-w-[60%]">
                {isEditing && field ? (
                  renderEditor(field)
                ) : (
                  <button
                    type="button"
                    aria-label={`Editar ${label}`}
                    disabled={saving}
                    onClick={() => startEdit(id, raw)}
                    className={`text-sm font-medium tabular-nums cursor-pointer hover:underline disabled:cursor-not-allowed disabled:opacity-50 ${
                      isEmpty ? "text-muted-foreground font-normal" : "text-foreground"
                    }`}
                  >
                    {display}
                  </button>
                )}
              </dd>
            </div>
          )
        })
        .filter(Boolean)}
    </dl>
  )
}
