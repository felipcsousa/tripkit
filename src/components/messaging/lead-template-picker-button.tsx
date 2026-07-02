"use client"

import * as React from "react"
import { MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TemplatePicker, type TemplatePickerState } from "./template-picker"
import { listTemplatesAction } from "@/domains/messaging/actions"

export interface LeadTemplatePickerButtonProps {
  fullName: string
  phone: string
}

/**
 * "Modelos" trigger for the lead drawer. Encapsulates the open state and a
 * one-shot templates fetch (via listTemplatesAction) so the host hero stays
 * stateless. Keeps the entry point contextual (at the contact moment) per
 * the design spec, instead of a standalone gallery page.
 *
 * State model:
 *   - `loading` until the action resolves
 *   - `loaded` with a list (possibly empty — genuine "no templates")
 *   - `error` with a localized message + retryable handler
 */
export function LeadTemplatePickerButton({
  fullName,
  phone,
}: LeadTemplatePickerButtonProps) {
  const [open, setOpen] = React.useState(false)
  const [state, setState] = React.useState<TemplatePickerState>({
    status: "loading",
  })

  // Drives the fetch: called once on first open and again whenever the
  // picker asks to retry after an error. `.catch` is defensive — server
  // actions surface their failure through the ActionResult contract, but
  // a transport-level rejection (e.g. network drop) would otherwise
  // leave the picker stuck on `loading` with no recovery path.
  function loadTemplates() {
    setState({ status: "loading" })
    void listTemplatesAction()
      .then((res) => {
        setState(
          res.ok
            ? { status: "loaded", templates: res.data }
            : { status: "error", error: res.error }
        )
      })
      .catch((err: unknown) => {
        setState({
          status: "error",
          error: "Não foi possível carregar os modelos. Tente novamente em alguns instantes.",
        })
        if (process.env.NODE_ENV !== "production") {
          // eslint-disable-next-line no-console
          console.error("[LeadTemplatePickerButton] loadTemplates failed", err)
        }
      })
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    // First open (status === "loading" — the initial state) and reopening
    // after a failed load (status === "error") both kick the fetch. The
    // "loaded" branch is sticky so a user who just dismissed the picker
    // to copy text from a template does not re-fetch on next open.
    if (next && (state.status === "loading" || state.status === "error")) {
      loadTemplates()
    }
  }

  const firstName =
    fullName.split(" ")[0]?.trim() || fullName.trim() || "Contato"

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="w-full min-h-11 md:min-h-10"
        onClick={() => handleOpenChange(true)}
      >
        <MessageSquare className="size-4" />
        Modelos
      </Button>
      <TemplatePicker
        state={state}
        onRetry={loadTemplates}
        open={open}
        onOpenChange={handleOpenChange}
        values={{ nome: firstName }}
        phone={phone}
        contactFirstName={firstName}
      />
    </>
  )
}
