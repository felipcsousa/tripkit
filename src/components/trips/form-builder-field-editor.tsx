"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TYPE_LABEL, type FormFieldType } from "@/domains/trips"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

export type FormBuilderFieldPatch = Partial<{
  label: string
  help_text: string | null
  type: FormFieldType
  is_required: boolean
  options: { value: string; label: string }[] | null
}>

const TYPE_OPTIONS: { value: FormFieldType; label: string }[] = (
  Object.entries(TYPE_LABEL) as [FormFieldType, string][]
).map(([value, label]) => ({ value, label }))

function isChoiceType(t: string): boolean {
  return t === "single_choice" || t === "multi_choice"
}

/**
 * Generate a stable, unique-looking value for a new option. Not cryptographically
 * random — just unique enough for form submission. The agency can edit it later.
 */
function makeOptionValue(): string {
  return `opcao_${Math.random().toString(36).slice(2, 8)}`
}

function OptionsEditor({
  field,
  onPatch,
}: {
  field: FormFieldRow
  onPatch: (patch: FormBuilderFieldPatch) => void
}) {
  const options = field.options ?? []

  const add = () => {
    onPatch({ options: [...options, { value: makeOptionValue(), label: "" }] })
  }

  const remove = (idx: number) => {
    onPatch({ options: options.filter((_, i) => i !== idx) })
  }

  const update = (idx: number, patch: Partial<{ label: string }>) => {
    onPatch({
      options: options.map((opt, i) => (i === idx ? { ...opt, ...patch } : opt)),
    })
  }

  return (
    <div className="space-y-2" data-testid="options-editor">
      <label className="text-sm font-medium">Opções</label>
      {options.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Adicione ao menos uma opção para o viajante poder escolher.
        </p>
      ) : (
        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2 rounded-md border border-input bg-card px-3 py-2">
              <input
                value={opt.label}
                onChange={(e) => update(idx, { label: e.target.value })}
                placeholder={`Opção ${idx + 1}`}
                aria-label={`Opção ${idx + 1}`}
                className="h-7 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {opt.value ? (
                <span className="self-center font-mono text-[10px] text-muted-foreground/70">{opt.value}</span>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => remove(idx)}
                aria-label={`Remover opção ${idx + 1}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" onClick={add} type="button">
        <Plus className="size-3.5" /> Adicionar opção
      </Button>
    </div>
  )
}

export function FormBuilderFieldEditor({
  field,
  editorId,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow
  editorId?: string
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
}) {
  const showOptions = isChoiceType(field.type)
  const labelRef = useRef<HTMLInputElement>(null)
  // Move focus to the label input when the editor mounts. Keyboard users
  // who expand a card should land on the first editable field without an
  // extra Tab. (Workstream C, issue #2.)
  useEffect(() => {
    labelRef.current?.focus()
    labelRef.current?.select()
  }, [field.id])
  // One-shot auto-suggest: if the user blurs an empty label input, fill it
  // with a generated name like "Resposta curta 1". The flag prevents a
  // second suggestion when they clear and blur again. It resets when the
  // field identity changes (new field) or when the user types a value.
  const [autoLabeled, setAutoLabeled] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset one-shot flag when the editor switches fields
    setAutoLabeled(false)
  }, [field.id])
  const suggestedLabel = useMemo(() => {
    const typeKey = field.type as FormFieldType
    const typeLabel = TYPE_LABEL[typeKey] ?? typeKey
    return `${typeLabel} ${field.sort_order + 1}`
  }, [field.type, field.sort_order])
  return (
    <section
      role="region"
      aria-label={`Editar campo ${field.label}`}
      id={editorId}
      className="mt-4 space-y-4 border-t border-border pt-4"
      data-testid="field-editor"
    >
      <div>
        <label htmlFor={`label-${field.id}`} className="text-sm font-medium">Rótulo</label>
        <input
          id={`label-${field.id}`}
          ref={labelRef}
          defaultValue={field.label}
          maxLength={200}
          onChange={(e) => {
            onPatch({ label: e.target.value })
            if (autoLabeled) setAutoLabeled(false)
          }}
          onBlur={(e) => {
            if (e.target.value === "" && !autoLabeled) {
              onPatch({ label: suggestedLabel })
              setAutoLabeled(true)
            }
          }}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      <div>
        <label htmlFor={`help-${field.id}`} className="text-sm font-medium">Texto de ajuda</label>
        <input
          id={`help-${field.id}`}
          defaultValue={field.help_text ?? ""}
          maxLength={500}
          onChange={(e) => onPatch({ help_text: e.target.value || null })}
          placeholder="Adicionar texto de ajuda"
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {showOptions && <OptionsEditor field={field} onPatch={onPatch} />}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            id={`required-${field.id}`}
            type="checkbox"
            defaultChecked={field.is_required}
            onChange={(e) => onPatch({ is_required: e.target.checked })}
            className="size-4 rounded border-input"
          />
          <span>Obrigatório</span>
        </label>
        <div className="flex items-center gap-2">
          <label htmlFor={`type-${field.id}`} className="text-sm text-muted-foreground">Tipo de resposta</label>
          <select
            id={`type-${field.id}`}
            defaultValue={field.type}
            onChange={(e) => onPatch({ type: e.target.value as FormFieldType })}
            className="h-10 rounded-md border border-input bg-card px-2 text-sm"
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border pt-4">
        <button
          type="button"
          onClick={onArchive}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
          Arquivar
        </button>
        <Button onClick={onDone}>Concluído</Button>
      </div>
    </section>
  )
}
