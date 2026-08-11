"use client"

import * as React from "react"
import { useId } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Plus } from "lucide-react"

import {
  ResponsiveSurface,
  ResponsiveSurfaceBody,
  ResponsiveSurfaceFooter,
} from "@/components/ui/responsive-surface"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  showQuickSuccess,
  showError,
  sanitizeErrorMessage,
} from "@/lib/feedback"
import {
  createTemplateAction,
  updateTemplateAction,
} from "@/domains/messaging/actions"
import {
  CONTEXT_LABELS,
  render,
  templateVariablesFor,
  type MessageTemplate,
  type MessageTemplateContext,
} from "@/domains/messaging"
import { useSettingsDirtyState } from "@/components/settings/settings-dirty-provider"

export type EditorMode = "create" | "edit"

interface MessageTemplateEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: EditorMode
  template?: MessageTemplate
  onSaved?: () => void
}

const PREVIEW_VALUES: Record<MessageTemplateContext, Record<string, unknown>> = {
  lead: { nome: "Mariana", viagem: "Patagônia 2026" },
  cobranca: {
    nome: "Mariana",
    viagem: "Patagônia 2026",
    valor: "R$ 2.500,00",
    vencimento: "31/07/2026",
  },
}

const controlTextareaClass =
  "min-h-20 w-full resize-y rounded-lg border border-input bg-card py-2 px-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30 disabled:cursor-not-allowed disabled:opacity-50"

/**
 * Compute editor dirty state without coupling to component-local state.
 * Pure helper so the wrapper can decide whether to gate close.
 */
function isDirtyFor(
  mode: EditorMode,
  template: MessageTemplate | undefined,
  draft: { name: string; category: string; context: MessageTemplateContext; body: string },
): boolean {
  if (mode === "create") {
    return (
      draft.name.trim().length > 0 ||
      draft.category.trim().length > 0 ||
      draft.body.trim().length > 0
    )
  }
  return (
    draft.name !== (template?.name ?? "") ||
    draft.category !== (template?.category ?? "") ||
    draft.context !== (template?.context ?? "lead") ||
    draft.body !== (template?.body ?? "")
  )
}

export function MessageTemplateEditor({
  open,
  onOpenChange,
  mode,
  template,
  onSaved,
}: MessageTemplateEditorProps) {
  const title = mode === "edit" ? "Editar template" : "Novo template"
  // Keying the form by mode + template id resets local state from props
  // on every open, without a useEffect-setState cascade.
  const formKey = `${mode}-${template?.id ?? "new"}`

  // Dirty-close confirmation. When the editor has unsaved edits and the
  // user attempts to close (Cancel button, sheet close button, swipe /
  // ESC) we open this confirm instead of closing the surface. Only an
  // explicit "Descartar alterações" closes without saving.
  //
  // The gate lives at the wrapper level so the sheet's own close
  // affordances (X button, ESC, swipe-to-dismiss) are intercepted
  // BEFORE the parent unmounts the form.
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false)

  // Latest draft snapshot published by the form. The wrapper reads it
  // synchronously when the surface fires `onOpenChange(false)`.
  const draftRef = React.useRef<{
    name: string
    category: string
    context: MessageTemplateContext
    body: string
  }>({
    name: template?.name ?? "",
    category: template?.category ?? "",
    context: template?.context ?? "lead",
    body: template?.body ?? "",
  })
  // Reseed the snapshot when the sheet reopens for a different
  // template, so the gate compares against the NEW template's props
  // instead of a stale snapshot of the previous one.
  React.useEffect(() => {
    draftRef.current = {
      name: template?.name ?? "",
      category: template?.category ?? "",
      context: template?.context ?? "lead",
      body: template?.body ?? "",
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey])
  const handleSurfaceOpenChange = React.useCallback(
    (next: boolean) => {
      if (next) {
        onOpenChange(true)
        return
      }
      // Read the latest draft snapshot synchronously from the ref so the
      // gate sees the freshest values even when the wrapper hasn't
      // re-rendered since the last keystroke.
      if (isDirtyFor(mode, template, draftRef.current)) {
        setConfirmCloseOpen(true)
        return
      }
      onOpenChange(false)
    },
    [mode, template, onOpenChange],
  )

  const handleDiscardChanges = React.useCallback(() => {
    setConfirmCloseOpen(false)
    onOpenChange(false)
  }, [onOpenChange])

  const handleCancelDiscard = React.useCallback(() => {
    setConfirmCloseOpen(false)
  }, [])

  return (
    <>
      <ResponsiveSurface
        open={open}
        onOpenChange={handleSurfaceOpenChange}
        title={title}
        description="Variáveis são preenchidas automaticamente no envio."
        contentClassName="flex flex-col"
      >
        <EditorForm
          key={formKey}
          mode={mode}
          template={template}
          onSaved={onSaved}
          onOpenChange={onOpenChange}
          registerDirtyDraft={(draft) => {
            draftRef.current = draft
          }}
          onRequestClose={() => {
            // Footer Cancel button: same gate as surface close.
            if (isDirtyFor(mode, template, draftRef.current)) {
              setConfirmCloseOpen(true)
            } else {
              onOpenChange(false)
            }
          }}
        />
      </ResponsiveSurface>


      <ResponsiveConfirm
        open={confirmCloseOpen}
        onOpenChange={(open) => {
          if (!open) {
            // Treat any close on the confirm (ESC, scrim) as
            // "Continuar editando" — the surface stays open.
            setConfirmCloseOpen(false)
          }
        }}
        title="Descartar alterações?"
        description="Você fez alterações que ainda não foram salvas."
        showCloseButton={false}
        scrim="strong"
      >
        <ResponsiveConfirmBody>
          <p className="text-sm text-muted-foreground">
            Se sair agora, tudo o que você editou neste template será perdido.
          </p>
        </ResponsiveConfirmBody>
        <ResponsiveConfirmFooter className="flex-row gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleCancelDiscard}
            data-testid="template-editor-discard-cancel"
            className="flex-1"
          >
            Continuar editando
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDiscardChanges}
            data-testid="template-editor-discard-confirm"
            className="flex-1"
          >
            Descartar alterações
          </Button>
        </ResponsiveConfirmFooter>
      </ResponsiveConfirm>
    </>
  )
}

interface EditorFormProps {
  mode: EditorMode
  template?: MessageTemplate
  onSaved?: () => void
  onOpenChange: (open: boolean) => void
  /**
   * Publish the current draft snapshot so the wrapper's close-gate can
   * re-read it synchronously when the surface fires onOpenChange.
   */
  registerDirtyDraft: (draft: {
    name: string
    category: string
    context: MessageTemplateContext
    body: string
  }) => void
  /** Cancel button in the footer requests a close (subject to dirty gate). */
  onRequestClose: () => void
}

function EditorForm({
  mode,
  template,
  onSaved,
  onOpenChange,
  registerDirtyDraft,
  onRequestClose,
}: EditorFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const [name, setNameRaw] = React.useState(template?.name ?? "")
  const [category, setCategoryRaw] = React.useState(template?.category ?? "")
  const [context, setContextRaw] = React.useState<MessageTemplateContext>(
    template?.context ?? "lead",
  )
  const [body, setBodyRaw] = React.useState(template?.body ?? "")

  // Synchronously publish the draft snapshot to the wrapper so its
  // close-gate always sees the latest values, even when the surface
  // fires onOpenChange in the same tick as the last input event.
  const setName = React.useCallback(
    (value: React.SetStateAction<string>) => {
      setNameRaw((prev) => {
        const next = typeof value === "function" ? (value as (s: string) => string)(prev) : value
        registerDirtyDraft({ name: next, category, context, body })
        return next
      })
    },
    [category, context, body, registerDirtyDraft],
  )
  const setCategory = React.useCallback(
    (value: React.SetStateAction<string>) => {
      setCategoryRaw((prev) => {
        const next = typeof value === "function" ? (value as (s: string) => string)(prev) : value
        registerDirtyDraft({ name, category: next, context, body })
        return next
      })
    },
    [name, context, body, registerDirtyDraft],
  )
  const setContext = React.useCallback(
    (value: React.SetStateAction<MessageTemplateContext>) => {
      setContextRaw((prev) => {
        const next =
          typeof value === "function"
            ? (value as (s: MessageTemplateContext) => MessageTemplateContext)(prev)
            : value
        registerDirtyDraft({ name, category, context: next, body })
        return next
      })
    },
    [name, category, body, registerDirtyDraft],
  )
  const setBody = React.useCallback(
    (value: React.SetStateAction<string>) => {
      setBodyRaw((prev) => {
        const next = typeof value === "function" ? (value as (s: string) => string)(prev) : value
        registerDirtyDraft({ name, category, context, body: next })
        return next
      })
    },
    [name, category, context, registerDirtyDraft],
  )

  // Persistent inline error region for failed create/update. Mirrors the
  // sanitized feedback toast so the message stays visible in the editor
  // even after the toast disappears, and never leaks raw technical text.
  const [inlineError, setInlineError] = React.useState<string | null>(null)

  const bodyRef = React.useRef<HTMLTextAreaElement>(null)
  const nameId = useId()
  const nameHelperId = `${nameId}-helper`
  const contextId = useId()
  const contextHelperId = `${contextId}-helper`
  const categoryId = useId()
  const categoryHelperId = `${categoryId}-helper`
  const bodyId = useId()
  const bodyHelperId = `${bodyId}-helper`
  const previewLabelId = useId()
  const inlineErrorId = useId()

  const variables = templateVariablesFor(context)

  // Track dirty state while the editor surface is open. The form is only
  // mounted while the surrounding ResponsiveSurface is `open`, so
  // unmounting clears the registration automatically. The id is stable
  // per template so navigating away and back to the same template keeps
  // the source identity consistent.
  const dirtyId = `message-template-${template?.id ?? "new"}`
  const isFormDirty = isDirtyFor(mode, template, { name, category, context, body })
  useSettingsDirtyState(dirtyId, isFormDirty)

  const preview = React.useMemo(() => {
    if (!body.trim()) return ""
    const result = render({
      body,
      variables,
      values: PREVIEW_VALUES[context],
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    return result.ok ? result.body : body
  }, [body, variables, context])

  function insertVariable(varName: string) {
    const el = bodyRef.current
    const token = `{{${varName}}}`
    if (!el) {
      setBody((prev) => prev + token)
      return
    }
    const start = el.selectionStart ?? body.length
    const end = el.selectionEnd ?? body.length
    const next = body.slice(0, start) + token + body.slice(end)
    setBody(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + token.length
      el.setSelectionRange(pos, pos)
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const payload = {
      name: name.trim(),
      category: category.trim(),
      context,
      body,
      channel: "whatsapp" as const,
    }

    // Clear the persistent inline error so the user sees a fresh
    // submission attempt; the toast and inline region stay empty until
    // the action resolves.
    setInlineError(null)

    startTransition(async () => {
      if (mode === "edit" && template) {
        const res = await updateTemplateAction({ ...payload, id: template.id })
        if (res.ok) {
          showQuickSuccess("Template atualizado.")
          onSaved?.()
          router.refresh()
          onOpenChange(false)
        } else {
          setInlineError(sanitizeErrorMessage(res.error))
          showError(res.error)
        }
      } else {
        const res = await createTemplateAction(payload)
        if (res.ok) {
          showQuickSuccess("Template criado.")
          onSaved?.()
          router.refresh()
          onOpenChange(false)
        } else {
          setInlineError(sanitizeErrorMessage(res.error))
          showError(res.error)
        }
      }
    })
  }

  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar template"

  return (
    <>
      <ResponsiveSurfaceBody className="overflow-y-auto">
        <form
          id="template-editor-form"
          onSubmit={handleSubmit}
          className="space-y-5"
          aria-describedby={inlineError ? inlineErrorId : undefined}
        >
          {inlineError && (
            <div
              id={inlineErrorId}
              role="alert"
              aria-live="polite"
              data-testid="template-editor-error"
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {inlineError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor={nameId} className="text-sm font-medium text-foreground">
              Nome do template
            </label>
            <Input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Boas-vindas lead"
              required
              maxLength={120}
              aria-describedby={nameHelperId}
            />
            <p id={nameHelperId} className="text-xs text-muted-foreground">
              Nome interno para identificar o template na lista.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={contextId} className="text-sm font-medium text-foreground">
              Contexto
            </label>
            <select
              id={contextId}
              value={context}
              onChange={(e) => setContext(e.target.value as MessageTemplateContext)}
              className="h-11 min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
              aria-describedby={contextHelperId}
            >
              {(Object.keys(CONTEXT_LABELS) as MessageTemplateContext[]).map((ctx) => (
                <option key={ctx} value={ctx}>
                  {CONTEXT_LABELS[ctx]}
                </option>
              ))}
            </select>
            <p id={contextHelperId} className="text-xs text-muted-foreground">
              Define em qual etapa do funil o template será usado e quais variáveis ficam disponíveis.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={categoryId} className="text-sm font-medium text-foreground">
              Categoria
            </label>
            <Input
              id={categoryId}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex.: captação"
              required
              maxLength={60}
              aria-describedby={categoryHelperId}
            />
            <p id={categoryHelperId} className="text-xs text-muted-foreground">
              Agrupa templates por objetivo (ex.: captação, follow-up, cobrança).
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={bodyId} className="text-sm font-medium text-foreground">
              Mensagem
            </label>
            <textarea
              id={bodyId}
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escreva a mensagem usando {{variaveis}}."
              required
              rows={5}
              maxLength={4096}
              className={controlTextareaClass}
              aria-describedby={`${bodyHelperId} ${previewLabelId}`}
            />
            <p id={bodyHelperId} className="text-xs text-muted-foreground">
              Use {"{{nome}}"} para inserir variáveis. Clique em uma variável abaixo para adicioná-la na posição do cursor.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted-foreground">Inserir:</span>
              {variables.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => insertVariable(v.name)}
                  aria-label={`Inserir variável ${v.name}`}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors hover:bg-muted md:min-h-8"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  {v.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span
              id={previewLabelId}
              className="text-sm font-medium text-muted-foreground"
            >
              Prévia
            </span>
            <div
              data-testid="template-preview"
              aria-labelledby={previewLabelId}
              className="whitespace-pre-wrap rounded-lg border border-border bg-surface-secondary px-3.5 py-3 text-sm text-foreground"
            >
              {preview || (
                <span className="text-muted-foreground">
                  A prévia aparece conforme você escreve a mensagem.
                </span>
              )}
            </div>
          </div>
        </form>
      </ResponsiveSurfaceBody>
      <ResponsiveSurfaceFooter className="flex flex-col gap-2 md:flex-row md:justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onRequestClose}
          disabled={isPending}
          data-testid="template-editor-cancel"
          className="w-full md:w-auto"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          form="template-editor-form"
          disabled={isPending}
          variant={mode === "create" ? "default" : "dark"}
          className="w-full md:w-auto"
        >
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
      </ResponsiveSurfaceFooter>
    </>
  )
}
