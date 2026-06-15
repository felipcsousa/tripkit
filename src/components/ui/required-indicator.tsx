import { cn } from "@/lib/utils"

export function RequiredIndicator({
  tone = "destructive",
  ariaLabel = "Obrigatório",
  className,
}: {
  tone?: "destructive" | "primary"
  ariaLabel?: string
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={ariaLabel}
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        tone === "destructive" ? "bg-destructive" : "bg-primary",
        className
      )}
    />
  )
}
