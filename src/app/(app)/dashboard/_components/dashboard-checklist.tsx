import Link from "next/link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { OnboardingStep } from "@/domains/dashboard"

type DashboardChecklistProps = {
  title: string
  steps: OnboardingStep[]
}

export function DashboardChecklist({ title, steps }: DashboardChecklistProps) {
  const completed = steps.filter((s) => s.done).length
  const activeStep = steps.find((s) => !s.done)

  return (
    <section className="border-t border-border-hairline py-8 md:py-10">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-normal">{title}</h2>
        <span className="text-xs text-muted-foreground">
          <span className="font-mono">{completed}</span> de{" "}
          <span className="font-mono">{steps.length}</span> concluído
        </span>
      </div>
      <div className="flex flex-col">
        {steps.map((step, i) => {
          const isActive = step.label === activeStep?.label
          const prefix = String(i + 1).padStart(2, "0")
          return (
            <div
              key={step.label}
              className={cn(
                "flex items-center gap-4 border-t border-border-hairline py-3.5",
                isActive && "-ml-3 bg-primary/10 pl-3"
              )}
            >
              <span
                className={cn(
                  "font-mono text-sm",
                  step.done || isActive
                    ? "text-foreground"
                    : "text-muted-foreground/60"
                )}
              >
                {step.done ? `${prefix} ✓` : isActive ? `${prefix} →` : prefix}
              </span>
              <span
                className={cn(
                  "flex-1",
                  step.done && "text-muted-foreground line-through",
                  isActive && "font-medium",
                  !step.done && !isActive && "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
              {isActive && (
                <Button
                  variant="outline"
                  size="sm"
                  render={<Link href={step.href} />}
                >
                  Acessar
                </Button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
