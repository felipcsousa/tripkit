"use client"

import { useState, useTransition, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import {
  addFormFieldAction, updateFormFieldAction,
  archiveFormFieldAction, reinstateFormFieldAction,
  type UpdateFormFieldPatch,
} from "@/domains/trips/actions"
import type { FormFieldType } from "@/domains/trips"
import { FormBuilderCanvas } from "./FormBuilderCanvas"
import { FormBuilderSidebar } from "./FormBuilderSidebar"
import { FormBuilderAddDrawer } from "./FormBuilderAddDrawer"
import { FormBuilderEditSheet } from "./FormBuilderEditSheet"
import type { FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"

export function FormBuilderTab({
  tripId,
  active,
  archived,
}: {
  tripId: string
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
}) {
  const router = useRouter()
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [mobileAddOpen, setMobileAddOpen] = useState(false)
  const [mobileEditOpen, setMobileEditOpen] = useState(false)

  const expandedField = useMemo(
    () => active.find((f) => f.id === expandedFieldId) ?? null,
    [active, expandedFieldId]
  )

  const save = async (patch: UpdateFormFieldPatch) => {
    if (!expandedFieldId) return { ok: true as const }
    return updateFormFieldAction(expandedFieldId, patch)
  }
  const { patch, flush } = useDebouncedAutoSave<UpdateFormFieldPatch>(save, { delay: 400 })

  const onAdd = (type: FormFieldType) => {
    startTransition(async () => {
      const result = await addFormFieldAction({ tripId, type, sortOrder: active.length })
      if (result.ok) {
        setExpandedFieldId(result.field.id)
        router.refresh()
      }
    })
  }

  const onPatch = (id: string, p: FormBuilderFieldPatch) => {
    if (id !== expandedFieldId) setExpandedFieldId(id)
    const mapped: UpdateFormFieldPatch = {}
    if (p.label !== undefined) (mapped as { label?: string }).label = p.label
    if (p.help_text !== undefined) (mapped as { help_text?: string | null }).help_text = p.help_text
    if (p.type !== undefined) (mapped as { type?: FormFieldType }).type = p.type
    if (p.is_required !== undefined) (mapped as { is_required?: boolean }).is_required = p.is_required
    patch(mapped)
  }

  const onDone = () => {
    flush()
    setExpandedFieldId(null)
    setMobileEditOpen(false)
  }

  const onArchive = (id: string) => {
    startTransition(async () => {
      await archiveFormFieldAction(tripId, id)
      if (expandedFieldId === id) setExpandedFieldId(null)
      router.refresh()
    })
  }

  const onReinstate = (id: string) => {
    startTransition(async () => {
      await reinstateFormFieldAction(tripId, id)
      router.refresh()
    })
  }

  const onCardClick = (id: string) => {
    setExpandedFieldId(id)
    setMobileEditOpen(true)
  }

  return (
    <div className="md:flex md:items-start" data-testid="form-builder-tab">
      <div className="hidden md:block md:flex-1">
        <FormBuilderCanvas
          active={active}
          archived={archived}
          expandedFieldId={expandedFieldId}
          onCardClick={onCardClick}
          onPatch={onPatch}
          onDone={onDone}
          onArchive={onArchive}
          onReinstate={onReinstate}
          onAddClick={() => setMobileAddOpen(true)}
          onCardMoveUp={() => {}}
          onCardMoveDown={() => {}}
        />
      </div>

      <div className="hidden md:block">
        <FormBuilderSidebar onAdd={onAdd} />
      </div>

      <div className="md:hidden">
        <FormBuilderCanvas
          active={active}
          archived={archived}
          expandedFieldId={null}
          onCardClick={onCardClick}
          onPatch={onPatch}
          onDone={onDone}
          onArchive={onArchive}
          onReinstate={onReinstate}
          onAddClick={() => setMobileAddOpen(true)}
          onCardMoveUp={() => {}}
          onCardMoveDown={() => {}}
        />
        <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <Button onClick={() => setMobileAddOpen(true)} className="w-full">
            <Plus /> Adicionar campo
          </Button>
        </div>
      </div>

      <FormBuilderAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
      <FormBuilderEditSheet
        field={expandedField}
        open={mobileEditOpen && expandedFieldId !== null}
        onOpenChange={setMobileEditOpen}
        onPatch={(p) => expandedFieldId && onPatch(expandedFieldId, p)}
        onDone={onDone}
        onArchive={() => expandedFieldId && onArchive(expandedFieldId)}
      />
    </div>
  )
}
