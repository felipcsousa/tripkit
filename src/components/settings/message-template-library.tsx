"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { MessageSquareText, Plus, Loader2, MoreHorizontal, RotateCcw } from "lucide-react"

import { PageHeader } from "@/components/layouts/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { showQuickSuccess, showError } from "@/lib/feedback"
import {
  duplicateTemplateAction,
  setTemplateActiveAction,
  deleteTemplateAction,
} from "@/domains/messaging/actions"
import {
  CONTEXT_LABELS,
  type MessageTemplate,
} from "@/domains/messaging"
import type { ActionResult } from "@/domains/_shared/action-result"
import { MessageTemplateEditor } from "./message-template-editor"
import type { EditorMode } from "./message-template-editor"

interface MessageTemplateLibraryProps {
  templates: MessageTemplate[]
  loadError?: boolean
  onRetry?: () => void
}

export function MessageTemplateLibrary({
  templates,
  loadError = false,
  onRetry,
}: MessageTemplateLibraryProps) {
  const router = useRouter()
  const handleRetry = onRetry ?? (() => router.refresh())

  const [editorOpen, setEditorOpen] = React.useState(false)
  const [editorMode, setEditorMode] = React.useState<EditorMode>("create")
  const [editorTemplate, setEditorTemplate] = React.useState<MessageTemplate | undefined>()

  const [busyIds, setBusyIds] = React.useState<Set<string>>(new Set())
  const [confirmingDeleteId, setConfirmingDeleteId] = React.useState<string | null>(null)

  const agencyTemplates = templates.filter((t) => !t.isSystem)
  const nativeTemplates = templates.filter((t) => t.isSystem)
  const hasAgencyTemplates = agencyTemplates.length > 0

  function setBusy(id: string) {
    setBusyIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }
  function clearBusy(id: string) {
    setBusyIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  function openCreate() {
    setEditorMode("create")
    setEditorTemplate(undefined)
    setEditorOpen(true)
  }

  function openEdit(template: MessageTemplate) {
    setEditorMode("edit")
    setEditorTemplate(template)
    setEditorOpen(true)
  }

  async function runTemplateAction(
    template: MessageTemplate,
    action: () => Promise<ActionResult<unknown>>,
    successMsg: string,
    errorMsg: string,
    onSuccess?: (result: unknown) => void,
  ) {
    setBusy(template.id)
    try {
      const res = await action()
      if (res.ok) {
        showQuickSuccess(successMsg)
        router.refresh()
        onSuccess?.(res.data)
      } else {
        const errRes = res as { ok: false; error: string }
        showError(errRes.error)
      }
    } catch {
      showError(errorMsg)
    } finally {
      clearBusy(template.id)
    }
  }

  const handleDuplicate = (t: MessageTemplate) =>
    runTemplateAction(
      t,
      () => duplicateTemplateAction({ templateId: t.id }),
      "Template duplicado.",
      "Não foi possível duplicar o template.",
      (data) => openEdit(data as MessageTemplate),
    )

  const handleToggleActive = (t: MessageTemplate) => {
    const nextActive = t.status !== "published"
    return runTemplateAction(
      t,
      () => setTemplateActiveAction({ templateId: t.id, active: nextActive }),
      nextActive ? "Template ativado." : "Template desativado.",
      "Não foi possível salvar o template.",
    )
  }

  const handleDelete = (t: MessageTemplate) =>
    runTemplateAction(
      t,
      () => deleteTemplateAction({ templateId: t.id }),
      "Template excluído.",
      "Não foi possível excluir o template.",
      () => setConfirmingDeleteId(null),
    )

  if (loadError) {
    return (
      <div className="space-y-6 md:space-y-8">
        <PageHeader
          as="h2"
          scale="section"
          title="Mensagens"
          description="Templates de WhatsApp para captação e cobrança."
        />
        <EmptyState
          icon={<RotateCcw className="size-4" />}
          title="Não foi possível carregar os templates"
          description="Tente novamente em alguns instantes."
          action={
            <Button variant="outline" onClick={handleRetry} className="min-h-11 md:min-h-9">
              Tentar novamente
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        as="h2"
        scale="section"
        title="Mensagens"
        description="Templates de WhatsApp para captação e cobrança."
        hidePrimaryAction={!hasAgencyTemplates}
        primaryAction={
          <Button onClick={openCreate} data-testid="header-create-template">
            <Plus className="size-4" />
            Criar template
          </Button>
        }
      />

      {/* Agency templates section */}
      <section className="border-t border-border-hairline pt-6 md:pt-8">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted-foreground">
            Seus templates
            {hasAgencyTemplates && (
              <span className="ml-1.5 font-mono tabular-nums text-muted-foreground">
                {" · "}
                {agencyTemplates.length}
              </span>
            )}
          </h3>
        </div>

        {!hasAgencyTemplates ? (
          <EmptyState
            icon={<MessageSquareText className="size-4" />}
            title="Nenhum template próprio ainda"
            description="Crie templates de WhatsApp para abordar leads e cobrar parcelas com a voz da sua agência."
            action={
              <Button onClick={openCreate} data-testid="empty-create-template">
                <Plus className="size-4" />
                Criar template
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border-hairline" data-testid="agency-template-list">
            {agencyTemplates.map((template) => (
              <AgencyTemplateRow
                key={template.id}
                template={template}
                busy={busyIds.has(template.id)}
                confirmingDelete={confirmingDeleteId === template.id}
                onEdit={() => openEdit(template)}
                onDuplicate={() => handleDuplicate(template)}
                onToggleActive={() => handleToggleActive(template)}
                onRequestDelete={() => setConfirmingDeleteId(template.id)}
                onCancelDelete={() => setConfirmingDeleteId(null)}
                onConfirmDelete={() => handleDelete(template)}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Native templates section */}
      {nativeTemplates.length > 0 && (
        <section className="border-t border-border-hairline pt-6 md:pt-8">
          <div className="mb-4">
            <h3 className="text-sm font-medium text-muted-foreground">
              Templates Sherdb
              <span className="ml-1.5 font-mono tabular-nums text-muted-foreground">
                {" · "}
                {nativeTemplates.length}
              </span>
            </h3>
          </div>
          <ul className="divide-y divide-border-hairline" data-testid="native-template-list">
            {nativeTemplates.map((template) => (
              <NativeTemplateRow
                key={template.id}
                template={template}
                busy={busyIds.has(template.id)}
                onDuplicate={() => handleDuplicate(template)}
              />
            ))}
          </ul>
        </section>
      )}

      {editorOpen && (
        <MessageTemplateEditor
          open={editorOpen}
          onOpenChange={setEditorOpen}
          mode={editorMode}
          template={editorTemplate}
        />
      )}
    </div>
  )
}

/* ---------- Rows ---------- */

interface AgencyTemplateRowProps {
  template: MessageTemplate
  busy: boolean
  confirmingDelete: boolean
  onEdit: () => void
  onDuplicate: () => void
  onToggleActive: () => void
  onRequestDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}

function AgencyTemplateRow({
  template,
  busy,
  confirmingDelete,
  onEdit,
  onDuplicate,
  onToggleActive,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: AgencyTemplateRowProps) {
  const isActive = template.status === "published"
  return (
    <li
      data-testid={`template-row-${template.id}`}
      className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {template.name}
          </span>
          {!isActive && (
            <Badge
              variant="outline"
              className="border-accent-terracota-line bg-accent-terracota-soft text-accent-terracota"
            >
              Inativo
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {CONTEXT_LABELS[template.context]} · {template.category}
        </p>
      </div>

      {confirmingDelete ? (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancelDelete}
            disabled={busy}
            className="min-h-11 md:min-h-9"
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onConfirmDelete}
            disabled={busy}
            className="min-h-11 md:min-h-9"
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Confirmar exclusão
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onEdit}
            disabled={busy}
            className="min-h-11 md:min-h-9"
          >
            Editar
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Mais ações para ${template.name}`}
              disabled={busy}
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onDuplicate} disabled={busy}>
                Duplicar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onToggleActive} disabled={busy}>
                {isActive ? "Desativar" : "Reativar"}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={onRequestDelete}
                disabled={busy}
              >
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </li>
  )
}

interface NativeTemplateRowProps {
  template: MessageTemplate
  busy: boolean
  onDuplicate: () => void
}

function NativeTemplateRow({ template, busy, onDuplicate }: NativeTemplateRowProps) {
  return (
    <li
      data-testid={`template-row-${template.id}`}
      className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {template.name}
          </span>
          <Badge variant="secondary" className="text-[10px]">
            Sherdb
          </Badge>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {CONTEXT_LABELS[template.context]} · {template.category}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onDuplicate}
          disabled={busy}
          className="min-h-11 md:min-h-9"
        >
          {busy && <Loader2 className="size-3.5 animate-spin" />}
          Duplicar e personalizar
        </Button>
      </div>
    </li>
  )
}

