import Link from "next/link"
import { Check, Circle } from "lucide-react"
import { cn } from "@/lib/utils"
import type { OnboardingStep } from "@/domains/dashboard"

export type { OnboardingStep }

interface OnboardingChecklistProps {
  steps: OnboardingStep[]
  className?: string
}

/**
 * Dashboard onboarding checklist. Renders the next incomplete steps as
 * deep-linkable actions; hides itself entirely once every step is done.
 *
 * The step list is derived deterministically from real state by the caller
 * (no internal state) — see the dashboard page for the funnel-based steps
 * (create → publish → capture → close).
 */
export function OnboardingChecklist({ steps, className }: OnboardingChecklistProps) {
  if (steps.every((s) => s.done)) return null

  const remaining = steps.filter((s) => !s.done).length

  return (
    <section
      className={cn(
        "rounded-2xl border border-border-subtle bg-card p-5 md:px-6",
        className,
      )}
      aria-label="Próximos passos"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          Próximos passos
        </h2>
        <span className="text-xs tabular-nums text-muted-foreground">
          {remaining} restante{remaining === 1 ? "" : "s"}
        </span>
      </div>
      <ul className="mt-3 space-y-1">
        {steps.map((step) => {
          const content = (
            <span className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors md:min-h-0">
              {step.done ? (
                <Check
                  data-testid="step-done"
                  className="size-4 shrink-0 text-success"
                  aria-hidden
                />
              ) : (
                <Circle
                  data-testid="step-pending"
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              )}
              <span
                className={cn(
                  step.done
                    ? "text-muted-foreground line-through"
                    : "text-foreground"
                )}
              >
                {step.label}
              </span>
            </span>
          )
          return (
            <li key={step.label}>
              {step.done ? (
                content
              ) : (
                <Link
                  href={step.href}
                  className="block rounded-lg transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {content}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}