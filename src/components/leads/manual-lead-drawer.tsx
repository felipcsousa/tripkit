"use client"

import { useMediaQuery } from "@/hooks/use-media-query"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { AlertCircle, UserPlus } from "lucide-react"
import { TravelerMatchWarning } from "./traveler-match-warning"
import { ManualLeadFixedFields } from "./manual-lead-fixed-fields"
import { useManualLeadForm } from "./use-manual-lead-form"
import { CustomFieldValuesSection } from "@/components/trips/custom-field-values-section"
import type { FormFieldRow } from "@/domains/trips"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripGroupId: string
  formFields?: FormFieldRow[]
}

export function ManualLeadDrawer({ open, onOpenChange, tripGroupId, formFields = [] }: Props) {
  const isDesktop = useMediaQuery("(min-width: 768px)")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isDesktop === true ? "right" : "bottom"}
        className="flex flex-col gap-0 p-0 sm:max-w-md"
      >
        {open && (
          <ManualLeadForm
            tripGroupId={tripGroupId}
            formFields={formFields}
            onSuccess={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function ManualLeadForm({
  tripGroupId,
  formFields,
  onSuccess,
}: {
  tripGroupId: string
  formFields: FormFieldRow[]
  onSuccess: () => void
}) {
  const form = useManualLeadForm({ tripGroupId, formFields, onSuccess })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    form.submitFirst()
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b border-border px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div
            data-slot="manual-lead-icon-circle"
            className="flex size-9 items-center justify-center rounded-full bg-muted text-foreground"
            aria-hidden
          >
            <UserPlus className="size-4" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-base">Adicionar lead</SheetTitle>
            <SheetDescription className="text-xs">
              {form.phase === "contact"
                ? "Dados de contato do novo lead"
                : "Confirmação de traveler existente"}
            </SheetDescription>
          </div>
        </div>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto space-y-4 px-6 py-5">
        {form.phase === "reviewing-dedup" && form.candidate ? (
          <TravelerMatchWarning
            candidate={form.candidate}
            draft={form.draft}
            onReuse={() => form.submitConfirm(false)}
            onReuseAndSync={() => form.submitConfirm(true)}
            onEdit={() => form.setPhase("contact")}
          />
        ) : (
          <>
            <ManualLeadFixedFields
              state={form.state}
              onChange={form.setState}
              disabled={form.pending}
            />
            <CustomFieldValuesSection
              fields={formFields}
              values={form.state.custom}
              onChange={form.setCustomValue}
              errors={form.fieldErrors}
              disabled={form.pending}
            />
          </>
        )}

        {form.topLevelError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{form.topLevelError}</span>
          </div>
        )}
      </div>

      {form.phase === "contact" && (
        <footer className="flex flex-shrink-0 items-center justify-end gap-2 border-t border-border bg-card/50 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={onSuccess} disabled={form.pending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={form.pending}>
            {form.pending ? "Criando..." : "Criar lead"}
          </Button>
        </footer>
      )}
    </form>
  )
}