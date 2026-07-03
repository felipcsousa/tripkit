"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Inbox, Share2, UserPlus } from "lucide-react"
import { SubmissionRow } from "@/components/trips/submission-row"
import { SubmissionsBulkActionBar } from "@/components/trips/submissions-bulk-action-bar"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { ManualLeadDrawer } from "@/components/leads/manual-lead-drawer"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import type { SubmissionWithTraveler } from "@/domains/leads"
import type { TripGroupStatus, FormFieldRow } from "@/domains/trips"
import { LEAD_STAGES, statusLabel, BULK_SELECTION_MAX } from "@/domains/leads"

interface Props {
  tripId: string
  initialSubmissions: SubmissionWithTraveler[]
  tripStatus: TripGroupStatus
  canCreateManual: boolean
  formFields: FormFieldRow[]
}

type SourceFilter = "all" | "public_form" | "manual"

interface FilterCriteria {
  status: SubmissionWithTraveler["status"] | null
  source: SourceFilter
  query: string
}

function filterSubmissions(
  submissions: SubmissionWithTraveler[],
  criteria: FilterCriteria
): SubmissionWithTraveler[] {
  const q = criteria.query.trim().toLowerCase()
  return submissions.filter((s) => {
    if (criteria.status && s.status !== criteria.status) return false
    if (criteria.source !== "all" && s.source !== criteria.source) return false
    if (q && !s.travelers.full_name.toLowerCase().includes(q) && !s.travelers.email.toLowerCase().includes(q)) return false
    return true
  })
}

function countByStatus(submissions: SubmissionWithTraveler[]): Record<string, number> {
  return submissions.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1
    return acc
  }, {})
}

function countBySource(submissions: SubmissionWithTraveler[]): Record<SourceFilter, number> {
  return submissions.reduce<Record<SourceFilter, number>>(
    (acc, s) => {
      if (s.source === "public_form" || s.source === "manual") {
        acc[s.source] = (acc[s.source] ?? 0) + 1
      }
      return acc
    },
    { all: submissions.length, public_form: 0, manual: 0 }
  )
}

export function SubmissionsTab({ tripId, initialSubmissions, tripStatus, canCreateManual, formFields }: Props) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<FilterCriteria["status"]>(null)
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all")
  const [query, setQuery] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const filtered = useMemo(
    () => filterSubmissions(initialSubmissions, { status: statusFilter, source: sourceFilter, query }),
    [initialSubmissions, statusFilter, sourceFilter, query]
  )
  const counts = useMemo(() => countByStatus(initialSubmissions), [initialSubmissions])
  const sourceCounts = useMemo(() => countBySource(initialSubmissions), [initialSubmissions])
  const showCreateButton = canCreateManual && tripStatus !== "closed"

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Replace the current selection with the first BULK_SELECTION_MAX ids
  // from the visible set. Destructive — does not merge with prior
  // selection — because "select all visible" is a one-shot reset to
  // the visible rows, not an additive operation.
  const selectAllVisible = () => {
    setSelectedIds(new Set(filtered.slice(0, BULK_SELECTION_MAX).map((s) => s.id)))
  }

  // Derive the visible slice of `selectedIds` on every render. When the
  // filter changes, ids that no longer match fall out of the visible
  // set — but the underlying `selectedIds` keeps them, so removing
  // the filter brings them back (non-destructive prune).
  const visibleSelectedIds = useMemo(() => {
    if (selectedIds.size === 0) return selectedIds
    const visibleIds = new Set(filtered.map((s) => s.id))
    return new Set([...selectedIds].filter((id) => visibleIds.has(id)))
  }, [selectedIds, filtered])

  // Array literal passed once per render — stable reference between
  // renders where visibleSelectedIds doesn't change. The bulk bar reads
  // the array but never mutates it (it's a server-action payload), so
  // referential changes between unrelated re-renders are harmless.
  const visibleSelectionIds = useMemo(() => Array.from(visibleSelectedIds), [visibleSelectedIds])

  function closeCreate() {
    setCreateOpen(false)
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-normal">Interessados</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {initialSubmissions.length === 0
              ? "Nenhum interessado cadastrado."
              : (<>
                <span className="font-mono">{initialSubmissions.length}</span> {initialSubmissions.length === 1 ? "interessado" : "interessados"} ·{" "}
                <span className="font-mono">{sourceCounts.manual}</span> {sourceCounts.manual === 1 ? "manual" : "manuais"} ·{" "}
                <span className="font-mono">{sourceCounts.public_form}</span> do formulário
              </>)}
          </p>
        </div>
        {showCreateButton && (
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <UserPlus className="size-4" aria-hidden strokeWidth={2} />
            Adicionar interessado
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome ou email…"
          className="h-9 w-64 rounded-md border border-input bg-card px-3 text-sm"
        />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Status">
          <FilterChip active={!statusFilter} onClick={() => setStatusFilter(null)}>
            Todos <span className="font-mono">({initialSubmissions.length})</span>
          </FilterChip>
          {LEAD_STAGES.map((s) => (
            <FilterChip key={s.key} active={statusFilter === s.key} onClick={() => setStatusFilter(s.key)}>
              {statusLabel(s.key)} <span className="font-mono">({counts[s.key] ?? 0})</span>
            </FilterChip>
          ))}
        </div>
        <div className="hidden md:block h-5 w-px bg-border-hairline" aria-hidden="true" />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Fonte dos interessados">
          <FilterChip active={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
            Fonte <span className="font-mono">({initialSubmissions.length})</span>
          </FilterChip>
          <FilterChip active={sourceFilter === "public_form"} onClick={() => setSourceFilter("public_form")}>
            Público <span className="font-mono">({sourceCounts.public_form})</span>
          </FilterChip>
          <FilterChip active={sourceFilter === "manual"} onClick={() => setSourceFilter("manual")}>
            Manual <span className="font-mono">({sourceCounts.manual})</span>
          </FilterChip>
        </div>
        {filtered.length > 0 && (
          <>
            <Button type="button" variant="outline" size="sm" onClick={selectAllVisible}>
              Selecionar todos (<span className="font-mono">{Math.min(filtered.length, BULK_SELECTION_MAX)}</span>)
            </Button>
            {filtered.length > BULK_SELECTION_MAX && (
              <span className="text-xs text-muted-foreground">
                Seleção limitada a {BULK_SELECTION_MAX} interessados por lote.
              </span>
            )}
          </>
        )}
      </div>

      {filtered.length === 0 ? (
        initialSubmissions.length === 0 ? (
          <EmptyState
            icon={<Share2 className="size-4" />}
            title="Nenhum interesse registrado ainda"
            description="Compartilhe o link público para começar a captar."
          />
        ) : (
          <EmptyState
            icon={<Inbox className="size-4" />}
            title="Nenhum interessado corresponde ao filtro"
          />
        )
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {filtered.map((s) => (
            <SubmissionRow
              key={s.id}
              submission={s}
              tripId={tripId}
              onOpen={setOpenId}
              selected={visibleSelectedIds.has(s.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}

      <SubmissionsBulkActionBar
        selectedCount={visibleSelectedIds.size}
        hiddenByFilter={Math.max(0, selectedIds.size - visibleSelectedIds.size)}
        tripId={tripId}
        submissionIds={visibleSelectionIds}
        onClear={() => setSelectedIds(new Set())}
      />

      <SubmissionsDrawer
        tripId={tripId}
        submissionId={openId}
        onClose={() => { setOpenId(null); router.refresh() }}
      />

      {showCreateButton && (
        <ManualLeadDrawer
          open={createOpen}
          onOpenChange={closeCreate}
          tripGroupId={tripId}
          formFields={formFields}
        />
      )}
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      aria-pressed={active}
      className={active ? "bg-foreground text-background font-medium" : "text-muted-foreground"}
    >
      {children}
    </Button>
  )
}