"use client"

import { useRouter } from "next/navigation"
import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LEAD_STAGES, statusLabel, type SubmissionWithTraveler } from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { cn } from "@/lib/utils"

function fmt(d: string) {
  return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function whatsappLink(phone: string, name: string) {
  const digits = phone.replace(/\D/g, "")
  const text = encodeURIComponent(`Oi ${name.split(" ")[0]}, tudo bem?`)
  return `https://wa.me/55${digits}?text=${text}`
}

interface Props {
  submission: SubmissionWithTraveler
  tripId: string
  onOpen: (id: string) => void
}

export function SubmissionRow({ submission, tripId, onOpen }: Props) {
  const router = useRouter()
  const t = submission.travelers
  const customCount = Object.keys(submission.custom_field_values ?? {}).length

  return (
    <div className="flex items-center gap-2 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/30">
      <button onClick={() => onOpen(submission.id)} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{t.full_name}</span>
          <Badge variant={submission.status === "new" ? "default" : "secondary"} className="text-[10px]">
            {statusLabel(submission.status)}
          </Badge>
          {customCount > 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
              {customCount} custom
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span>{t.email}</span>
          <span>{t.phone}</span>
          <span>{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</span>
          <span>{fmt(submission.submitted_at)}</span>
        </div>
      </button>
      <Button
        render={<a href={whatsappLink(t.phone, t.full_name)} target="_blank" rel="noreferrer" />}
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
                await updateSubmissionStatusAction(submission.id, fd)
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
