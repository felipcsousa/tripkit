"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import type { Database } from "@/integrations/supabase/types"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { showSuccess, showError } from "@/lib/feedback"
import { payInstallment } from "@/domains/payments/actions"
import { MarkAsPaidDialog } from "./mark-as-paid-dialog"

const ACTION_LABEL = "Registrar pagamento"

interface MarkAsPaidTriggerProps {
  installmentId: string
  amountCents: number
  paidMethod: Database["public"]["Enums"]["payment_method"]
  /**
   * Icon-only control for directory-table action columns.
   * design.md: Ghost for dense rows/toolbars; label via tooltip + aria-label.
   * Touch target ≥44px on mobile (min-h-11 min-w-11), icon-sm on desktop.
   */
  compact?: boolean
}

export function MarkAsPaidTrigger({
  installmentId,
  amountCents,
  paidMethod,
  compact = false,
}: MarkAsPaidTriggerProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleSuccess = () => {
    startTransition(async () => {
      const result = await payInstallment({
        installmentId,
        paidMethod,
      })
      if (result.ok) {
        showSuccess("Pagamento registrado.")
        setOpen(false)
        router.refresh()
      } else {
        showError(result.error)
      }
    })
  }

  const dialog = (
    <MarkAsPaidDialog
      open={open}
      onOpenChange={setOpen}
      onConfirm={handleSuccess}
      isSubmitting={isPending}
      amountCents={amountCents}
      paidAt={new Date().toISOString()}
      paidMethod={paidMethod}
    />
  )

  if (compact) {
    // Ghost = tertiary toolbar affordance (design.md §5 Buttons).
    // Visible label on hover/focus via Tooltip so icon-only stays clear.
    return (
      <>
        <TooltipProvider delay={200}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setOpen(true)}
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
        {dialog}
      </>
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-11 md:h-9"
        aria-label={ACTION_LABEL}
      >
        <Check className="size-3.5 stroke-[2]" aria-hidden="true" />
        <span className="hidden sm:inline">{ACTION_LABEL}</span>
      </Button>
      {dialog}
    </>
  )
}
