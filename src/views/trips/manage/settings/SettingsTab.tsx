"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripSettingsForm } from "@/components/trips/trip-settings-form"
import { softDeleteTripGroupAction, updateTripGroupAction } from "@/domains/trips/actions"
import { showError } from "@/lib/feedback"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

export function SettingsTab({ trip }: { trip: TripGroupRow }) {
  const isPublished = trip.status !== "draft"
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [isDeleting, startTransition] = useTransition()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const updateAction = useCallback(
    (prev: Parameters<typeof updateTripGroupAction>[1], formData: FormData) =>
      updateTripGroupAction(trip.id, prev, formData),
    [trip.id]
  )

  useEffect(() => {
    if (confirmingDelete && confirmRef.current) {
      confirmRef.current.focus()
    }
  }, [confirmingDelete])

  return (
    <div>
      <TripSettingsForm
        trip={trip}
        isPublished={isPublished}
        action={updateAction}
      />
      <section className="mt-8 md:mt-12 max-w-2xl">
        <h2 className="font-display text-xl font-normal mb-5 text-destructive">Zona de perigo</h2>
        <p className="text-sm text-muted-foreground">
          A viagem desaparece da sua lista. Os leads continuam no cadastro do
          cliente, mas sem link direto pra essa viagem.
        </p>
        {confirmingDelete ? (
          <div className="mt-4 flex items-center gap-2">
            <Button
              ref={confirmRef}
              variant="destructive-solid"
              aria-busy={isDeleting}
              disabled={isDeleting}
              onClick={() => startTransition(async () => {
                const res = await softDeleteTripGroupAction(trip.id)
                if (!res?.ok) showError(res?.error ?? "Não foi possível excluir a viagem.")
              })}
            >
              {isDeleting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
              {isDeleting ? "Excluindo..." : "Excluir esta viagem"}
            </Button>
            <Button variant="outline" onClick={() => setConfirmingDelete(false)} disabled={isDeleting}>
              Cancelar
            </Button>
          </div>
        ) : (
          <Button
            variant="link"
            className="mt-4 px-0 text-destructive hover:text-destructive"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="size-3.5" /> Excluir viagem
          </Button>
        )}
      </section>
    </div>
  )
}