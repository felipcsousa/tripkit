"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { TripSettingsForm } from "@/components/trips/trip-settings-form"
import { softDeleteTripGroupAction, updateTripGroupAction } from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

export function SettingsTab({ trip }: { trip: TripGroupRow }) {
  const isPublished = trip.status !== "draft"
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <div className="space-y-8">
      <TripSettingsForm
        trip={trip}
        isPublished={isPublished}
        action={updateTripGroupAction.bind(null, trip.id)}
      />
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="text-sm font-semibold text-destructive">Zona de perigo</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Excluir a viagem a remove da sua lista. O histórico de submissões é preservado internamente.
        </p>
        {confirmingDelete ? (
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={async () => { await softDeleteTripGroupAction(trip.id) }}
              className="inline-flex h-9 items-center rounded-md bg-destructive px-3 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"
            >
              Confirmar exclusão
            </button>
            <button onClick={() => setConfirmingDelete(false)} className="inline-flex h-9 items-center rounded-md border border-input bg-card px-3 text-sm font-medium hover:bg-muted">
              Cancelar
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmingDelete(true)} className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-destructive/30 bg-card px-3 text-sm font-medium text-destructive hover:bg-destructive/10">
            <Trash2 className="size-3.5" /> Excluir viagem
          </button>
        )}
      </div>
    </div>
  )
}
