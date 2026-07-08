"use client"

import { useState } from "react"
import {
  statusLabel,
  CONTACT_METHOD_VALUES,
  LOSS_REASON_VALUES,
  type ActivityEntry,
} from "@/domains/leads"
import { formatRelativeTime } from "@/lib/format"
import { showSuccess, showError } from "@/lib/feedback"
import {
  createLeadNoteAction,
  updateLeadNoteAction,
  deleteLeadNoteAction,
} from "@/domains/leads/actions"
import { Button } from "@/components/ui/button"
import { formatMetadataChips } from "./metadata-chips"
import { getStatusColor } from "./status-color"

const VALID_CONTACT_METHODS = new Set(CONTACT_METHOD_VALUES as readonly string[])
const VALID_LOSS_REASONS = new Set(LOSS_REASON_VALUES as readonly string[])
const NOTE_MAX_LENGTH = 2000

interface ActivityTimelineProps {
  activity: ActivityEntry[]
  submissionId: string
  onMutate: () => void
}

/**
 * Shared scaffold for a timeline entry: the dot marker on the left and the
 * vertical connector line that links consecutive entries. Both note and
 * transition entries render their content inside this wrapper so the
 * scaffold isn't duplicated.
 */
function TimelineRow({
  dotClassName,
  isLast,
  children,
}: {
  dotClassName: string
  isLast: boolean
  children: React.ReactNode
}) {
  return (
    <li className="relative pl-7">
      <span
        aria-hidden="true"
        className={`absolute left-[10px] top-1 size-3.5 rounded-full border-2 border-card ${dotClassName}`}
      />
      {!isLast && (
        <span
          aria-hidden="true"
          className="absolute left-[16px] top-5 bottom-0 -mb-4 w-0.5 rounded-full bg-border"
        />
      )}
      {children}
    </li>
  )
}

type Mode =
  | { kind: "idle" }
  | { kind: "editing"; id: string; draft: string }
  | { kind: "deleting"; id: string }

export function ActivityTimeline({ activity, submissionId, onMutate }: ActivityTimelineProps) {
  const [mode, setMode] = useState<Mode>({ kind: "idle" })
  const [draftBody, setDraftBody] = useState("")
  const [busy, setBusy] = useState(false)

  async function handleCreate() {
    const body = draftBody.trim()
    if (!body) return
    setBusy(true)
    const res = await createLeadNoteAction({ submissionId, body })
    setBusy(false)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setDraftBody("")
    showSuccess("Nota adicionada.")
    onMutate()
  }

  function startEdit(id: string, body: string) {
    setMode({ kind: "editing", id, draft: body })
  }

  function cancelEdit() {
    setMode({ kind: "idle" })
  }

  async function handleSaveEdit() {
    if (mode.kind !== "editing") return
    const body = mode.draft.trim()
    if (!body) return
    setBusy(true)
    const res = await updateLeadNoteAction({ noteId: mode.id, body })
    setBusy(false)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setMode({ kind: "idle" })
    showSuccess("Nota atualizada.")
    onMutate()
  }

  function startDelete(id: string) {
    setMode({ kind: "deleting", id })
  }

  function cancelDelete() {
    setMode({ kind: "idle" })
  }

  async function handleConfirmDelete() {
    if (mode.kind !== "deleting") return
    setBusy(true)
    const res = await deleteLeadNoteAction({ noteId: mode.id })
    setBusy(false)
    if (!res.ok) {
      showError(res.error)
      return
    }
    setMode({ kind: "idle" })
    showSuccess("Nota excluída.")
    onMutate()
  }

  type NoteEntry = Extract<ActivityEntry, { kind: "note" }>

  function renderNoteContent(entry: NoteEntry) {
    switch (mode.kind) {
      case "editing":
        if (mode.id !== entry.id) break
        return (
          <div className="space-y-2">
            <textarea
              aria-label="Editar nota"
              value={mode.draft}
              onChange={(e) =>
                setMode({ kind: "editing", id: entry.id, draft: e.target.value.slice(0, NOTE_MAX_LENGTH) })
              }
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation()
                  e.preventDefault()
                  cancelEdit()
                }
              }}
              maxLength={NOTE_MAX_LENGTH}
              className="min-h-[64px] w-full resize-y rounded-lg border border-border bg-card p-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                onClick={handleSaveEdit}
                disabled={busy || mode.draft.trim().length === 0}
              >
                {busy ? "Salvando..." : "Salvar"}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={cancelEdit}
                disabled={busy}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )
      case "deleting":
        if (mode.id !== entry.id) break
        return (
          <div
            role="alertdialog"
            aria-label="Confirmar exclusão de nota"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation()
                e.preventDefault()
                cancelDelete()
              }
            }}
            className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
          >
            <p className="text-sm text-foreground">Tem certeza?</p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="destructive-solid"
                onClick={handleConfirmDelete}
                disabled={busy}
              >
                {busy ? "Excluindo..." : "Excluir"}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={cancelDelete}
                disabled={busy}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )
    }
    return (
      <div className="space-y-0.5">
        <p className="text-sm text-foreground">{entry.body}</p>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="font-mono">{entry.authorName ?? "—"}</span>
          <span aria-hidden="true">·</span>
          <span
            className="font-mono"
            title={new Date(entry.createdAt).toLocaleString("pt-BR")}
          >
            {formatRelativeTime(entry.createdAt)}
          </span>
        </div>
        <div className="flex items-center gap-2 pt-0.5">
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => startEdit(entry.id, entry.body)}
          >
            Editar
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => startDelete(entry.id)}
          >
            Excluir
          </Button>
        </div>
      </div>
    )
  }

  return (
    <section className="border-t border-border-hairline pt-4">
      <div className="flex items-baseline gap-2 mb-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Atividade
        </h3>
        {activity.length > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground">{activity.length}</span>
        )}
      </div>
      {activity.length === 0 ? null : (
        <ol className="space-y-4">
          {activity.map((entry, idx) => {
            const isLast = idx === activity.length - 1
            if (entry.kind === "note") {
              return (
                <TimelineRow key={entry.id} dotClassName="bg-muted-foreground" isLast={isLast}>
                  {renderNoteContent(entry)}
                </TimelineRow>
              )
            }
            const chips = formatMetadataChips(entry.metadata, {
              contactMethods: VALID_CONTACT_METHODS,
              lossReasons: VALID_LOSS_REASONS,
            })
            const fromLabel = entry.fromStatus ? statusLabel(entry.fromStatus) : "(início)"
            return (
              <TimelineRow
                key={entry.id}
                dotClassName={getStatusColor(entry.toStatus).bg}
                isLast={isLast}
              >
                <p className="text-sm text-foreground">
                  <span
                    className={
                      entry.fromStatus
                        ? "text-muted-foreground"
                        : "text-muted-foreground italic"
                    }
                  >
                    {fromLabel}
                  </span>
                  <span className="mx-1.5 text-muted-foreground">→</span>
                  <span className="font-medium">{statusLabel(entry.toStatus)}</span>
                  <span className="mx-1.5 text-border-subtle">·</span>
                  <span className="font-mono text-muted-foreground">
                    <span title={new Date(entry.changedAt).toLocaleString("pt-BR")}>
                      {formatRelativeTime(entry.changedAt)}
                    </span>
                  </span>
                </p>
                {chips.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {chips.map((c, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-muted px-1.5 py-0.5 text-[11px] text-foreground"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </TimelineRow>
            )
          })}
        </ol>
      )}
      <div className="mt-4">
        <textarea
          aria-label="Adicionar nota"
          value={draftBody}
          onChange={(e) => setDraftBody(e.target.value.slice(0, NOTE_MAX_LENGTH))}
          maxLength={NOTE_MAX_LENGTH}
          placeholder="Escreva uma nota..."
          className="min-h-[64px] w-full resize-y rounded-lg border border-border bg-card p-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="mt-2 flex justify-end">
          <Button type="button" variant="dark" onClick={handleCreate} disabled={busy}>
            {busy ? "Salvando..." : "Salvar nota"}
          </Button>
        </div>
      </div>
    </section>
  )
}
