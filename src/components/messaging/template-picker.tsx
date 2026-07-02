"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-is-mobile"
import {
  composeWhatsApp,
  groupTemplatesByCategory,
  type MessageTemplate,
} from "@/domains/messaging"
import { logTemplateComposedAction } from "@/domains/messaging/actions"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Static, localized copy for the picker's transient (loading / error)
 * states. Kept here rather than reading from `state.error` so the
 *   - error string from the server never reaches the DOM (defense in
 *     depth on top of the server-side `STATIC_ERRORS` allowlist);
 *   - copy is co-located with the UI surface it belongs to.
 */
const TRANSIENT_DESCRIPTIONS = {
  loading: "Carregando modelos...",
  error:
    "Não foi possível carregar os modelos. Tente novamente em alguns instantes.",
} as const

/**
 * Explicit state machine for the picker data: loading (skeleton) vs loaded
 * (possibly empty) vs error (retryable). Replaces the prior "templates?:
 * null | [] | [...]" nullable boolean model, which conflated loading with
 * empty and gave the picker no way to surface a real error.
 *
 * `error` is kept on the state only for diagnostic purposes (e.g. a
 * follow-up `console.error` if a creator needs it); the picker itself
 * does NOT render the string and the server contract already enforces a
 * static allowlist at the source.
 */
export type TemplatePickerState =
  | { status: "loading" }
  | { status: "loaded"; templates: MessageTemplate[] }
  | { status: "error"; error: string }

export interface TemplatePickerProps {
  state: TemplatePickerState
  onRetry: () => void
  open: boolean
  onOpenChange: (open: boolean) => void
  values: Record<string, unknown>
  phone: string
  contactFirstName?: string
}

export function TemplatePicker({
  state,
  onRetry,
  open,
  onOpenChange,
  values,
  phone,
  contactFirstName,
}: TemplatePickerProps) {
  const isMobile = useIsMobile()
  const side: "bottom" | "right" = isMobile ? "bottom" : "right"

  // Selected-state is isolated inside an inner component + `key={ids}`,
  // so the selection resets cleanly when the underlying list changes
  // (avoids a setState-in-effect cascade and keeps selection flow
  // local to the loaded-state branch).
  //
  // Why the `key` trick rather than an effect? Setting React state from
  // an effect to "reset" a component is a known anti-pattern (cascading
  // renders, race conditions on async data). Remounting the inner
  // component via a stable `key` derived from the data identity is the
  // idiomatic alternative: the new mount starts with the initial state
  // and the previous instance is discarded by React, with no setState
  // involved. The `key` string is the join of the loaded template ids,
  // which is stable as long as the data is stable.
  if (state.status === "loaded") {
    const ids = state.templates.map((t) => t.id).join("|")
    return (
      <TemplatePickerLoaded
        key={ids}
        templates={state.templates}
        open={open}
        onOpenChange={onOpenChange}
        values={values}
        phone={phone}
        contactFirstName={contactFirstName}
        side={side}
      />
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Enviar mensagem</SheetTitle>
          <SheetDescription>
            {TRANSIENT_DESCRIPTIONS[state.status]}
          </SheetDescription>
        </SheetHeader>

        {state.status === "loading" ? (
          <div className="flex-1 px-4 pb-4">
            <Skeleton className="mb-2 h-4 w-24" />
            <Skeleton className="mb-1 h-14 w-full rounded-lg" />
            <Skeleton className="mb-1 h-14 w-full rounded-lg" />
            <Skeleton className="mt-3 h-24 w-full rounded-lg" />
          </div>
        ) : (
          <div className="flex-1 px-4 pb-4">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={onRetry}
            >
              Tentar novamente
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

interface TemplatePickerLoadedProps {
  templates: MessageTemplate[]
  open: boolean
  onOpenChange: (open: boolean) => void
  values: Record<string, unknown>
  phone: string
  contactFirstName?: string
  side: "bottom" | "right"
}

function TemplatePickerLoaded({
  templates,
  open,
  onOpenChange,
  values,
  phone,
  contactFirstName,
  side,
}: TemplatePickerLoadedProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  const groups = React.useMemo(
    () => groupTemplatesByCategory(templates),
    [templates]
  )
  const selected =
    templates.find((t) => t.id === selectedId) ?? templates[0] ?? null

  // Single source of truth for the rendered text: composeWhatsApp runs the
  // engine once and returns the body it built, so preview === send text
  // holds by construction (no second render pass).
  const compose = React.useMemo(() => {
    if (!selected) return null
    return composeWhatsApp({
      template: { body: selected.body, variables: selected.variables },
      values,
      phone,
    })
  }, [selected, values, phone])

  const tooLong =
    compose !== null && !compose.ok && compose.reason === "too_long"
  const invalidPhone =
    compose !== null && !compose.ok && compose.reason === "invalid_phone"

  function handleComposeClick() {
    if (!selected || !compose?.ok) return
    // Telemetry is fire-and-forget by design: the user has already
    // committed to opening the wa.me URL (the click navigates away), so
    // any in-flight failure would never be observable. The action itself
    // validates input with Zod and never throws on missing-agency (it
    // returns { ok: false }), so `void` is safe here.
    void logTemplateComposedAction({
      templateId: selected.id,
      channel: selected.channel,
    })
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Enviar mensagem</SheetTitle>
          <SheetDescription>
            {contactFirstName
              ? `Escolha um modelo para ${contactFirstName}`
              : "Escolha um modelo para enviar"}
          </SheetDescription>
        </SheetHeader>

        {templates.length === 0 ? (
          <div className="flex-1 px-4 pb-4 text-sm text-muted-foreground">
            Sua agência ainda não publicou modelos de mensagem.
          </div>
        ) : (
          <>
            <div
              className="flex-1 overflow-y-auto px-4 pb-2"
              role="listbox"
              aria-label="Modelos de mensagem"
            >
              {groups.map((group) => (
                <div key={group.category} className="mb-3">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {group.category}
                  </p>
                  <div className="flex flex-col gap-1">
                    {group.templates.map((t) => {
                      const isSelected = t.id === selected?.id
                      return (
                        <Button
                          key={t.id}
                          type="button"
                          variant={isSelected ? "secondary" : "ghost"}
                          className="h-auto min-h-11 justify-start px-3 py-2 text-left md:min-h-9"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => setSelectedId(t.id)}
                        >
                          <span className="flex flex-col">
                            <span className="text-sm font-medium">
                              {t.name}
                            </span>
                            {t.description ? (
                              <span className="text-xs text-muted-foreground">
                                {t.description}
                              </span>
                            ) : null}
                          </span>
                        </Button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {selected ? (
              <div className="border-t px-4 pt-3">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Pré-visualização
                </p>
                <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm">
                  {compose?.ok ? compose.body : ""}
                </p>
                {tooLong ? (
                  <p role="alert" className="mt-2 text-xs text-destructive">
                    A mensagem ficou maior que o limite do WhatsApp (4.096
                    caracteres).
                  </p>
                ) : null}
                {invalidPhone ? (
                  <p role="alert" className="mt-2 text-xs text-destructive">
                    Este contato não tem um telefone válido para o WhatsApp.
                  </p>
                ) : null}
              </div>
            ) : null}

            <SheetFooter>
              {compose?.ok ? (
                <Button
                  type="button"
                  className="w-full"
                  render={
                    <a
                      href={compose.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleComposeClick}
                    />
                  }
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Abrir no WhatsApp
                </Button>
              ) : (
                <Button type="button" className="w-full" disabled>
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Abrir no WhatsApp
                </Button>
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
