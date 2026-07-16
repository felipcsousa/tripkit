"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import {
  ResponsiveSurface,
  ResponsiveSurfaceBody,
  ResponsiveSurfaceFooter,
} from "@/components/ui/responsive-surface"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  listTemplatesForContextAction,
  logTemplateComposedAction,
} from "@/domains/messaging/actions"
import {
  groupTemplatesByCategory,
  renderTemplateForContext,
  composeEditedWhatsApp,
  PLACEHOLDER_RE,
  type MessageTemplate,
  type MessageComposeContext,
} from "@/domains/messaging"

const TRANSIENT_DESCRIPTIONS = {
  loading: "Carregando templates...",
  error:
    "Não foi possível carregar os templates. Tente novamente em alguns instantes.",
} as const

type FetchStatus = "loading" | "loaded" | "error"

export interface WhatsAppComposerProps {
  composeContext: MessageComposeContext
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Optional render prop for a trigger button (same pattern as
   * `RegisterInstallmentPayment`). When provided, the trigger is
   * rendered before the surface and calls `onOpenChange(true)` on
   * click. The caller still owns the open state.
   */
  trigger?: (open: () => void) => React.ReactNode
}

export function WhatsAppComposer({
  composeContext,
  open,
  onOpenChange,
  trigger,
}: WhatsAppComposerProps) {
  const [status, setStatus] = React.useState<FetchStatus>("loading")
  const [templates, setTemplates] = React.useState<MessageTemplate[]>([])

  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [text, setText] = React.useState("")

  const ctx = composeContext
  const contextKey = ctx.context
  const values = ctx.values
  const phone = ctx.phone

  const inflightRef = React.useRef(false)
  const valuesRef = React.useRef(values)
  React.useEffect(() => {
    valuesRef.current = values
  })

  // Single fetch driver. Fires on first open (status === "loading") and on
  // retry (status flips to "loading" again). The inflight guard prevents
  // cascading re-fetches when status transitions.
  React.useEffect(() => {
    if (!open) return
    if (status !== "loading") return
    if (inflightRef.current) return
    inflightRef.current = true
    listTemplatesForContextAction({ context: contextKey })
      .then((res) => {
        if (res.ok) {
          setTemplates(res.data)
          setStatus("loaded")
          const first = res.data[0]
          if (first) {
            const rendered = renderTemplateForContext(first, valuesRef.current)
            if (rendered.ok) {
              setSelectedId(first.id)
              setText(rendered.body)
            }
          }
        } else {
          setStatus("error")
        }
      })
      .catch(() => {
        setStatus("error")
      })
      .finally(() => {
        inflightRef.current = false
      })
  }, [open, status, contextKey])

  const description =
    status === "loaded"
      ? "Escolha um template e ajuste a mensagem antes de enviar."
      : TRANSIENT_DESCRIPTIONS[status]

  return (
    <>
      {trigger ? trigger(() => onOpenChange(true)) : null}
      <ResponsiveSurface
        open={open}
        onOpenChange={onOpenChange}
        title="Conversar no WhatsApp"
        description={description}
        contentClassName="flex w-full flex-col sm:max-w-md"
      >
      {status === "loaded" ? (
        <ComposerLoadedContent
          key={templates.map((t) => t.id).join("|")}
          templates={templates}
          values={values}
          phone={phone}
          selectedId={selectedId}
          text={text}
          onSelect={(template) => {
            const rendered = renderTemplateForContext(template, values)
            if (rendered.ok) {
              setSelectedId(template.id)
              setText(rendered.body)
            }
          }}
          onClearText={() => {
            setSelectedId(null)
            setText("")
          }}
          onTextChange={setText}
          onOpenChange={onOpenChange}
        />
      ) : status === "loading" ? (
        <ResponsiveSurfaceBody>
          <Skeleton className="mb-2 h-4 w-24" />
          <Skeleton className="mb-1 h-14 w-full rounded-lg" />
          <Skeleton className="mb-1 h-14 w-full rounded-lg" />
          <Skeleton className="mt-3 h-24 w-full rounded-lg" />
        </ResponsiveSurfaceBody>
      ) : (
        <ResponsiveSurfaceBody>
          <p role="alert" className="mb-3 text-sm text-muted-foreground">
            {TRANSIENT_DESCRIPTIONS.error}
          </p>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setStatus("loading")}
          >
            Tentar novamente
          </Button>
        </ResponsiveSurfaceBody>
      )}
      </ResponsiveSurface>
    </>
  )
}

/* ---------- Loaded content ---------- */

interface ComposerLoadedContentProps {
  templates: MessageTemplate[]
  values: Record<string, unknown>
  phone: string
  selectedId: string | null
  text: string
  onSelect: (template: MessageTemplate) => void
  onClearText: () => void
  onTextChange: (next: string) => void
  onOpenChange: (open: boolean) => void
}

function ComposerLoadedContent({
  templates,
  values,
  phone,
  selectedId,
  text,
  onSelect,
  onClearText,
  onTextChange,
  onOpenChange,
}: ComposerLoadedContentProps) {
  const groups = React.useMemo(
    () => groupTemplatesByCategory(templates),
    [templates],
  )

  const compose = composeEditedWhatsApp({ phone, message: text })

  function handleComposeClick() {
    if (!compose.ok) return
    if (selectedId) {
      const selected = templates.find((t) => t.id === selectedId)
      if (selected) {
        void logTemplateComposedAction({
          templateId: selected.id,
          channel: selected.channel,
          context: selected.context,
          isSystem: selected.isSystem,
        })
      }
    }
    onOpenChange(false)
  }

  if (templates.length === 0) {
    return (
      <ResponsiveSurfaceBody>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Nenhum template disponível para este contexto.
          </p>
          <textarea
            aria-label="Mensagem"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Escreva uma mensagem..."
            rows={5}
            maxLength={4096}
            className="min-h-20 w-full resize-y rounded-lg border border-input bg-card py-2 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
          />
          <ComposerFooter
            compose={compose}
            onComposeClick={handleComposeClick}
            message={text}
          />
        </div>
      </ResponsiveSurfaceBody>
    )
  }

  return (
    <>
      <ResponsiveSurfaceBody className="overflow-y-auto pb-2">
        <div>
          {groups.map((group) => (
            <div key={group.category} className="mb-3">
              <p className="mb-1 text-sm font-medium text-muted-foreground">
                {group.category}
              </p>
              <div className="flex flex-col gap-1">
                {group.templates.map((t) => {
                  const isSelected = t.id === selectedId
                  return (
                    <Button
                      key={t.id}
                      type="button"
                      variant={isSelected ? "secondary" : "ghost"}
                      className="h-auto min-h-11 justify-start px-3 py-2 text-left md:min-h-9"
                      aria-label={t.name}
                      onClick={() => onSelect(t)}
                    >
                      <span className="flex flex-col">
                        <span className="text-sm font-medium">{t.name}</span>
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

        <Button
          type="button"
          variant="ghost"
          className="w-full justify-start min-h-11 md:min-h-9"
          onClick={onClearText}
        >
          Começar sem template
        </Button>

        <div className="mt-3">
          <label
            htmlFor="composer-message"
            className="mb-1 block text-sm font-medium text-muted-foreground"
          >
            Mensagem
          </label>
          <textarea
            id="composer-message"
            aria-label="Mensagem"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Escreva ou edite a mensagem..."
            rows={5}
            maxLength={4096}
            className="min-h-24 w-full resize-y rounded-lg border border-input bg-card py-2 px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </ResponsiveSurfaceBody>

      <ComposerFooter
        compose={compose}
        onComposeClick={handleComposeClick}
        message={text}
      />
    </>
  )
}

/* ---------- Footer ---------- */

/**
 * Extract unique placeholder names from a message body, preserving
 * first-appearance order. Drives the residual-placeholder error so the
 * user sees the actual variable names they typed instead of a generic
 * hardcoded token.
 */
function extractPlaceholders(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const match of text.matchAll(PLACEHOLDER_RE)) {
    const name = match[1]
    if (!name || seen.has(name)) continue
    seen.add(name)
    out.push(name)
  }
  return out
}

function ComposerFooter({
  compose,
  onComposeClick,
  message,
}: {
  compose: ReturnType<typeof composeEditedWhatsApp>
  onComposeClick: () => void
  message: string
}) {
  const tooLong = !compose.ok && compose.reason === "too_long"
  const invalidPhone = !compose.ok && compose.reason === "invalid_phone"
  const residualPlaceholder =
    !compose.ok && compose.reason === "residual_placeholder"
  const emptyMessage = !compose.ok && compose.reason === "empty_message"

  const residualPlaceholderVars = residualPlaceholder
    ? extractPlaceholders(message).map((v) => `{{${v}}}`).join(", ")
    : ""

  return (
    <ResponsiveSurfaceFooter>
      {(tooLong || invalidPhone || residualPlaceholder) && (
        <p
          role="alert"
          className={`text-xs ${residualPlaceholder ? "text-accent-terracota" : "text-destructive"}`}
        >
          {tooLong &&
            "A mensagem ficou maior que o limite do WhatsApp (4.096 caracteres)."}
          {invalidPhone && "Este contato não tem um telefone válido para o WhatsApp."}
          {residualPlaceholder &&
            `A mensagem contém variáveis não resolvidas (${residualPlaceholderVars}). Remova-as ou substitua pelos valores antes de enviar.`}
        </p>
      )}
      {emptyMessage && (
        <p className="text-xs text-muted-foreground">
          Digite uma mensagem para abrir no WhatsApp.
        </p>
      )}
      {compose.ok ? (
        <Button
          type="button"
          variant="dark"
          className="w-full"
          render={
            <a
              href={compose.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onComposeClick}
            />
          }
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          Abrir no WhatsApp
        </Button>
      ) : (
        <Button type="button" variant="dark" className="w-full" disabled>
          <MessageCircle className="size-4" aria-hidden="true" />
          Abrir no WhatsApp
        </Button>
      )}
    </ResponsiveSurfaceFooter>
  )
}
