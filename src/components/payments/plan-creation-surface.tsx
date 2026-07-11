"use client"

import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
  ResponsiveConfirmHeader,
} from "@/components/ui/responsive-confirm"
import { PaymentPlanForm } from "@/components/payments/payment-plan-form"
import type { PaymentPlanFormFieldsInput } from "@/domains/payments"
import { fmtBRL } from "@/lib/brl"

const PLAN_FORM_ID = "plan-creation-form"

export type PlanCreationSurfaceProps = {
  open: boolean
  firstName: string
  totalCents: number
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
}

/**
 * Dedicated plan-creation surface. Single header band (title + total)
 * so we don't stack hairlines. Form body scrolls; footer stays sticky.
 */
export function PlanCreationSurface({
  open,
  firstName,
  totalCents,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
}: PlanCreationSurfaceProps) {
  return (
    <ResponsiveConfirm
      open={open}
      scrim="strong"
      showCloseButton={false}
      contentClassName="max-h-[min(85vh,640px)] gap-0 sm:max-h-[min(90vh,640px)]"
      onOpenChange={(next) => {
        if (next) return
        if (isSubmitting) return
        onOpenChange(false)
      }}
    >
      {/* One chrome band only — avoids double border under the title */}
      <ResponsiveConfirmHeader className="gap-2">
        <h2 className="text-base font-medium text-foreground">
          Plano de cobrança · {firstName}
        </h2>
        <div>
          <p
            className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-foreground"
            data-testid="plan-surface-total"
          >
            R$ {fmtBRL(totalCents)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            total fechado · valor travado
          </p>
        </div>
      </ResponsiveConfirmHeader>

      <ResponsiveConfirmBody className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <PaymentPlanForm
          formId={PLAN_FORM_ID}
          layout="surface"
          hideLockedTotal
          hideFooter
          totalCents={totalCents}
          onSubmit={onSubmit}
          isSubmitting={isSubmitting}
          submitLabel="Criar plano"
        />
      </ResponsiveConfirmBody>

      <ResponsiveConfirmFooter className="flex-row gap-2 border-t border-border-subtle pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          type="button"
          variant="ghost"
          className="flex-1"
          disabled={isSubmitting}
          onClick={() => onOpenChange(false)}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          form={PLAN_FORM_ID}
          className="flex-1"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Salvando…" : "Criar plano"}
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
