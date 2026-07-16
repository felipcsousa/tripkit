"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { WhatsAppComposer } from "@/components/messaging/whatsapp-composer"
import type { MessageComposeContext } from "@/domains/messaging"
import { formatBRLFromCents, formatDate } from "@/lib/format"

const ACTION_LABEL = "Cobrar no WhatsApp"

export interface CollectOnWhatsappTriggerProps {
  phone: string
  /**
   * Traveler name used to pre-fill the cobranca context (`{{nome}}`).
   * When missing, the composer is forwarded with `nome: undefined` so
   * the strict renderer emits `missing_var` and the CTA is blocked —
   * the spec forbids fabricating a textual fallback here.
   */
  travelerName?: string
  /**
   * Trip name used to pre-fill the cobranca context (`{{viagem}}`).
   * Same rule as `travelerName`: forwarded as-is, never replaced by a
   * placeholder string.
   */
  tripName?: string
  amountCents: number
  dueDate: string
}

export function CollectOnWhatsappTrigger({
  phone,
  travelerName,
  tripName,
  amountCents,
  dueDate,
}: CollectOnWhatsappTriggerProps) {
  const [open, setOpen] = React.useState(false)

  const composeContext: MessageComposeContext = {
    context: "cobranca",
    phone,
    values: {
      nome: travelerName,
      viagem: tripName,
      valor: formatBRLFromCents(amountCents),
      vencimento: formatDate(dueDate),
    },
  }

  const trigger = (openFn: () => void) => (
    <TooltipProvider delay={200}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={openFn}
              aria-label={ACTION_LABEL}
              className="min-h-11 min-w-11 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground md:size-9 md:min-h-9 md:min-w-9"
            />
          }
        >
          <MessageCircle className="size-3.5 stroke-[2]" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={6}>
          {ACTION_LABEL}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )

  return (
    <WhatsAppComposer
      composeContext={composeContext}
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
    />
  )
}

