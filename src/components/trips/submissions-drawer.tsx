"use client"

import { useEffect, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { ExternalLink, MessageCircle, Clock } from "lucide-react"
import { LEAD_STAGES, statusLabel, type SubmissionWithTraveler } from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"

interface OtherSubmission {
  id: string
  trip_group_id: string
  status: string
  submitted_at: string
  trip_groups: { name: string; slug: string; agency_id: string }
}

interface StatusHistoryRow {
  id: string
  from_status: string | null
  to_status: string
  changed_at: string
  changed_by_user_id: string | null
}

interface Props {
  tripId: string
  submissionId: string | null
  onClose: () => void
}

function fmt(d: string) {
  return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function whatsappLink(phone: string, name: string) {
  const digits = phone.replace(/\D/g, "")
  return `https://wa.me/55${digits}?text=${encodeURIComponent(`Oi ${name.split(" ")[0]}, tudo bem?`)}`
}

export function SubmissionsDrawer({ tripId, submissionId, onClose }: Props) {
  const [submission, setSubmission] = useState<SubmissionWithTraveler | null>(null)
  const [others, setOthers] = useState<OtherSubmission[]>([])
  const [history, setHistory] = useState<StatusHistoryRow[]>([])

  useEffect(() => {
    if (!submissionId) return
    let cancelled = false
    fetch(`/api/submissions/${submissionId}`)
      .then((r) => r.ok ? r.json() : Promise.reject(r))
      .then((data: { submission: SubmissionWithTraveler; others: OtherSubmission[]; history: StatusHistoryRow[] }) => {
        if (cancelled) return
        setSubmission(data.submission)
        setOthers(data.others)
        setHistory(data.history)
      })
      .catch(() => {
        if (cancelled) return
        setSubmission(null)
        setOthers([])
        setHistory([])
      })
    return () => { cancelled = true }
  }, [submissionId])

  const open = !!submissionId
  const loading = open && submission?.id !== submissionId

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Detalhes do lead</SheetTitle>
        </SheetHeader>
        {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>}
        {submission && (
          <div className="mt-4 space-y-6">
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Contato</h3>
              <p className="text-sm font-medium">{submission.travelers.full_name}</p>
              <p className="text-xs text-muted-foreground">{submission.travelers.email}</p>
              <p className="text-xs text-muted-foreground">{submission.travelers.phone}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button render={<a href={whatsappLink(submission.travelers.phone, submission.travelers.full_name)} target="_blank" rel="noreferrer" />} size="sm" variant="outline">
                  <MessageCircle className="size-3.5" /> WhatsApp
                </Button>
              </div>
            </section>

            {others.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">Outras viagens</h3>
                <div className="space-y-1.5">
                  {others.map((o) => (
                    <a
                      key={o.id}
                      href={`/trips/${o.trip_group_id}?tab=submissions`}
                      className="flex items-center justify-between rounded-md border border-border bg-background p-2.5 text-sm transition-colors hover:bg-muted/50"
                    >
                      <div>
                        <p className="font-medium">{o.trip_groups.name}</p>
                        <p className="text-xs text-muted-foreground">{fmt(o.submitted_at)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {statusLabel(o.status)}
                        <ExternalLink className="size-3" />
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Manifestação</h3>
              <p className="text-sm">{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</p>
              {submission.notes && <p className="text-xs text-muted-foreground">{submission.notes}</p>}
              {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
                <dl className="mt-2 space-y-1.5 text-sm">
                  {Object.entries(submission.custom_field_values).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2 border-b border-border pb-1.5 last:border-0">
                      <dt className="text-muted-foreground">{k.slice(0, 8)}…</dt>
                      <dd className="font-medium">{Array.isArray(v) ? v.join(", ") : String(v ?? "—")}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Status</h3>
              <div className="flex flex-wrap gap-1.5">
                {LEAD_STAGES.map((s) => (
                  <button
                    key={s.key}
                    onClick={async () => {
                      const fd = new FormData()
                      fd.set("toStatus", s.key)
                      await updateSubmissionStatusAction(submission.id, fd)
                      onClose()
                    }}
                    disabled={s.key === submission.status}
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      s.key === submission.status
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </section>

            {history.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">Histórico</h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {history.map((h) => (
                    <li key={h.id} className="flex items-center gap-1.5">
                      <Clock className="size-3" />
                      <span>{h.from_status ? statusLabel(h.from_status) : "(início)"} → {statusLabel(h.to_status)}</span>
                      <span>· {fmt(h.changed_at)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-[10px] text-muted-foreground">trip: {tripId.slice(0, 8)}…</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
