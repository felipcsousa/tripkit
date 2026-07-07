"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TerminalTransitionConfirmationSheet } from "@/components/leads/terminal-transition-confirmation-sheet"
import { statusLabel, type SubmissionWithTraveler, type LeadStageKey, type TerminalTransitionMetadata } from "@/domains/leads"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"
import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

interface Props {
  submission: SubmissionWithTraveler
  onOpen: (id: string) => void
  selected?: boolean
  onToggleSelect?: (id: string) => void
}

// Drop the current status from the dropdown — the badge on the row
// already communicates it. Reduces noise; the operator doesn't have to
// scan past a disabled "Mover para X" item.
const DROPDOWN_TRANSITIONS: LeadStageKey[] = ["new", "contacted", "negotiating", "won", "lost"]

export function SubmissionRow({ submission, onOpen, selected = false, onToggleSelect }: Props) {
  const router = useRouter()
  const t = submission.travelers
  const customCount = Object.keys(submission.custom_field_values ?? {}).length
  const waHref = buildWhatsAppUrl({
    phone: t.phone,
    message: `Oi ${t.full_name.split(" ")[0] ?? t.full_name}, tudo bem?`,
  })

  const status = submission.status
  const isLost = status === "lost"
  const isWon = status === "won"
  const emphasizeName = isLost || status === "new"

  const [pendingConfirm, setPendingConfirm] = useState<"won" | "lost" | null>(null)

  async function handleStatusChange(toStatus: LeadStageKey, metadata: Record<string, unknown>) {
    const fd = new FormData()
    fd.set("toStatus", toStatus)
    fd.set("metadata", JSON.stringify(metadata))
    const result = await updateSubmissionStatusAction(submission.id, fd)
    if (isActionError(result)) {
      showError(result.error)
      return
    }
    showSuccess(`${t.full_name.split(" ")[0] ?? t.full_name} movido para ${statusLabel(toStatus)}`)
    setPendingConfirm(null)
    router.refresh()
  }

  function onMenuItemClick(target: LeadStageKey) {
    if (target === "won" || target === "lost") {
      setPendingConfirm(target)
      return
    }
    void handleStatusChange(target, {})
  }

  function confirmPending(metadata: TerminalTransitionMetadata) {
    if (!pendingConfirm) return Promise.resolve()
    return handleStatusChange(pendingConfirm, metadata)
  }

  return (
    <div
      data-status={status}
      className={cn(
        "flex items-center gap-2 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/30",
        // DESIGN.md §6 + parent Impeccable skill: border-l-* > 1px as
        // accent on list items is banned. The Perdido badge carries the
        // semantic; the row keeps a muted terracota wash but no stripe.
        isLost && "bg-accent-terracota-soft/50",
        isWon && "opacity-70",
      )}
    >
      {onToggleSelect && (
        <label className="flex min-h-11 min-w-11 items-center justify-center md:min-h-9 md:min-w-9">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect(submission.id)}
            aria-label={`Selecionar ${t.full_name}`}
            className="h-4 w-4"
          />
        </label>
      )}
      <button onClick={() => onOpen(submission.id)} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "truncate text-sm",
              emphasizeName ? "font-semibold" : isWon ? "font-normal text-muted-foreground" : "font-medium",
            )}
          >
            {t.full_name}
          </span>
          <SubmissionStatusBadge status={submission.status} />
          {customCount > 0 && (
            <span className="font-mono text-[10px] italic text-muted-foreground">
              ↳ {customCount} {customCount === 1 ? "resposta" : "respostas"}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {/* DESIGN.md §3 Mono rule: email + phone are stable identifiers
              and copy-paste targets → mono. */}
          <span className="font-mono">{t.email}</span>
          <span className="font-mono">{t.phone}</span>
          <span>
            {submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}
          </span>
          <span className="font-mono">{formatDateTime(submission.submitted_at)}</span>
        </div>
      </button>
      <Button
        render={<a href={waHref ?? undefined} target="_blank" rel="noopener noreferrer" />}
        variant="ghost"
        size="icon-lg"
        className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
        aria-label="Abrir conversa no WhatsApp"
      >
        <MessageCircle className="size-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-lg" }),
            "min-h-11 min-w-11 md:min-h-9 md:min-w-9",
          )}
          aria-label="Mais ações"
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {DROPDOWN_TRANSITIONS.filter((stage) => stage !== status).map((stage) => (
            <DropdownMenuItem key={stage} onClick={() => onMenuItemClick(stage)}>
              Mover para {statusLabel(stage)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {pendingConfirm && (
        <TerminalTransitionConfirmationSheet
          open
          targetStatus={pendingConfirm}
          subjectLabel={t.full_name}
          onOpenChange={(open) => {
            if (!open) setPendingConfirm(null)
          }}
          onConfirm={confirmPending}
        />
      )}
    </div>
  )
}
