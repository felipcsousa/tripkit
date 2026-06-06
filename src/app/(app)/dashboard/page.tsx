import Link from "next/link"
import { CalendarDays, ChevronDown, Plus, Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { MetricCards } from "@/components/dashboard/metric-cards"
import { GroupsTable } from "@/components/dashboard/groups-table"
import { Pipeline } from "@/components/dashboard/pipeline"
import { PaymentsTable } from "@/components/dashboard/payments-table"
import { loadDashboardData } from "@/domains/trips/services/dashboard"

export default async function DashboardPage() {
  const { trips, metrics } = await loadDashboardData()
  const totalPipelineCount = metrics.pipelineCount

  return (
    <div className="space-y-6 md:space-y-7">
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline">
          <CalendarDays />
          {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
          <ChevronDown />
        </Button>
        <div className="flex items-center gap-2">
          <Link
            href="#"
            className="hidden size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:flex"
            aria-label="Notificações"
          >
            <Bell className="size-[18px] stroke-[1.75]" />
          </Link>
          <Button size="lg" render={<Link href="/trips/new" />}>
            <Plus />
            Criar viagem
          </Button>
        </div>
      </div>

      <MetricCards metrics={metrics} />

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel
          title="Grupos ativos"
          counter={trips.length}
          action={
            <Link
              href="/trips"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver todos
            </Link>
          }
          className="lg:col-span-3"
        >
          <GroupsTable trips={trips} />
        </Panel>
        <Panel
          title="Pipeline consolidado"
          counter={totalPipelineCount}
          action={
            <Link
              href="#"
              className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver detalhes
            </Link>
          }
          className="lg:col-span-2"
        >
          <Pipeline conversionRate={metrics.conversionRatePercent} />
        </Panel>
      </div>

      <Panel
        title="Recebimentos"
        action={
          <Link
            href="#"
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Ver todos
          </Link>
        }
      >
        <PaymentsTable monthlyRevenueCents={metrics.monthlyRevenueCents} />
      </Panel>
    </div>
  )
}
