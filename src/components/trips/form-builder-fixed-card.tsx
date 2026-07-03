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
      aria-label="Campo fixo"
      className="border-t border-border-hairline py-3 first:border-t-0"
    >
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {field.label}
        </span>
        {field.required && <RequiredIndicator />}
      </div>
      {field.helpText && (
        <p className="mt-0.5 text-xs text-muted-foreground/70">
          {field.helpText}
        </p>
      )}
    </div>
  )
}
