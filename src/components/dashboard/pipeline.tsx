import { pipelineStages, pipelineConversionRate } from "@/lib/mock-data"

export function Pipeline() {
  return (
    <div>
      <ul className="space-y-3">
        {pipelineStages.map((stage) => (
          <li key={stage.key} className="grid grid-cols-[5.5rem_2.25rem_1fr_2.5rem] items-center gap-3">
            <span className="truncate text-[13px] text-muted-foreground">{stage.label}</span>
            <span className="text-right text-[13px] font-semibold tabular-nums text-foreground">
              {stage.count}
            </span>
            <div className="h-1.5 overflow-hidden rounded-full bg-progress-track">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${stage.percentage}%` }}
              />
            </div>
            <span className="text-right text-xs tabular-nums text-muted-foreground">
              {stage.percentage}%
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-baseline justify-between border-t border-border-subtle pt-3">
        <span className="text-xs text-muted-foreground">
          Conversão interesse &rarr; fechada
        </span>
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {pipelineConversionRate.toString().replace(".", ",")}%
        </span>
      </div>
    </div>
  )
}
