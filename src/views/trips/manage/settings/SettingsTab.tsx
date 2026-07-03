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
    <div className="space-y-10">
      <TripSettingsForm
        trip={trip}
        isPublished={isPublished}
        action={updateTripGroupAction.bind(null, trip.id)}
      />
      <section className="border-t border-border-hairline pt-8 md:pt-10">
        <h2 className="font-display text-xl font-normal text-destructive">Zona de perigo</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Excluir a viagem a remove da sua lista. O histórico de submissões é preservado internamente.
        </p>
        {confirmingDelete ? (
          <div className="mt-4 flex items-center gap-2">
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
          <Button
            variant="link"
            className="mt-3 px-0 text-destructive hover:text-destructive"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="size-3.5" /> Excluir viagem
          </Button>
        )}
      </section>
    </div>
  )
}