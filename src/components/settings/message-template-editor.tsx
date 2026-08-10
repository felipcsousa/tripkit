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
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { showQuickSuccess, showError } from "@/lib/feedback"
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

  return (
    <ResponsiveSurface
      open={open}
      onOpenChange={onOpenChange}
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
      />
    </ResponsiveSurface>
  )
}

interface EditorFormProps {
  mode: EditorMode
  template?: MessageTemplate
  onSaved?: () => void
  onOpenChange: (open: boolean) => void
}

function EditorForm({ mode, template, onSaved, onOpenChange }: EditorFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const [name, setName] = React.useState(template?.name ?? "")
  const [category, setCategory] = React.useState(template?.category ?? "")
  const [context, setContext] = React.useState<MessageTemplateContext>(
    template?.context ?? "lead",
  )
  const [body, setBody] = React.useState(template?.body ?? "")

  const bodyRef = React.useRef<HTMLTextAreaElement>(null)
  const nameId = useId()
  const contextId = useId()
  const categoryId = useId()
  const bodyId = useId()
  const previewLabelId = useId()

  const variables = templateVariablesFor(context)

  // Track dirty state while the editor surface is open. The form is only
  // mounted while the surrounding ResponsiveSurface is `open`, so
  // unmounting clears the registration automatically. The id is stable
  // per template so navigating away and back to the same template keeps
  // the source identity consistent.
  const dirtyId = `message-template-${template?.id ?? "new"}`
  const isFormDirty =
    mode === "create"
      ? name.trim().length > 0 ||
        category.trim().length > 0 ||
        body.trim().length > 0
      : name !== (template?.name ?? "") ||
        category !== (template?.category ?? "") ||
        context !== (template?.context ?? "lead") ||
        body !== (template?.body ?? "")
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

    startTransition(async () => {
      if (mode === "edit" && template) {
        const res = await updateTemplateAction({ ...payload, id: template.id })
        if (res.ok) {
          showQuickSuccess("Template atualizado.")
          onSaved?.()
          router.refresh()
          onOpenChange(false)
        } else {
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
          showError(res.error)
        }
      }
    })
  }

  const submitLabel = mode === "edit" ? "Salvar alterações" : "Salvar template"

  return (
    <>
      <ResponsiveSurfaceBody className="overflow-y-auto">
        <form id="template-editor-form" onSubmit={handleSubmit} className="space-y-5">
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
            />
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
            >
              {(Object.keys(CONTEXT_LABELS) as MessageTemplateContext[]).map((ctx) => (
                <option key={ctx} value={ctx}>
                  {CONTEXT_LABELS[ctx]}
                </option>
              ))}
            </select>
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
            />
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
            />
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
      <ResponsiveSurfaceFooter>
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
