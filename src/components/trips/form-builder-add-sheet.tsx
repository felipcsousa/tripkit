"use client"

import { useState, useTransition } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { addFormFieldAction } from "@/domains/trips/actions"
import type { FormFieldType } from "@/domains/trips"

interface Props {
  tripId: string
  nextSortOrder: number
  onDone: () => void
}

const types: { value: FormFieldType; label: string }[] = [
  { value: "short_text", label: "Texto curto" },
  { value: "long_text", label: "Texto longo" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Telefone" },
  { value: "number", label: "Número" },
  { value: "date", label: "Data" },
  { value: "single_choice", label: "Escolha única" },
  { value: "multi_choice", label: "Múltipla escolha" },
]

export function AddFieldSheet({ tripId, nextSortOrder, onDone }: Props) {
  const [type, setType] = useState<FormFieldType>("short_text")
  const [label, setLabel] = useState("")
  const [placeholder, setPlaceholder] = useState("")
  const [helpText, setHelpText] = useState("")
  const [required, setRequired] = useState(false)
  const [options, setOptions] = useState<{ value: string; label: string }[]>([])
  const [pending, startTransition] = useTransition()
  const needsOptions = type === "single_choice" || type === "multi_choice"

  const submit = () => {
    const formData = new FormData()
    formData.set("type", type)
    formData.set("label", label)
    formData.set("placeholder", placeholder)
    formData.set("helpText", helpText)
    formData.set("isRequired", required ? "on" : "")
    formData.set("sortOrder", String(nextSortOrder))
    if (needsOptions) formData.set("options", JSON.stringify(options))
    startTransition(async () => {
      const result = await addFormFieldAction(tripId, null, formData)
      if (!result?.error) onDone()
    })
  }

  return (
    <div className="space-y-4 pt-4">
      <div>
        <label className="text-sm font-medium">Tipo</label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {types.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`rounded-md border px-3 py-2 text-left text-sm ${
                type === t.value ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-sm font-medium">Rótulo</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      <div>
        <label className="text-sm font-medium">Placeholder (opcional)</label>
        <input value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} maxLength={200}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      <div>
        <label className="text-sm font-medium">Texto de ajuda (opcional)</label>
        <input value={helpText} onChange={(e) => setHelpText(e.target.value)} maxLength={500}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      {needsOptions && (
        <div>
          <label className="text-sm font-medium">Opções</label>
          <div className="mt-2 space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input value={opt.value}
                  onChange={(e) => {
                    const next = [...options]
                    next[idx] = { ...opt, value: e.target.value }
                    setOptions(next)
                  }}
                  placeholder="valor" className="h-9 w-1/3 rounded-md border border-input bg-card px-2 text-xs" />
                <input value={opt.label}
                  onChange={(e) => {
                    const next = [...options]
                    next[idx] = { ...opt, label: e.target.value }
                    setOptions(next)
                  }}
                  placeholder="rótulo" className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-xs" />
                <Button variant="ghost" size="icon" onClick={() => setOptions(options.filter((_, i) => i !== idx))}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setOptions([...options, { value: "", label: "" }])}>
              <Plus className="size-3.5" /> Adicionar opção
            </Button>
          </div>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        Campo obrigatório
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={submit} disabled={pending || !label || (needsOptions && options.length === 0)}>
          {pending ? "Salvando…" : "Adicionar"}
        </Button>
      </div>
    </div>
  )
}
