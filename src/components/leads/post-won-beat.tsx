"use client"

import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { fmtBRL } from "@/lib/brl"
import { cn } from "@/lib/utils"

export type PostWonBeatProps = {
  open: boolean
  firstName: string
  closedCents: number
  fromStatus?: SubmissionStatus
  canCreatePlan: boolean
  busy?: boolean
  onCreatePlan: () => void
  onLater: () => void
}

export function PostWonBeat({
  open,
  firstName,
  closedCents,
  fromStatus,
  canCreatePlan,
  busy = false,
  onCreatePlan,
  onLater,
}: PostWonBeatProps) {
  const hasValue = closedCents > 0
  const createEnabled = hasValue && canCreatePlan && !busy
  const displayName = firstName.trim() || "Lead"

  return (
    <ResponsiveConfirm
      open={open}
      scrim="strong"
      showCloseButton={false}
      title={`${displayName} marcado como Ganho`}
      onOpenChange={(next) => {
        if (next) return
        if (busy) return
        onLater()
      }}
    >
      <ResponsiveConfirmBody className="flex flex-col gap-3">
        {fromStatus ? (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {statusLabel(fromStatus)}
            <span className="mx-1.5 text-muted-foreground" aria-hidden="true">
              →
            </span>
            <span className="font-sans text-xs font-semibold text-foreground">
              Ganho
            </span>
          </p>
        ) : null}

        {hasValue ? (
          <div
            // Remount on open so CSS enter animation re-runs; motion-reduce skips it.
            key={open ? "value-open" : "value-closed"}
            className={cn(
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both motion-safe:delay-[40ms]",
            )}
          >
            <p
              className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums"
              data-testid="post-won-closed-value"
            >
              R$ {fmtBRL(closedCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              valor fechado registrado
            </p>
          </div>
        ) : (
          <p className="text-sm text-destructive" role="alert">
            Não foi possível identificar o valor fechado. Ajuste o ganho e tente
            de novo.
          </p>
        )}

        <p className="font-display text-sm italic text-muted-foreground">
          Quer montar a cobrança agora?
        </p>
      </ResponsiveConfirmBody>

      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          className="flex-1"
          disabled={busy}
          onClick={onLater}
        >
          Depois
        </Button>
        <Button
          className="flex-1"
          disabled={!createEnabled}
          onClick={onCreatePlan}
        >
          Criar plano
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
