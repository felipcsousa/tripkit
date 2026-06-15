import { Check, Loader2, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error"

export function AutoSaveIndicator({
  status,
  error,
  className,
}: {
  status: AutoSaveStatus
  error: string | null
  className?: string
}) {
  // Don't render anything for the idle/no-error state. The indicator is
  // a presence, not a status bar — surfacing "ready" all the time just
  // adds visual noise.
  if (status === "idle" && !error) return null

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="auto-save-indicator"
      data-status={status}
      className={cn(
        "flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium",
        status === "saving" && "border-info/30 bg-info/10 text-info",
        status === "saved" && "border-success/30 bg-success/10 text-success",
        status === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
        className
      )}
    >
      {status === "saving" && (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          <span>Salvando…</span>
        </>
      )}
      {status === "saved" && (
        <>
          <Check className="size-3.5" aria-hidden="true" />
          <span>Salvo</span>
        </>
      )}
      {status === "error" && (
        <>
          <XCircle className="size-3.5" aria-hidden="true" />
          <span>{error ?? "Erro ao salvar"}</span>
        </>
      )}
    </div>
  )
}
