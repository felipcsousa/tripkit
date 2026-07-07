interface FieldRef {
  id: string
  label: string
  type: string
  options?: Array<{ value: string; label: string }> | null
}

interface Props {
  answers: Record<string, unknown>
  fields: FieldRef[]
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

export function FormAnswersList({ answers, fields }: Props) {
  const entries = Object.entries(answers)
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma resposta adicional do formulário.
      </p>
    )
  }

  const fieldById = new Map(fields.map((f) => [f.id, f]))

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
          return (
            <div key={id} className="flex items-start justify-between gap-3">
              <dt className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
              </dt>
              <dd
                className={`text-sm font-medium text-right max-w-[60%] tabular-nums ${
                  isEmpty ? "text-muted-foreground font-normal" : "text-foreground"
                }`}
              >
                {display}
              </dd>
            </div>
          )
        })
        .filter(Boolean)}
    </dl>
  )
}