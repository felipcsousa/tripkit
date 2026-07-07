"use client"

import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { SubmissionWithTraveler } from "@/domains/leads"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import { formatDateTime } from "@/lib/format"
import { LeadStatusChangeDropdown } from "./lead-status-change-dropdown"

interface Props {
  submission: SubmissionWithTraveler
  tripId: string
  onOpen: (id: string) => void
  selected?: boolean
  onToggleSelect?: (id: string) => void
}

export function SubmissionRow({ submission, onOpen, selected = false, onToggleSelect }: Props) {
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
  const firstName = t.full_name.split(" ")[0] ?? t.full_name

  return (
    <div
      data-status={status}
      className={cn(
        "flex items-center gap-2 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/30",
        isLost && "bg-accent-terracota-soft",
        isWon && "text-muted-foreground",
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
              emphasizeName
                ? "font-semibold text-foreground"
                : isWon
                  ? "font-normal"
                  : "font-medium text-foreground",
            )}
          >
            {t.full_name}
          </span>
          <SubmissionStatusBadge status={submission.status} />
          {customCount > 0 && (
            <span className="font-mono text-[10px] text-muted-foreground">
              · {customCount} {customCount === 1 ? "resposta" : "respostas"}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span className="font-mono">{t.email}</span>
          <span className="font-mono">{t.phone}</span>
          <span>{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</span>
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
        <MessageCircle className="size-4" aria-hidden="true" />
      </Button>
      <LeadStatusChangeDropdown
        submissionId={submission.id}
        travelerName={firstName}
        currentStatus={status}
        triggerClassName={cn(
          buttonVariants({ variant: "ghost", size: "icon-lg" }),
          "min-h-11 min-w-11 md:min-h-9 md:min-w-9",
        )}
        triggerAriaLabel="Mais ações"
        triggerContent={<MoreHorizontal className="size-4" aria-hidden="true" />}
      />
    </div>
  )
}
