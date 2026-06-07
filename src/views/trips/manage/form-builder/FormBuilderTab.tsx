"use client"

import { useState, useTransition, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"
import { Button } from "@/components/ui/button"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import {
  addFormFieldAction, updateFormFieldAction,
  archiveFormFieldAction, reinstateFormFieldAction,
  reorderFormFieldsAction,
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
  // Pending (uncommitted) patches for optimistic UI: when the user edits a
  // field, the change must appear in the canvas immediately even though the
  // debounced auto-save hasn't hit the DB yet (dogfood bug #14: without this,
  // adding a new option to a choice field only becomes visible after a
  // page refresh, which is a broken UX).
  const [pendingPatches, setPendingPatches] = useState<Record<string, UpdateFormFieldPatch>>({})

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor)
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active: draggedItem, over } = event
    if (!over) return

    const overId = String(over.id)
    const dropFieldId = overId.startsWith("drop-") ? overId.slice(5) : null

    if (String(draggedItem.id).startsWith("sidebar:")) {
      const type = String(draggedItem.id).replace("sidebar:", "") as FormFieldType
      let insertAt: number
      if (dropFieldId === "end") {
        insertAt = active.length
      } else if (dropFieldId) {
        insertAt = active.findIndex((f) => f.id === dropFieldId)
      } else {
        insertAt = active.findIndex((f) => f.id === overId)
      }
      if (insertAt === -1) insertAt = active.length
      startTransition(async () => {
        const result = await addFormFieldAction({ tripId, type, sortOrder: insertAt })
        if (result.ok) {
          const next = [...active]
          next.splice(insertAt, 0, { ...result.field, responseCount: 0 })
          const orderedIds = next.map((f) => f.id)
          await reorderFormFieldsAction(tripId, orderedIds)
          router.refresh()
        }
      })
      return
    }

    const fromId = String(draggedItem.id)
    if (dropFieldId && dropFieldId !== "end") {
      const fromIdx = active.findIndex((f) => f.id === fromId)
      const toIdx = active.findIndex((f) => f.id === dropFieldId)
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return
      const reordered = arrayMove(active, fromIdx, toIdx)
      startTransition(async () => {
        await reorderFormFieldsAction(tripId, reordered.map((f) => f.id))
        router.refresh()
      })
      return
    }

    const toId = overId
    if (fromId === toId) return
    const fromIdx = active.findIndex((f) => f.id === fromId)
    const toIdx = active.findIndex((f) => f.id === toId)
    if (fromIdx < 0 || toIdx < 0) return
    const reordered = arrayMove(active, fromIdx, toIdx)
    startTransition(async () => {
      await reorderFormFieldsAction(tripId, reordered.map((f) => f.id))
      router.refresh()
    })
  }

  const expandedField = useMemo(
    () => active.find((f) => f.id === expandedFieldId) ?? null,
    [active, expandedFieldId]
  )

  // Merge active fields with any pending (uncommitted) patches so the
  // editor and the canvas reflect the user's edits immediately.
  // Without this, adding an option to a choice field shows nothing until
  // the debounced save lands and the page is reloaded.
  const displayActive = useMemo(
    () => active.map((f) => {
      const pending = pendingPatches[f.id]
      return pending ? ({ ...f, ...pending } as typeof f) : f
    }),
    [active, pendingPatches]
  )

  const expandedFieldWithPending = useMemo(() => {
    if (!expandedField) return null
    const pending = pendingPatches[expandedField.id]
    return pending ? ({ ...expandedField, ...pending } as typeof expandedField) : expandedField
  }, [expandedField, pendingPatches])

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
    // Optimistic UI: update the pending patch map so the canvas re-renders
    // with the new value before the debounced save completes.
    setPendingPatches((prev) => {
      const current = prev[id] ?? {}
      const next: UpdateFormFieldPatch = { ...current }
      if (p.label !== undefined) next.label = p.label
      if (p.help_text !== undefined) next.help_text = p.help_text
      if (p.type !== undefined) next.type = p.type
      if (p.is_required !== undefined) next.is_required = p.is_required
      if (p.options !== undefined) next.options = p.options
      return { ...prev, [id]: next }
    })
    // Schedule debounced save with the merged patch.
    const mapped: UpdateFormFieldPatch = {}
    if (p.label !== undefined) (mapped as { label?: string }).label = p.label
    if (p.help_text !== undefined) (mapped as { help_text?: string | null }).help_text = p.help_text
    if (p.type !== undefined) (mapped as { type?: FormFieldType }).type = p.type
    if (p.is_required !== undefined) (mapped as { is_required?: boolean }).is_required = p.is_required
    if (p.options !== undefined) (mapped as { options?: { value: string; label: string }[] | null }).options = p.options
    patch(mapped)
  }

  const onDone = () => {
    flush()
    setExpandedFieldId(null)
    setMobileEditOpen(false)
    // Clear pending patches — the next time the user reopens, the next
    // router.refresh will repopulate from the server.
    setPendingPatches({})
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
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
    <div className="md:flex md:items-start" data-testid="form-builder-tab">
      <div className="hidden md:block md:flex-1">
        <FormBuilderCanvas
          active={displayActive}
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
          active={displayActive}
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
        <div className="sticky bottom-16 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <Button onClick={() => setMobileAddOpen(true)} className="w-full min-h-11">
            <Plus /> Adicionar campo
          </Button>
        </div>
      </div>

      <FormBuilderAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
      <FormBuilderEditSheet
        field={expandedFieldWithPending}
        open={mobileEditOpen && expandedFieldId !== null}
        onOpenChange={setMobileEditOpen}
        onPatch={(p) => expandedFieldId && onPatch(expandedFieldId, p)}
        onDone={onDone}
        onArchive={() => expandedFieldId && onArchive(expandedFieldId)}
      />
    </div>
    </DndContext>
  )
}
