"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import {
  addFormField, archiveFormField, editFormField,
  reinstateFormField, reorderFormFields,
} from "./services/form-fields"
import {
  closeTripGroup, createTripGroupDraft, publishTripGroup,
  reopenTripGroup, softDeleteTrip, unpublishTripGroup,
  updateTripGroupSettings,
} from "./services/trip-groups"

type ActionState = { error?: string } | null

export async function createTripGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const agencyId = await getCurrentAgencyId()
  try {
    const trip = await createTripGroupDraft({
      agencyId,
      name: String(formData.get("name") ?? ""),
      destination: String(formData.get("destination") ?? ""),
      departureDate: new Date(String(formData.get("departureDate") ?? "")),
      returnDate: new Date(String(formData.get("returnDate") ?? "")),
      totalSpots: Number(formData.get("totalSpots") ?? 0),
      pricePerPersonCents: Math.round(Number(formData.get("pricePerPerson") ?? 0)),
    })
    revalidatePath("/trips")
    redirect(`/trips/${trip.id}`)
  } catch (err) {
    if (err instanceof Error && err.message === "NEXT_REDIRECT") throw err
    return { error: "Não foi possível criar a viagem. Verifique os campos." }
  }
}

export async function updateTripGroupAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const rawPrice = formData.get("pricePerPerson")
    const priceCents = typeof rawPrice === "string" && rawPrice
      ? Math.round(Number(rawPrice.replace(/[^\d]/g, "")))
      : undefined
    await updateTripGroupSettings(tripId, {
      id: tripId,
      name: formData.get("name") ? String(formData.get("name")) : undefined,
      destination: formData.get("destination") ? String(formData.get("destination")) : undefined,
      departureDate: formData.get("departureDate") ? new Date(String(formData.get("departureDate"))) : undefined,
      returnDate: formData.get("returnDate") ? new Date(String(formData.get("returnDate"))) : undefined,
      totalSpots: formData.get("totalSpots") ? Number(formData.get("totalSpots")) : undefined,
      pricePerPersonCents: priceCents,
      coverImageUrl: formData.get("coverImageUrl") ? String(formData.get("coverImageUrl")) : undefined,
      publicDescription: formData.get("publicDescription") ? String(formData.get("publicDescription")) : undefined,
      interestDeadline: formData.get("interestDeadline") ? new Date(String(formData.get("interestDeadline"))) : null,
    })
    return null
  } catch {
    return { error: "Não foi possível salvar as alterações." }
  }
}

export async function publishTripGroupAction(tripId: string): Promise<void> {
  try {
    await publishTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível publicar a viagem.")
  }
}

export async function closeTripGroupAction(tripId: string): Promise<void> {
  try {
    await closeTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível fechar a captação.")
  }
}

export async function reopenTripGroupAction(tripId: string): Promise<void> {
  try {
    await reopenTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível reabrir a captação.")
  }
}

export async function unpublishTripGroupAction(tripId: string): Promise<void> {
  try {
    await unpublishTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível despublicar a viagem.")
  }
}

export async function softDeleteTripGroupAction(tripId: string): Promise<void> {
  await softDeleteTrip(tripId)
  redirect("/trips")
}

export async function addFormFieldAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const optionsRaw = formData.get("options")
    const options = optionsRaw ? (JSON.parse(String(optionsRaw)) as { value: string; label: string }[]) : null
    await addFormField({
      tripGroupId: tripId,
      type: String(formData.get("type") ?? "short_text") as never,
      label: String(formData.get("label") ?? ""),
      placeholder: (formData.get("placeholder") as string) || null,
      helpText: (formData.get("helpText") as string) || null,
      isRequired: formData.get("isRequired") === "on",
      sortOrder: formData.get("sortOrder") ? Number(formData.get("sortOrder")) : 0,
      options,
    })
    return null
  } catch {
    return { error: "Não foi possível adicionar o campo." }
  }
}

export async function editFormFieldAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const optionsRaw = formData.get("options")
    const options = optionsRaw ? (JSON.parse(String(optionsRaw)) as { value: string; label: string }[]) : undefined
    await editFormField({
      id: String(formData.get("id") ?? ""),
      tripGroupId: tripId,
      label: formData.get("label") ? String(formData.get("label")) : undefined,
      placeholder: formData.get("placeholder") !== null ? (formData.get("placeholder") as string) : undefined,
      helpText: formData.get("helpText") !== null ? (formData.get("helpText") as string) : undefined,
      isRequired: formData.get("isRequired") !== null ? formData.get("isRequired") === "on" : undefined,
      options,
    })
    return null
  } catch {
    return { error: "Não foi possível salvar o campo." }
  }
}

export async function archiveFormFieldAction(tripId: string, fieldId: string): Promise<void> {
  await archiveFormField(fieldId, tripId)
}

export async function reinstateFormFieldAction(tripId: string, fieldId: string): Promise<void> {
  await reinstateFormField(fieldId, tripId)
}

export async function reorderFormFieldsAction(tripId: string, orderedIds: string[]): Promise<void> {
  await reorderFormFields(tripId, orderedIds)
}
