import { Lock } from "lucide-react"
import type { FixedField } from "@/lib/fixed-fields"

const baseInput =
  "h-10 w-full rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground cursor-not-allowed"

export function FormBuilderFixedCard({
  field,
  index,
}: {
  field: FixedField
  index: number
}) {
  return (
    <div
      data-testid={`fixed-card-${field.id}`}
      data-fixed="true"
      data-sort-order={field.sortOrder}
      className="rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex size-6 items-center justify-center rounded bg-muted text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
        </span>
        <span className="text-sm font-medium">{field.label}</span>
        {field.required && (
          <span className="text-destructive" aria-label="Obrigatório">
            *
          </span>
        )}
        <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Fixo
        </span>
      </div>
      {field.helpText && (
        <p className="mt-1 text-xs text-muted-foreground">{field.helpText}</p>
      )}
      <div className="mt-3" aria-hidden="true">
        {field.type === "textarea" ? (
          <textarea
            disabled
            aria-label={field.label}
            className="h-20 w-full resize-none rounded-md border border-dashed border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground"
            tabIndex={-1}
          />
        ) : (
          <input
            type={field.type}
            disabled
            aria-label={field.label}
            className={baseInput}
            tabIndex={-1}
          />
        )}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Campo {index + 1} de 5 fixos · incluído automaticamente
      </p>
    </div>
  )
}
