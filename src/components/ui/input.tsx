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

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Compact height (h-9) instead of the default h-10. */
  compact?: boolean
}

function Input({ className, compact, ...props }: InputProps) {
  return (
    <input
      data-slot="input"
      className={cn(controlBase, compact ? "h-9 px-3" : "h-10 px-3", className)}
      {...props}
    />
  )
}

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlBase, "min-h-20 py-2 px-3", className)}
      {...props}
    />
  )
}

export { Input, Textarea }
