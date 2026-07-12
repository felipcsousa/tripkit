"use client"

import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  RegisterInstallmentPayment,
  type PaymentConfirmationView,
} from "@/components/payments/register-installment-payment"

const ACTION_LABEL = "Registrar pagamento"

interface MarkAsPaidTriggerProps extends PaymentConfirmationView {
  /**
   * Icon-only control for directory-table action columns.
   * design.md: Ghost for dense rows/toolbars; label via tooltip + aria-label.
   * Touch target ≥44px on mobile (min-h-11 min-w-11), icon-sm on desktop.
   */
  compact?: boolean
  onRegistered?: () => void | Promise<void>
}

export function MarkAsPaidTrigger({
  installmentId,
  position,
  amountCents,
  dueDate,
  paidMethod,
  travelerName,
  tripName,
  compact = false,
  onRegistered,
}: MarkAsPaidTriggerProps) {
  const router = useRouter()

  const trigger = compact
    ? (open: () => void) => (
        <TooltipProvider delay={200}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={open}
                  aria-label={ACTION_LABEL}
                  className="min-h-11 min-w-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground md:size-9 md:min-h-9 md:min-w-9"
                />
              }
            >
              <Check className="size-3.5 stroke-[2]" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6}>
              {ACTION_LABEL}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )
    : (open: () => void) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={open}
          className="h-11 md:h-9"
          aria-label={ACTION_LABEL}
        >
          <Check className="size-3.5 stroke-[2]" aria-hidden="true" />
          <span className="hidden sm:inline">{ACTION_LABEL}</span>
        </Button>
      )

  return (
    <RegisterInstallmentPayment
      installmentId={installmentId}
      position={position}
      amountCents={amountCents}
      dueDate={dueDate}
      paidMethod={paidMethod}
      travelerName={travelerName}
      tripName={tripName}
      trigger={trigger}
      onRegistered={onRegistered ?? (() => router.refresh())}
    />
  )
}
