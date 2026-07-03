import { Lock } from "lucide-react"
import type { FixedField } from "@/lib/fixed-fields"
import { RequiredIndicator } from "@/components/ui/required-indicator"

export function FormBuilderFixedCard({
  field,
}: {
  field: FixedField
}) {
  return (
    <div
      data-testid={`fixed-card-${field.id}`}
      data-fixed="true"
      data-sort-order={field.sortOrder}
      className="rounded-xl border border-border bg-surface-secondary px-4 py-3.5"
    >
      <div className="flex items-center gap-3">
        <span
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-background text-muted-foreground ring-1 ring-inset ring-border"
          aria-label="Campo fixo"
        >
          <Lock className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">
              {field.label}
            </span>
            {field.required && <RequiredIndicator />}
          </div>
          {field.helpText && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {field.helpText}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
