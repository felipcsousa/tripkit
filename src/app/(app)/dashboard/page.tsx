import Link from "next/link"
import { CalendarDays, ChevronDown, Plus, Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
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

  const secondaryAction = (
    <Button
      render={<Link href="/trips" />}
      variant="ghost"
      size="icon-lg"
      className="hidden md:inline-flex"
      aria-label="Ver viagens em captação"
    >
      <Bell className="size-[18px] stroke-[1.75]" />
    </Button>
  )

  const meta = (
    <div className="flex">
      <Button variant="outline">
        <CalendarDays />
        {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        <ChevronDown />
      </Button>
    </div>
  )

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Visão geral"
        description={headerDescription}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        meta={meta}
      />
      <DashboardActiveContent data={data} />
    </div>
  )
}