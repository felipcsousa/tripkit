import { Panel } from "@/components/ui/panel"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import type { OperationalOnboardingState } from "@/domains/dashboard"

interface OperationalOnboardingPanelProps {
  state: OperationalOnboardingState
}

/**
 * Dashboard surface that points the operator at the single next
 * operational milestone (M1..M6). When every milestone is done the panel
 * renders `null` so the dashboard chrome stays clean — there is nothing
 * left to recommend.
 *
 * Composition uses only locked primitives (`Panel`, `PanelActionLink`)
 * and the pt-BR copy already authored by the operational-onboarding
 * domain module. No new tokens, no new typography roles, no card-grid.
 */
export function OperationalOnboardingPanel({ state }: OperationalOnboardingPanelProps) {
  if (state.currentMilestone === "complete" || state.nextAction === null) {
    return null
  }

  const { nextAction } = state
  const milestoneLabel = state.milestones[state.currentMilestone].label

  return (
    <section
      aria-label={`Próximo passo operacional: ${milestoneLabel}`}
      className="border-t border-border-hairline py-6 md:py-8"
    >
      <Panel
        title={nextAction.label}
        description={milestoneLabel}
        action={
          <PanelActionLink
            href={nextAction.href}
            data-testid={nextAction.testId}
            className="min-h-11 md:min-h-9 inline-flex items-center"
          >
            {nextAction.label}
          </PanelActionLink>
        }
      >
        <p className="text-sm text-muted-foreground">
          Continue de onde parou. Este passo destrava o próximo indicador
          do painel operacional.
        </p>
      </Panel>
    </section>
  )
}