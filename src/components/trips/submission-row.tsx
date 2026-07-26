"use client"

import { useRouter } from "next/navigation"
import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { LeadStatusTransitionController } from "@/components/leads/lead-status-transition-controller"
import { type SubmissionWithTraveler } from "@/domains/leads"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import { formatDateTime } from "@/lib/format"
import { actionListRowClassName } from "@/components/ui/directory-table"
import { cn } from "@/lib/utils"

interface Props {
  submission: SubmissionWithTraveler
  onOpen: (id: string) => void
  selected?: boolean
  onToggleSelect?: (id: string) => void
}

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

  return (
    <div
      data-status={status}
      className={cn(
        // ActionList tokens: same hairline + hover family as DirectoryTable
        // rows, without forcing a multi-column grid (bulk + actions stay flex).
        actionListRowClassName,
        // DESIGN.md §6: no border-l accent stripe. Perdido badge + wash.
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
          <span className="font-mono">{formatDateTime(submission.submitted_at)}</span>
        </div>
      </button>
      <Button
        render={<a href={waHref ?? undefined} target="_blank" rel="noopener noreferrer" aria-label="Abrir conversa no WhatsApp" />}
        variant="ghost"
        size="icon-lg"
        className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
      >
        <MessageCircle className="size-4" aria-hidden="true" />
      </Button>
      <LeadStatusTransitionController
        submissionId={submission.id}
        travelerFirstName={t.full_name.split(" ")[0] ?? t.full_name}
        currentStatus={status}
        activePlanState="unknown"
        triggerClassName={cn(
          buttonVariants({ variant: "ghost", size: "icon-lg" }),
          "min-h-11 min-w-11 md:min-h-9 md:min-w-9",
        )}
        triggerAriaLabel="Mais ações"
        triggerContent={<MoreHorizontal className="size-4" aria-hidden="true" />}
        onComplete={() => router.refresh()}
      />
    </div>
  )
}
