import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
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
          title="Bom dia."
          description="Comece criando sua primeira viagem para captar viajantes."
          editorial
          hidePrimaryAction
        />
        <DashboardEmptyState />
      </div>
    )
  }

  const pendingActions = buildOnboardingSteps(data).filter((s) => !s.done).length
  const headerDescription = (
    <>
      <span className="font-mono">{data.metrics.publishedCount}</span>{" "}
      {data.metrics.publishedCount === 1 ? "viagem ativa" : "viagens ativas"} ·{" "}
      <span className="font-mono">{pendingActions}</span>{" "}
      {pendingActions === 1 ? "ação pendente" : "ações pendentes"}
    </>
  )

  const primaryAction = (
    <Button render={<Link href="/trips/new" />}>
      <Plus aria-hidden="true" />
      Criar viagem
    </Button>
  )

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Bom dia."
        description={headerDescription}
        primaryAction={primaryAction}
        editorial
      />
      <DashboardActiveContent data={data} />
    </div>
  )
}
