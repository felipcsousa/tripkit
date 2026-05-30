import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Progress, ProgressTrack, ProgressIndicator } from "@/components/ui/progress"
import { mockGroups, formatCurrency, formatDate, type GroupStatus } from "@/lib/mock-data"

const statusConfig: Record<GroupStatus, { label: string; variant: "default" | "secondary" | "outline"; className?: string }> = {
  budget: { label: "Orcamento", variant: "secondary" },
  confirmed: { label: "Confirmado", variant: "default", className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  preparing: { label: "Em preparacao", variant: "outline" },
  traveling: { label: "Em viagem", variant: "default", className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  completed: { label: "Concluido", variant: "default", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
}

export function GroupsTable() {
  const activeGroups = mockGroups.filter((g) => g.status !== "completed")

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Grupo</TableHead>
          <TableHead>Data</TableHead>
          <TableHead>Viajantes</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Receita</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {activeGroups.map((group) => {
          const config = statusConfig[group.status]
          const revenuePercent = Math.round((group.revenue / group.targetRevenue) * 100)
          return (
            <TableRow key={group.id}>
              <TableCell>
                <div>
                  <p className="font-medium">{group.name}</p>
                  <p className="text-xs text-muted-foreground">{group.destination}</p>
                </div>
              </TableCell>
              <TableCell>
                <span className="text-sm">
                  {formatDate(group.departureDate)} - {formatDate(group.returnDate)}
                </span>
              </TableCell>
              <TableCell>
                <span className="text-sm">
                  {group.travelers}/{group.maxTravelers}
                </span>
              </TableCell>
              <TableCell>
                <Badge variant={config.variant} className={config.className}>
                  {config.label}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="space-y-1">
                  <span className="text-sm font-medium">{formatCurrency(group.revenue)}</span>
                  <Progress value={revenuePercent}>
                    <ProgressTrack className="h-1.5">
                      <ProgressIndicator />
                    </ProgressTrack>
                  </Progress>
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
