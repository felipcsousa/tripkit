"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripSettingsForm } from "@/components/trips/trip-settings-form"
import { softDeleteTripGroupAction, updateTripGroupAction } from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

export function SettingsTab({ trip }: { trip: TripGroupRow }) {
  const isPublished = trip.status !== "draft"
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <div>
      <section className="border-t border-border-hairline py-8 md:py-10">
        <h2 className="font-display text-2xl font-normal">Editar viagem</h2>
      </section>
      <section className="border-t border-border-hairline py-8 md:py-10">
        <TripSettingsForm
          trip={trip}
          isPublished={isPublished}
          action={updateTripGroupAction.bind(null, trip.id)}
        />
      </section>
      <section className="border-t border-border-hairline py-8 md:py-10">
        <h2 className="font-display text-2xl font-normal text-destructive">Zona de perigo</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Excluir a viagem a remove da sua lista. O histórico de submissões é preservado internamente.
        </p>
        {confirmingDelete ? (
          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="destructive-solid"
              onClick={async () => { await softDeleteTripGroupAction(trip.id) }}
            >
              Confirmar exclusão
            </Button>
            <Button variant="outline" onClick={() => setConfirmingDelete(false)}>
              Cancelar
            </Button>
          </div>
        ) : (
          <Button variant="destructive" onClick={() => setConfirmingDelete(true)}>
            <Trash2 className="size-3.5" /> Excluir viagem
          </Button>
        )}
      </section>
    </div>
  )
}
