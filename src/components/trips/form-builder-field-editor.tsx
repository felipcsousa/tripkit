"use client"

import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { FormFieldType } from "@/domains/trips"

export type FormBuilderFieldPatch = Partial<{
  label: string
  help_text: string | null
  type: FormFieldType
  is_required: boolean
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
