"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatRelativeTime } from "@/lib/format"
import type { WonWithoutPlanLead } from "./types"

interface WonWithoutPlanPanelProps {
  pendingLeads: WonWithoutPlanLead[]
  query?: string
}

const INITIAL_LIMIT = 5

/**
 * Alert panel shown above the receivables list for won leads that have no
 * active payment plan yet. Each row deep-links to the trip submissions
 * drawer so the agent can create the plan. The shared search `query`
 * filters by traveler or trip name; status/period filters never hide it.
 *
 * If the unfiltered list is empty the panel hides entirely. If the
 * unfiltered list has rows but the current search yields zero
 * matches, the panel stays mounted with counter `(0)` and an inline
 * hint so the agent can clear the filter and find their leads.
 */
export function WonWithoutPlanPanel({
  pendingLeads,
  query = "",
}: WonWithoutPlanPanelProps) {
  const [expanded, setExpanded] = useState(false)

  if (pendingLeads.length === 0) return null

  const q = query.trim().toLowerCase()
  const filtered = q
    ? pendingLeads.filter((lead) => {
        const name = lead.travelers?.full_name?.toLowerCase() ?? ""
        const trip = lead.trip_groups?.name?.toLowerCase() ?? ""
        return name.includes(q) || trip.includes(q)
      })
    : pendingLeads

  const visible = expanded ? filtered : filtered.slice(0, INITIAL_LIMIT)
  const hasMore = filtered.length > INITIAL_LIMIT
  const hasZeroMatches = filtered.length === 0

  return (
    <Panel
      title={
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="size-4 text-warning" aria-hidden="true" />
          Ganhos sem plano
        </span>
      }
      counter={filtered.length}
      className="border border-warning/20"
    >
      {hasZeroMatches ? (
        <p className="text-sm text-muted-foreground">
          Nenhum resultado para os filtros.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {visible.map((lead) => (
            <li
              key={lead.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {lead.travelers?.full_name}
                  </p>
                  <Badge
                    variant="outline"
                    className="border-warning/30 text-warning"
                  >
                    Sem plano
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {lead.trip_groups?.name} · {formatRelativeTime(lead.submitted_at)}
                </p>
              </div>
              <Button
                size="sm"
                className="min-h-11 md:min-h-9"
                render={
                  <Link
                    href={`/trips/${lead.trip_group_id}/submissions?submission=${lead.id}`}
                  />
                }
              >
                Criar plano
              </Button>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="mt-3">
          <Button
            variant="link"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? "Recolher" : "Ver todos"}
          </Button>
        </div>
      )}
    </Panel>
  )
}
