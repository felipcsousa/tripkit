import { cn } from "@/lib/utils"

/**
 * Shared base classes for text-like controls. Uses the locked control radius
 * (`rounded-lg`), the surface token (`bg-card`), and a consistent focus ring
 * (`--ring`). `aria-invalid` swaps the border/ring to destructive.
 *
 * Replaces ~10 hand-rolled input class strings that used the forbidden
 * `rounded-md`. See docs/design.md → "Shape Scale".
 */
const controlBase = cn(
  "w-full rounded-lg border border-input bg-card text-sm text-foreground",
  "transition-colors placeholder:text-muted-foreground",
  "focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  "aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30",
  "disabled:cursor-not-allowed disabled:opacity-50",
)

/**
 * Editorial input variant. Bottom-border only, no box, transparent bg so the
 * cream page background shows through. Used in settings forms where the form
 * sits directly on the page background and a box would feel heavy.
 *
 * Border uses `border-foreground/15` (warm, low-alpha ink) which matches the
 * hairline-section pattern. On focus, border darkens to full ink.
 */
const editorialBase = cn(
  "w-full border-0 border-b border-foreground/15 bg-transparent px-0 text-sm text-foreground",
  "rounded-none transition-colors placeholder:text-muted-foreground",
  "focus-visible:outline-none focus-visible:border-foreground",
  "aria-invalid:border-destructive focus-visible:aria-invalid:border-destructive",
  "disabled:cursor-not-allowed disabled:opacity-50",
)

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Compact height (h-9) instead of the default h-10. */
  compact?: boolean
  /** Editorial treatment: bottom-border only, no box, transparent bg. */
  variant?: "default" | "editorial"
}

function Input({ className, compact, variant = "default", ...props }: InputProps) {
  const base = variant === "editorial" ? editorialBase : controlBase
  return (
    <input
      data-slot="input"
      data-variant={variant}
      className={cn(base, compact ? "h-9 px-3" : variant === "editorial" ? "h-11" : "h-10 px-3", className)}
      {...props}
    />
  )
}

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  variant?: "default" | "editorial"
}

function Textarea({ className, variant = "default", ...props }: TextareaProps) {
  const base = variant === "editorial" ? editorialBase : controlBase
  return (
    <textarea
      data-slot="textarea"
      data-variant={variant}
      className={cn(base, variant === "editorial" ? "min-h-24 py-2" : "min-h-20 py-2 px-3", className)}
      {...props}
    />
  )
}

export { Input, Textarea }