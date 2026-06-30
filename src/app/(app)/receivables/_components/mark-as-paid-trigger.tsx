"use client"

import { useState, useTransition } from "react"
import { Check } from "lucide-react"
import type { Database } from "@/integrations/supabase/types"
import { Button } from "@/components/ui/button"
import { showSuccess, showError } from "@/lib/feedback"
import { payInstallment } from "@/domains/payments/actions"
import { MarkAsPaidDialog } from "./mark-as-paid-dialog"

interface MarkAsPaidTriggerProps {
  installmentId: string
  amountCents: number
  paidMethod: Database["public"]["Enums"]["payment_method"]
}

export function MarkAsPaidTrigger({
  installmentId,
  amountCents,
  paidMethod,
}: MarkAsPaidTriggerProps) {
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
      } else {
        showError(result.error)
      }
    })
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-11 md:h-9"
        aria-label="Registrar pagamento"
      >
        <Check className="size-3.5 stroke-[2]" aria-hidden="true" />
        <span className="hidden sm:inline">Registrar pagamento</span>
      </Button>
      <MarkAsPaidDialog
        open={open}
        onOpenChange={setOpen}
        onConfirm={handleSuccess}
        isSubmitting={isPending}
        amountCents={amountCents}
        paidAt={new Date().toISOString()}
        paidMethod={paidMethod}
      />
    </>
  )
}
