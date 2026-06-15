"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { SubmissionRow } from "@/components/trips/submission-row"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { Button } from "@/components/ui/button"
import type { SubmissionWithTraveler } from "@/domains/leads"
import { LEAD_STAGES, statusLabel } from "@/domains/leads"

interface Props {
  tripId: string
  initialSubmissions: SubmissionWithTraveler[]
}

export function SubmissionsTab({ tripId, initialSubmissions }: Props) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  const filtered = initialSubmissions.filter((s) => {
    if (filter && s.status !== filter) return false
    if (query) {
      const q = query.toLowerCase()
      const t = s.travelers
      if (!t.full_name.toLowerCase().includes(q) && !t.email.toLowerCase().includes(q)) return false
    }
    return true
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome ou email…"
          className="h-9 w-64 rounded-md border border-input bg-card px-3 text-sm"
        />
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter(null)}
            aria-pressed={!filter}
            className={!filter ? "bg-muted font-medium text-foreground" : "text-muted-foreground"}
          >
            Todos ({initialSubmissions.length})
          </Button>
          {LEAD_STAGES.map((s) => {
            const count = initialSubmissions.filter((sub) => sub.status === s.key).length
            const isActive = filter === s.key
            return (
              <Button
                key={s.key}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFilter(s.key)}
                aria-pressed={isActive}
                className={isActive ? "bg-muted font-medium text-foreground" : "text-muted-foreground"}
              >
                {statusLabel(s.key)} ({count})
              </Button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
          {initialSubmissions.length === 0
            ? "Nenhum interesse registrado ainda. Compartilhe o link público para começar a captar."
            : "Nenhuma submissão corresponde ao filtro."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {filtered.map((s) => (
            <SubmissionRow key={s.id} submission={s} tripId={tripId} onOpen={setOpenId} />
          ))}
        </div>
      )}

      <SubmissionsDrawer
        tripId={tripId}
        submissionId={openId}
        onClose={() => { setOpenId(null); router.refresh() }}
      />
    </div>
  )
}
