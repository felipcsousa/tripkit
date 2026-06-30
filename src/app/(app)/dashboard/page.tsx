import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
import { OnboardingChecklist } from "@/components/dashboard/onboarding-checklist"
import { buildOnboardingSteps } from "@/domains/dashboard"
import { loadDashboardData } from "@/domains/dashboard/server"
import { DashboardEmptyState } from "./_components/dashboard-empty-state"
import { DashboardActiveContent } from "./_components/dashboard-active-content"

export default async function DashboardPage() {
  const data = await loadDashboardData()

  if (data.isFirstRun) {
    return (
      <div className="space-y-6 md:space-y-8">
        <PageHeader
          title="Visão geral"
          description="Comece criando sua primeira viagem para captar viajantes."
          hidePrimaryAction
        />
        <DashboardEmptyState />
      </div>
    )
  }

  const headerDescription = `${data.metrics.publishedCount} ${
    data.metrics.publishedCount === 1 ? "viagem ativa" : "viagens ativas"
  } no momento.`

  const primaryAction = (
    <Button render={<Link href="/trips/new" />}>
      <Plus />
      Criar viagem
    </Button>
  )

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Visão geral"
        description={headerDescription}
        primaryAction={primaryAction}
      />
      <OnboardingChecklist steps={buildOnboardingSteps(data)} />
      <DashboardActiveContent data={data} />
    </div>
  )
}