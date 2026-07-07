"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripSettingsForm } from "@/components/trips/trip-settings-form"
import { softDeleteTripGroupAction, updateTripGroupAction } from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

export function SettingsTab({ trip }: { trip: TripGroupRow }) {
  const isPublished = trip.status !== "draft"
  const [confirmingDelete, setConfirmingDelete] = useState(false)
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
              onClick={async () => { await softDeleteTripGroupAction(trip.id) }}
            >
              Excluir esta viagem
            </Button>
            <Button variant="outline" onClick={() => setConfirmingDelete(false)}>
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