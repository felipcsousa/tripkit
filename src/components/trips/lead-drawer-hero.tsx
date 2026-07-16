import { Badge } from "@/components/ui/badge"
import { formatRelativeTime } from "@/lib/format"
import { avatarColor } from "@/lib/initials"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import type { MessageComposeContext } from "@/domains/messaging"
import { WhatsAppComposerTrigger } from "@/components/messaging/whatsapp-composer-trigger"

interface Props {
  fullName: string
  email: string
  phone: string
  /**
   * Trip name used to pre-fill the lead context (`{{viagem}}`).
   * When missing, the WhatsApp CTA is disabled with an explanation —
   * never fabricated with a placeholder.
   */
  tripName?: string
  submittedAt: string
  currentStatus: SubmissionStatus
  statusSince: string
  source: "public_form" | "manual"
}

const STALE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000

function isStatusStale(statusSince: string): boolean {
  return Date.now() - new Date(statusSince).getTime() > STALE_THRESHOLD_MS
}

export function LeadDrawerHero({
  fullName,
  email,
  phone,
  tripName,
  submittedAt,
  currentStatus,
  statusSince,
  source,
}: Props) {
  const isStale = isStatusStale(statusSince)
  const firstName = fullName.split(" ")[0] ?? fullName

  const trimmedPhone = phone.trim()
  const trimmedTrip = tripName?.trim() ?? ""
  const missingPhone = trimmedPhone.length === 0
  const missingTrip = trimmedTrip.length === 0
  const canCompose = !missingPhone && !missingTrip

  const disabledReason = missingPhone
    ? "Adicione um telefone antes de conversar no WhatsApp."
    : missingTrip
      ? "Sem viagem definida para este lead."
      : null

  const composeContext: MessageComposeContext | null = canCompose
    ? {
        context: "lead",
        phone: trimmedPhone,
        values: { nome: firstName, viagem: trimmedTrip },
      }
    : null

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

      <div className="mt-5 space-y-2">
        <WhatsAppComposerTrigger
          composeContext={composeContext}
          disabledReason={disabledReason ?? undefined}
        />
      </div>
    </div>
  )
}