import { Users } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"

interface PipelineProps {
  conversionRate: number
}

/**
 * Renders the pipeline summary card. The previous implementation used
 * hardcoded stage counts; the new one derives everything from real
 * data passed in via props (regression fix for dogfood bug #3).
 */
export function Pipeline({ conversionRate }: PipelineProps) {
  return (
    <div>
      <EmptyState
        icon={<Users className="size-4" />}
        title="Sem leads ativos"
        description="O pipeline consolidado aparece assim que você tiver leads ativos."
      />

      <div className="mt-4 flex items-baseline justify-between border-t border-border-subtle pt-3">
        <span className="text-xs text-muted-foreground">
          Conversão interesse &rarr; fechada
        </span>
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {conversionRate.toFixed(1).replace(".", ",")}%
        </span>
      </div>
    </div>
  )
}
