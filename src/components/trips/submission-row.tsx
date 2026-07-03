"use client"

import { useRouter } from "next/navigation"
import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LEAD_STAGES, type SubmissionWithTraveler } from "@/domains/leads"
import { SubmissionStatusBadge } from "@/components/leads/submission-status-badge"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showError } from "@/lib/feedback"
import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

interface Props {
  submission: SubmissionWithTraveler
  tripId: string
  onOpen: (id: string) => void
  selected?: boolean
  onToggleSelect?: (id: string) => void
}

export function SubmissionRow({ submission, tripId, onOpen, selected = false, onToggleSelect }: Props) {
  const router = useRouter()
  const t = submission.travelers
  const customCount = Object.keys(submission.custom_field_values ?? {}).length
  const waHref = buildWhatsAppUrl({
    phone: t.phone,
    message: `Oi ${t.full_name.split(" ")[0] ?? t.full_name}, tudo bem?`,
  })

  const status = submission.status
  const isLost = status === "lost"
  const isNew = status === "new"
  const isWon = status === "won"
  const emphasizeName = isLost || isNew

  return (
    <div
      data-status={status}
      className={cn(
        "flex items-center gap-2 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/30",
        isLost && "border-l-2 border-accent-terracota-line bg-accent-terracota-soft/50 pl-3.5",
        isNew && "border-l-2 border-primary/50 pl-3.5",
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
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono">
              {customCount} custom
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span>{t.email}</span>
          <span>{t.phone}</span>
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
        <MessageCircle className="size-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "min-h-11 min-w-11 md:min-h-9 md:min-w-9")} aria-label="Mais ações">
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {LEAD_STAGES.map((stage) => (
            <DropdownMenuItem
              key={stage.key}
              disabled={stage.key === submission.status}
              onClick={async () => {
                const fd = new FormData()
                fd.set("toStatus", stage.key)
                const result = await updateSubmissionStatusAction(submission.id, fd)
                if (isActionError(result)) {
                  showError(result.error)
                  return
                }
                router.refresh()
              }}
            >
              Mover para {stage.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}