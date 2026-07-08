"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import {
  ResponsiveSurface,
  ResponsiveSurfaceBody,
  ResponsiveSurfaceFooter,
} from "@/components/ui/responsive-surface"
import { Button } from "@/components/ui/button"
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
  // Single ResponsiveSurface mount — branches only the body / footer by
  // `state.status` (thermonuclear finding 2). The side decision the
  // deep module makes (mobile = bottom, desktop = right) is made once
  // per drawer lifecycle and is not re-decided on data transitions;
  // otherwise the IA would race the loader. The `key={ids}` reset on
  // the inner loaded-only content keeps selection-flow local to the
  // loaded branch (avoids a setState-in-effect cascade when the
  // underlying template list changes).
  const description =
    state.status === "loaded"
      ? contactFirstName
        ? `Escolha um modelo para ${contactFirstName}`
        : "Escolha um modelo para enviar"
      : TRANSIENT_DESCRIPTIONS[state.status]

  return (
    <ResponsiveSurface
      open={open}
      onOpenChange={onOpenChange}
      title="Enviar mensagem"
      description={description}
      contentClassName="flex w-full flex-col sm:max-w-md"
    >
      {state.status === "loaded" ? (
        <TemplatePickerLoadedContent
          key={state.templates.map((t) => t.id).join("|")}
          templates={state.templates}
          values={values}
          phone={phone}
          onOpenChange={onOpenChange}
        />
      ) : state.status === "loading" ? (
        <ResponsiveSurfaceBody>
          <Skeleton className="mb-2 h-4 w-24" />
          <Skeleton className="mb-1 h-14 w-full rounded-lg" />
          <Skeleton className="mb-1 h-14 w-full rounded-lg" />
          <Skeleton className="mt-3 h-24 w-full rounded-lg" />
        </ResponsiveSurfaceBody>
      ) : (
        <ResponsiveSurfaceBody>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onRetry}
          >
            Tentar novamente
          </Button>
        </ResponsiveSurfaceBody>
      )}
    </ResponsiveSurface>
  )
}

interface TemplatePickerLoadedContentProps {
  templates: MessageTemplate[]
  values: Record<string, unknown>
  phone: string
  onOpenChange: (open: boolean) => void
}

/**
 * Inner content for the loaded-state branch. Renders the listbox,
 * preview, and sticky footer inside the parent's single
 * ResponsiveSurface. Does not own the surface — the parent hoists it.
 */
function TemplatePickerLoadedContent({
  templates,
  values,
  phone,
  onOpenChange,
}: TemplatePickerLoadedContentProps) {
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

  if (templates.length === 0) {
    return (
      <ResponsiveSurfaceBody>
        <p className="text-sm text-muted-foreground">
          Sua agência ainda não publicou modelos de mensagem.
        </p>
      </ResponsiveSurfaceBody>
    )
  }

  return (
    <>
      <ResponsiveSurfaceBody className="overflow-y-auto pb-2">
        <div role="listbox" aria-label="Modelos de mensagem">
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
      </ResponsiveSurfaceBody>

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

      <ResponsiveSurfaceFooter>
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
      </ResponsiveSurfaceFooter>
    </>
  )
}
