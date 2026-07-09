import { MessageCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatRelativeTime } from "@/lib/format"
import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import { avatarColor } from "@/lib/initials"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { LeadTemplatePickerButton } from "@/components/messaging/lead-template-picker-button"

interface Props {
  fullName: string
  email: string
  phone: string
  submittedAt: string
  currentStatus: SubmissionStatus
  statusSince: string
  source: "public_form" | "manual"
}

const STALE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000

function isStatusStale(statusSince: string): boolean {
  return Date.now() - new Date(statusSince).getTime() > STALE_THRESHOLD_MS
}

export function LeadDrawerHero({ fullName, email, submittedAt, phone, currentStatus, statusSince, source }: Props) {
  const isStale = isStatusStale(statusSince)
  const waHref = buildWhatsAppUrl({
    phone,
    message: `Oi ${fullName.split(" ")[0] ?? fullName}, tudo bem?`,
  })

  return (
    <div className="pb-5 pt-4 md:pt-5">
      <div className="flex items-start gap-3 pr-10">
        <div
          aria-hidden="true"
          className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${avatarColor(fullName)}`}
        >
          {fullName.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-normal tracking-tight truncate text-balance">{fullName}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground truncate">{email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
            <span className={`font-medium ${isStale ? "text-destructive" : "text-muted-foreground"}`}>
              {statusLabel(currentStatus)}{" "}
              <span className="font-mono">{formatRelativeTime(statusSince)}</span>
            </span>
            <span className="text-border-subtle">·</span>
            <span className="text-muted-foreground">
              manifestou <span className="font-mono">{formatRelativeTime(submittedAt)}</span>
            </span>
            {source === "manual" && (
              <>
                <span className="text-border-subtle">·</span>
                <Badge variant="secondary" size="sm">
                  Manual
                </Badge>
              </>
            )}
          </div>
        </div>
      </div>

      <Button
        size="default"
        variant="dark"
        render={
          <a
            href={waHref ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
          />
        }
        className="mt-5 w-full min-h-11 md:min-h-10"
      >
        <MessageCircle className="size-4" />
        Abrir conversa no WhatsApp
      </Button>

      <LeadTemplatePickerButton fullName={fullName} phone={phone} />
    </div>
  )
}
