"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Inbox, Share2, UserPlus, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { SubmissionRow } from "@/components/trips/submission-row"
import { SubmissionsBulkActionBar } from "@/components/trips/submissions-bulk-action-bar"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { ManualLeadDrawer } from "@/components/leads/manual-lead-drawer"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { FilterPill } from "@/components/ui/filter-pill"
import type { SubmissionWithTraveler } from "@/domains/leads"
import type { TripGroupStatus, FormFieldRow } from "@/domains/trips"
import { LEAD_STAGES, statusLabel, BULK_SELECTION_MAX } from "@/domains/leads"

interface Props {
  tripId: string
  initialSubmissions: SubmissionWithTraveler[]
  tripStatus: TripGroupStatus
  canCreateManual: boolean
  formFields: FormFieldRow[]
  // Deep-link seam (slice C): the page reads `?submission=<id>` from
  // `searchParams` and forwards the first segment here so the drawer
  // opens on mount when the URL carries the query. `null` / `undefined`
  // keeps the drawer closed on mount — the canonical "no link" shape.
  initialSubmissionId?: string | null
  initialStatusFilter?: FilterCriteria["status"]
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

// Deep-link seam (slice C): build the `?submission=<id>` URL by
// encoding only the id fragment against the trusted pathname from
// `usePathname()`. We never accept a full URL from any caller (the
// id is always a UUID-shaped string from the data layer), so the
// only untrusted surface is the id itself — `encodeURIComponent`
// neutralizes spaces / ampersands / quotes / angle brackets that a
// maliciously-crafted `?submission=…` payload could try to inject.
// `pathname` is also validated to start with `/` and contain no
// protocol prefix before we concatenate.
function buildSubmissionUrl(
  pathname: string,
  id: string,
  statusFilter: string | null
): string {
  const safePath = pathname.startsWith("/") ? pathname : "/"
  const params = new URLSearchParams()
  if (statusFilter) params.set("status", statusFilter)
  params.set("submission", id)
  return `${safePath}?${params.toString()}`
}

function buildFilterUrl(pathname: string, statusFilter: string | null): string {
  const safePath = pathname.startsWith("/") ? pathname : "/"
  if (!statusFilter) return safePath
  return `${safePath}?status=${encodeURIComponent(statusFilter)}`
}

export function SubmissionsTab({
  tripId,
  initialSubmissions,
  tripStatus,
  canCreateManual,
  formFields,
  initialSubmissionId = null,
  initialStatusFilter = null,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const reduceMotion = useReducedMotion()
  // Deep-link seam (slice C): when the page is reached at
  // `/trips/<id>/submissions?submission=<id>`, `initialSubmissionId`
  // arrives as a string and seeds `openId` so the drawer opens on
  // mount. The page already coerced array/missing shapes to `null`.
  const [openId, setOpenId] = useState<string | null>(initialSubmissionId)
  const [statusFilter, setStatusFilter] = useState<FilterCriteria["status"]>(initialStatusFilter)
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all")
  const [query, setQuery] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showMoreFilters, setShowMoreFilters] = useState(false)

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

  function clearAllFilters() {
    setStatusFilter(null)
    setSourceFilter("all")
    setQuery("")
  }

  const hasActiveFilter = statusFilter !== null || sourceFilter !== "all" || query.trim() !== ""
  const hasMultipleSources = sourceCounts.public_form > 0 && sourceCounts.manual > 0
  const showSourceRow = hasMultipleSources && (showMoreFilters || sourceFilter !== "all")

  return (
    <section className="pt-4 md:pt-5">
      {/* Toolbar: search + primary actions on the same row to kill the
          gap the user reported. Primary CTA first (reading order),
          "Selecionar todos" second. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-sm md:w-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome ou email…"
            aria-label="Buscar interessados por nome ou email"
            className="h-11 w-full rounded-lg border border-input bg-card px-3.5 pr-9 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 flex min-h-8 min-w-8 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showCreateButton && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <UserPlus className="size-4" aria-hidden strokeWidth={2} />
              Adicionar interessado
            </Button>
          )}
          {!showCreateButton && tripStatus === "closed" && (
            <span className="text-xs text-muted-foreground">
              Viagem encerrada — sem novos interessados.
            </span>
          )}
          {filtered.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={selectAllVisible}>
              Selecionar todos (<span className="font-mono">{Math.min(filtered.length, BULK_SELECTION_MAX)}</span>)
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3">
        {/* Status group — always visible (primary triage axis) */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Status">
          <FilterPill active={!statusFilter} onClick={() => setStatusFilter(null)}>
            Todos <span className="font-mono">({initialSubmissions.length})</span>
          </FilterPill>
          {LEAD_STAGES.filter((s) => (counts[s.key] ?? 0) > 0).map((s) => (
            <FilterPill key={s.key} active={statusFilter === s.key} onClick={() => setStatusFilter(s.key)}>
              {statusLabel(s.key)} <span className="font-mono">({counts[s.key] ?? 0})</span>
            </FilterPill>
          ))}

          {/* Progressive disclosure for source filters. Only appears
              when there's a mix of sources — one source = no filter
              value. Active source filter keeps the row visible even
              after collapsing so the filter is never invisible. */}
          {hasMultipleSources && (
            <button
              type="button"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className="ml-1 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {showMoreFilters ? "Menos filtros" : "Mais filtros"}
            </button>
          )}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Source group — behind "Mais filtros". Uses "Todas" (fem) to
            disambiguate from status "Todos" (masc). Animated with height +
            opacity: 200ms enter (ease-out-quart), 150ms exit (~75%). */}
        <AnimatePresence initial={false}>
          {showSourceRow && (
            <motion.div
              key="source-filters"
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={
                reduceMotion
                  ? { opacity: 1 }
                  : { height: "auto", opacity: 1, transition: { duration: 0.2, ease: [0.25, 1, 0.5, 1] } }
              }
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { height: 0, opacity: 0, transition: { duration: 0.15, ease: [0.25, 1, 0.5, 1] } }
              }
              style={{ overflow: "hidden" }}
            >
              <div className="flex flex-wrap items-center gap-1.5 pt-2" role="group" aria-label="Fonte dos interessados">
                <FilterPill active={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
                  Todas <span className="font-mono">({initialSubmissions.length})</span>
                </FilterPill>
                <FilterPill active={sourceFilter === "public_form"} onClick={() => setSourceFilter("public_form")}>
                  Público <span className="font-mono">({sourceCounts.public_form})</span>
                </FilterPill>
                <FilterPill active={sourceFilter === "manual"} onClick={() => setSourceFilter("manual")}>
                  Manual <span className="font-mono">({sourceCounts.manual})</span>
                </FilterPill>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {filtered.length > BULK_SELECTION_MAX && (
          <p className="mt-2 text-xs text-muted-foreground">
            Seleção limitada a {BULK_SELECTION_MAX} interessados por lote.
          </p>
        )}
      </div>

      <h2 className="sr-only">Lista de interessados</h2>

      {filtered.length === 0 ? (
        initialSubmissions.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={<Share2 className="size-4" />}
              title="Nenhum interesse registrado ainda"
              description="Compartilhe o link público para começar a captar."
            />
          </div>
        ) : (
          <div className="mt-8">
            <EmptyState
              icon={<Inbox className="size-4" />}
              title="Nenhum interessado corresponde ao filtro"
              action={
                hasActiveFilter ? (
                  <Button type="button" variant="outline" size="sm" onClick={clearAllFilters}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          </div>
        )
      ) : (
        <div
          data-submission-list
          className={"mt-4 border-t border-border-hairline" + (visibleSelectedIds.size > 0 ? " pb-24 md:pb-20" : "")}
        >
          {filtered.map((s) => (
            <SubmissionRow
              key={s.id}
              submission={s}
              onOpen={(id) => {
                setOpenId(id)
                // Slice C: reflect the open drawer in the URL via
                // `router.replace` (not `push`) so the back button
                // returns to the previous real route, not the
                // drawer state. URL state is request-time, so this
                // also makes the page refresh-aware on refresh.
                router.replace(buildSubmissionUrl(pathname, id, statusFilter), { scroll: false })
              }}
              selected={visibleSelectedIds.has(s.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}

      {visibleSelectedIds.size > 0 && (
        <div
          data-sticky-wrapper
          // `z-10` = sticky CTA tier (AGENTS.md "Mobile UX" →
          // "Z-index scale"). The previous `z-30` was the FAB tier,
          // which placed the bar above mobile chrome it should never
          // overlap (bottom nav at `z-40`, sheet overlay at `z-50`).
          className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-10 mt-4 md:bottom-3"
        >
          <SubmissionsBulkActionBar
            selectedCount={visibleSelectedIds.size}
            hiddenByFilter={Math.max(0, selectedIds.size - visibleSelectedIds.size)}
            tripId={tripId}
            submissionIds={visibleSelectionIds}
            onClear={() => setSelectedIds(new Set())}
          />
        </div>
      )}

      <SubmissionsDrawer
        tripId={tripId}
        submissionId={openId}
        onClose={() => {
          setOpenId(null)
          // Slice C: strip the `?submission=` query when the drawer
          // closes. `router.replace` (not `push`) keeps the back
          // button on the real previous route, never on the drawer
          // state. `refresh` preserves the pre-slice behavior of
          // pulling fresh server data after a drawer session (it
          // mirrors the manual-lead close path below).
          router.replace(buildFilterUrl(pathname, statusFilter), { scroll: false })
          router.refresh()
        }}
      />

      {showCreateButton && (
        <ManualLeadDrawer
          open={createOpen}
          onOpenChange={closeCreate}
          tripGroupId={tripId}
          formFields={formFields}
        />
      )}
    </section>
  )
}