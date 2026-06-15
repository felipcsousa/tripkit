"use client"

import { useState, useTransition, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"
import { Button } from "@/components/ui/button"
import { AutoSaveIndicator } from "@/components/trips/auto-save-indicator"
import { useDebouncedAutoSave } from "@/hooks/use-debounced-auto-save"
import { useMediaQuery } from "@/hooks/use-media-query"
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
  // Single source of truth for which field is being edited. The mobile
  // sheet and the desktop inline editor both read from this; closing
  // either one routes through `setEditingFieldId(null)` so the two
  // surfaces can never disagree. Before this refactor, `expandedFieldId`
  // and `mobileEditOpen` were two independent pieces of state and the
  // X-button on the mobile sheet only cleared `mobileEditOpen`, leaving
  // a phantom expanded card on the desktop canvas.
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [isMobile, isResolved] = useMediaQuery("(max-width: 767px)")
  const [mobileAddOpen, setMobileAddOpen] = useState(false)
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
        // Workstream D, issue #5: previous code did an optimistic
        // `next.splice(insertAt, 0, field)` followed by `router.refresh()`.
        // The local splice + the server refetch raced, causing the
        // newly-added field to "jump" or briefly duplicate. Let the
        // server be the source of truth: add → reorder → refresh.
        const result = await addFormFieldAction({ tripId, type, sortOrder: insertAt })
        if (result.ok) {
          await reorderFormFieldsAction(tripId, [
            ...active.slice(0, insertAt).map((f) => f.id),
            result.field.id,
            ...active.slice(insertAt).map((f) => f.id),
          ])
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
    () => active.find((f) => f.id === editingFieldId) ?? null,
    [active, editingFieldId]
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
    if (!editingFieldId) return { ok: true as const }
    return updateFormFieldAction(editingFieldId, patch)
  }
  const { patch, flush, status: autoSaveStatus, error: autoSaveError } = useDebouncedAutoSave<UpdateFormFieldPatch>(save, { delay: 400 })

  const onAdd = (type: FormFieldType) => {
    startTransition(async () => {
      const result = await addFormFieldAction({ tripId, type, sortOrder: active.length })
      if (result.ok) {
        setEditingFieldId(result.field.id)
        router.refresh()
      }
    })
  }

  const onPatch = (id: string, p: FormBuilderFieldPatch) => {
    if (id !== editingFieldId) setEditingFieldId(id)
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
    setEditingFieldId(null)
    // Clear pending patches — the next time the user reopens, the next
    // router.refresh will repopulate from the server.
    setPendingPatches({})
  }

  const onArchive = (id: string) => {
    startTransition(async () => {
      await archiveFormFieldAction(tripId, id)
      if (editingFieldId === id) setEditingFieldId(null)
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
    setEditingFieldId(id)
  }

  if (!isResolved) {
    return (
      <div
        data-testid="form-builder-skeleton"
        className="min-h-[400px] animate-pulse rounded-xl bg-muted"
      />
    )
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="md:flex md:items-start" data-testid="form-builder-tab">
        {isMobile ? (
          <div className="md:hidden">
            <FormBuilderCanvas
              active={displayActive}
              archived={archived}
              expandedFieldId={null}
              autoSaveStatus={autoSaveStatus}
              autoSaveError={autoSaveError}
              onCardClick={onCardClick}
              onPatch={onPatch}
              onDone={onDone}
              onArchive={onArchive}
              onReinstate={onReinstate}
              onAddClick={() => setMobileAddOpen(true)}
            />
            <div className="sticky bottom-16 -mx-4 border-t border-foreground/10 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
              <Button
                onClick={() => setMobileAddOpen(true)}
                className="w-full min-h-11 gap-2"
                data-testid="add-field-mobile"
              >
                <Plus className="size-4" strokeWidth={2} /> Adicionar campo
              </Button>
            </div>
            <FormBuilderEditSheet
              field={expandedFieldWithPending}
              open={editingFieldId !== null}
              onOpenChange={(open) => { if (!open) setEditingFieldId(null) }}
              onPatch={(p) => editingFieldId && onPatch(editingFieldId, p)}
              onDone={onDone}
              onArchive={() => editingFieldId && onArchive(editingFieldId)}
            />
          </div>
        ) : (
          <>
            <div className="hidden md:block md:flex-1">
              <FormBuilderCanvas
                active={displayActive}
                archived={archived}
                expandedFieldId={editingFieldId}
                autoSaveStatus={autoSaveStatus}
                autoSaveError={autoSaveError}
                onCardClick={onCardClick}
                onPatch={onPatch}
                onDone={onDone}
                onArchive={onArchive}
                onReinstate={onReinstate}
                onAddClick={() => setMobileAddOpen(true)}
              />
            </div>
            <FormBuilderSidebar onAdd={onAdd} />
          </>
        )}

        <FormBuilderAddDrawer open={mobileAddOpen} onOpenChange={setMobileAddOpen} onAdd={onAdd} />
      </div>
    </DndContext>
  )
}
