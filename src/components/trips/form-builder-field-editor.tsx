"use client"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { FormFieldType } from "@/domains/trips"

export type FormBuilderFieldPatch = Partial<{
  label: string
  help_text: string | null
  type: FormFieldType
  is_required: boolean
  options: { value: string; label: string }[] | null
}>

const TYPE_OPTIONS: { value: FormFieldType; label: string }[] = [
  { value: "short_text", label: "Resposta curta" },
  { value: "long_text", label: "Parágrafo" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Telefone" },
  { value: "number", label: "Número" },
  { value: "date", label: "Data" },
  { value: "single_choice", label: "Escolha única" },
  { value: "multi_choice", label: "Múltipla escolha" },
]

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

  const update = (idx: number, patch: Partial<{ value: string; label: string }>) => {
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
            <div key={idx} className="flex items-center gap-2">
              <input
                value={opt.value}
                onChange={(e) => update(idx, { value: e.target.value })}
                placeholder="valor"
                aria-label={`Valor da opção ${idx + 1}`}
                className="h-9 w-1/3 rounded-md border border-input bg-card px-2 text-xs"
              />
              <input
                value={opt.label}
                onChange={(e) => update(idx, { label: e.target.value })}
                placeholder="rótulo visível para o viajante"
                aria-label={`Rótulo da opção ${idx + 1}`}
                className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-xs"
              />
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
          defaultValue={field.label}
          maxLength={200}
          onChange={(e) => onPatch({ label: e.target.value })}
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
      <div>
        <label htmlFor={`type-${field.id}`} className="text-sm font-medium">Tipo</label>
        <select
          id={`type-${field.id}`}
          defaultValue={field.type}
          onChange={(e) => onPatch({ type: e.target.value as FormFieldType })}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
      {showOptions && <OptionsEditor field={field} onPatch={onPatch} />}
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
      <div className="flex items-center justify-between pt-2">
        <Button variant="ghost" size="sm" onClick={onArchive} aria-label="Arquivar">
          <Trash2 className="size-3.5" /> Arquivar
        </Button>
        <Button onClick={onDone} size="sm">Concluído</Button>
      </div>
    </section>
  )
}
