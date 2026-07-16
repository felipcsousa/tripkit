"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { WhatsAppComposer } from "./whatsapp-composer"
import type { MessageComposeContext } from "@/domains/messaging"

const REASON_ID = "whatsapp-cta-reason"

export interface WhatsAppComposerTriggerProps {
  /**
   * The context the composer will render against. When `null`, the trigger
   * renders a disabled button with `disabledReason` shown underneath
   * instead of opening the composer — preventing callers from hand-rolling
   * a parallel "disabled CTA + reason" branch that drifts from the
   * enabled visual.
   */
  composeContext: MessageComposeContext | null
  /**
   * Optional explanation shown under a disabled button. Only renders when
   * `composeContext` is `null`.
   */
  disabledReason?: string
}

/**
 * Trigger button + surface host for the shared WhatsApp composer.
 * Encapsulates the open state so the host hero stays stateless. The
 * composer receives a fully-typed `MessageComposeContext` and is
 * responsible for fetching, rendering, editing, and composing the
 * wa.me URL — this trigger just opens the door.
 *
 * When the caller passes `composeContext: null`, the trigger renders a
 * disabled dark button plus a reason line so the disabled state stays
 * visually consistent with the enabled CTA.
 */
export function WhatsAppComposerTrigger({
  composeContext,
  disabledReason,
}: WhatsAppComposerTriggerProps) {
  const [open, setOpen] = React.useState(false)

  if (!composeContext) {
    return (
      <div className="space-y-2">
        <Button
          type="button"
          variant="dark"
          disabled
          aria-describedby={disabledReason ? REASON_ID : undefined}
          className={cn("w-full min-h-11 md:min-h-10")}
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          Conversar no WhatsApp
        </Button>
        {disabledReason && (
          <p
            id={REASON_ID}
            data-testid={REASON_ID}
            className="text-xs text-muted-foreground"
          >
            {disabledReason}
          </p>
        )}
      </div>
    )
  }

  return (
    <WhatsAppComposer
      composeContext={composeContext}
      open={open}
      onOpenChange={setOpen}
      trigger={(openFn) => (
        <Button
          type="button"
          variant="dark"
          onClick={openFn}
          className="w-full min-h-11 md:min-h-10"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          Conversar no WhatsApp
        </Button>
      )}
    />
  )
}