import { pipelineStages } from "@/lib/mock-data"
import { Separator } from "@/components/ui/separator"

export function Pipeline() {
  return (
    <div className="flex items-center gap-0">
      {pipelineStages.map((stage, index) => (
        <div key={stage.key} className="flex items-center">
          <div className="flex flex-col items-center gap-1.5 px-3">
            <span className="text-2xl font-semibold tracking-tight">{stage.count}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">{stage.label}</span>
          </div>
          {index < pipelineStages.length - 1 && (
            <Separator orientation="vertical" className="h-8" />
          )}
        </div>
      ))}
    </div>
  )
}
