"use client"

import { useState, useTransition } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { RequiredIndicator } from "@/components/ui/required-indicator"
import { useMediaQuery } from "@/hooks/use-media-query"
import { createManualLeadAction } from "@/domains/leads/actions"
import type { TravelerMatchCandidate, TravelerDraft } from "@/domains/leads/schemas/traveler"
import type { ManualLeadConfirmInput, ManualLeadFirstStepInput } from "@/domains/leads/schemas/manual-lead"
import { TravelerMatchWarning } from "./traveler-match-warning"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripGroupId: string
}

interface FormState {
  fullName: string
  email: string
  phone: string
  partySize: number
  notes: string
}

const EMPTY_STATE: FormState = {
  fullName: "",
  email: "",
  phone: "",
  partySize: 1,
  notes: "",
}

const inputClass =
  "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-11 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"

const textareaClass =
  "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 flex min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50"

function buildPayload(tripGroupId: string, state: FormState): ManualLeadFirstStepInput {
  return {
    trip_group_id: tripGroupId,
    fixed: {
      full_name: state.fullName,
      email: state.email,
      phone: state.phone,
      party_size: state.partySize,
      ...(state.notes ? { notes: state.notes } : {}),
    },
    custom: {},
  }
}

function buildConfirmPayload(
  tripGroupId: string,
  state: FormState,
  candidate: TravelerMatchCandidate,
  sync: boolean
): ManualLeadConfirmInput {
  return {
    ...buildPayload(tripGroupId, state),
    confirm_reuse_traveler_id: candidate.id,
    sync_traveler_fields: sync,
  }
}

export function ManualLeadDrawer({ open, onOpenChange, tripGroupId }: Props) {
  const isDesktop = useMediaQuery("(min-width: 768px)")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop === true ? "right" : "bottom"}
        className="flex flex-col gap-4 p-6"
      >
        {open && <ManualLeadBody tripGroupId={tripGroupId} onClose={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}

function ManualLeadBody({ tripGroupId, onClose }: { tripGroupId: string; onClose: () => void }) {
  const [state, setState] = useState<FormState>(EMPTY_STATE)
  const [candidate, setCandidate] = useState<TravelerMatchCandidate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [phase, setPhase] = useState<"contact" | "reviewing-dedup">("contact")

  const draft: TravelerDraft = {
    full_name: state.fullName,
    email: state.email,
    phone: state.phone,
  }
  const canSubmit = !!state.fullName && !!state.email && !!state.phone && !pending

  function submit(payload: ManualLeadFirstStepInput | ManualLeadConfirmInput) {
    setError(null)
    startTransition(async () => {
      const result = await createManualLeadAction(payload)
      if ("needs_confirmation" in result) {
        setCandidate(result.candidate)
        setPhase("reviewing-dedup")
      } else if ("error" in result) {
        setError(result.error)
      } else {
        onClose()
      }
    })
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>Adicionar lead</SheetTitle>
        <SheetDescription>
          {phase === "contact" ? "Dados de contato" : "Confirmação de traveler"}
        </SheetDescription>
      </SheetHeader>

      {phase === "reviewing-dedup" && candidate ? (
        <TravelerMatchWarning
          candidate={candidate}
          draft={draft}
          onReuse={() => submit(buildConfirmPayload(tripGroupId, state, candidate, false))}
          onReuseAndSync={() => submit(buildConfirmPayload(tripGroupId, state, candidate, true))}
          onEdit={() => setPhase("contact")}
        />
      ) : (
        <ContactForm state={state} onChange={setState} />
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">{error}</p>
      )}

      <footer className="flex items-center justify-end gap-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {phase === "contact" ? (
          <>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="button" onClick={() => submit(buildPayload(tripGroupId, state))} disabled={!canSubmit}>
              {pending ? "Criando..." : "Criar lead"}
            </Button>
          </>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setPhase("contact")}>
            Voltar
          </Button>
        )}
      </footer>
    </>
  )
}

function ContactForm({ state, onChange }: { state: FormState; onChange: (next: FormState) => void }) {
  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    onChange({ ...state, [key]: value })
  }

  return (
    <div className="space-y-4">
      <Field label="Nome completo" required>
        <input aria-label="Nome completo" type="text" value={state.fullName}
          onChange={(e) => update("fullName", e.target.value)} maxLength={120} className={inputClass} />
      </Field>
      <Field label="Email" required>
        <input aria-label="Email" type="email" value={state.email}
          onChange={(e) => update("email", e.target.value)} maxLength={255} className={inputClass} />
      </Field>
      <Field label="Telefone / WhatsApp" required>
        <input aria-label="Telefone" type="tel" value={state.phone}
          onChange={(e) => update("phone", e.target.value)} maxLength={20} inputMode="tel" className={inputClass} />
      </Field>
      <Field label="Pessoas">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={() => update("partySize", Math.max(1, state.partySize - 1))}
            aria-label="Diminuir" className="min-h-11 min-w-11">−</Button>
          <span className="w-8 text-center" aria-live="polite">{state.partySize}</span>
          <Button type="button" variant="outline" onClick={() => update("partySize", Math.min(99, state.partySize + 1))}
            aria-label="Aumentar" className="min-h-11 min-w-11">+</Button>
        </div>
      </Field>
      <Field label="Observação">
        <textarea aria-label="Observação" value={state.notes}
          onChange={(e) => update("notes", e.target.value)} maxLength={1000} rows={3} className={textareaClass} />
      </Field>
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1 text-sm font-medium">
        {label}
        {required && <RequiredIndicator />}
      </label>
      {children}
    </div>
  )
}