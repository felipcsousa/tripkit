"use client"

import { useState } from "react"
import Link from "next/link"
import { InsightCallout } from "@/components/ui/insight-callout"
import { Button } from "@/components/ui/button"
import { formatRelativeTime } from "@/lib/format"
import type { WonWithoutPlanLead } from "./types"

interface WonWithoutPlanPanelProps {
  pendingLeads: WonWithoutPlanLead[]
}

const INITIAL_LIMIT = 5

/**
 * Terracota insight callout shown above the receivables list for won leads
 * that have no active payment plan yet. Each row deep-links to the trip
 * submissions drawer so the agent can create the plan via a dark CTA.
 *
 * Intentionally independent of the list search/status filters: a zero-hit
 * table search must not hide or empty this operational alert (BUG-002).
 */
export function WonWithoutPlanPanel({
  pendingLeads,
}: WonWithoutPlanPanelProps) {
  const [expanded, setExpanded] = useState(false)

  if (pendingLeads.length === 0) return null

  const visible = expanded
    ? pendingLeads
    : pendingLeads.slice(0, INITIAL_LIMIT)
  const hasMore = pendingLeads.length > INITIAL_LIMIT
  const total = pendingLeads.length

  return (
    <InsightCallout
      label="Atenção · falta criar plano"
      headline={
        <>
          <span className="font-mono">{total}</span>{" "}
          {total === 1
            ? "cliente confirmou a viagem mas ainda não tem cronograma de pagamento."
            : "clientes confirmaram a viagem mas ainda não têm cronograma de pagamento."}
        </>
      }
    >
      <ul>
        {visible.map((lead) => (
          <li
            key={lead.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-accent-terracota-line py-3 first:border-t-0 first:pt-0"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-foreground">
                  {lead.travelers?.full_name}
                </p>
                <span className="inline-flex items-center rounded-full border border-accent-terracota-line bg-accent-terracota-soft px-2 py-0.5 text-[11px] font-medium text-accent-terracota">
                  Sem plano
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {lead.trip_groups?.name} · confirmado{" "}
                {formatRelativeTime(lead.submitted_at)}
              </p>
            </div>
            <Button
              variant="dark"
              size="sm"
              className="min-h-11 md:min-h-9"
              render={
                <Link
                  href={`/trips/${lead.trip_group_id}/submissions?submission=${lead.id}`}
                  aria-label={`Criar plano para ${lead.travelers?.full_name ?? "cliente"}`}
                />
              }
            >
              Criar plano
            </Button>
          </li>
        ))}
      </ul>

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
    </InsightCallout>
  )
}
