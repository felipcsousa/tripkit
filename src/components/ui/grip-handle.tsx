import { GripVertical } from "lucide-react"
import { cn } from "@/lib/utils"
import type { DraggableSyntheticListeners } from "@dnd-kit/core"

export function GripHandle({
  listeners,
  className,
}: {
  listeners?: DraggableSyntheticListeners
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label="Arrastar para reordenar"
      {...listeners}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground/50 transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  )
}
