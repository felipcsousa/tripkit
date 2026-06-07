"use server"

import { ZodError } from "zod"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { logoutWithReason } from "@/app/(app)/actions"
import { brlToCents } from "@/lib/brl"
import {
  addFormField, archiveFormField, editFormField,
  reinstateFormField, reorderFormFields,
} from "./services/form-fields"
import {
  closeTripGroup, createTripGroupDraft, publishTripGroup,
  reopenTripGroup, softDeleteTrip, unpublishTripGroup,
  updateTripGroupSettings,
} from "./services/trip-groups"
import { parseFormFieldOptions } from "./schemas/form-field"
import { createClient } from "@/integrations/supabase/server"

type ActionState = { error?: string; values?: Record<string, string> } | null

const TRIP_FORM_KEYS = [
  "name",
  "destination",
  "departureDate",
  "returnDate",
  "totalSpots",
  "pricePerPerson",
] as const

function extractFormValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  const values: Record<string, string> = {}
  for (const key of keys) {
    const v = formData.get(key)
    if (typeof v === "string") values[key] = v
  }
  return values
}

export async function createTripGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    await logoutWithReason("no_agency")
    return null
  }
  const values = extractFormValues(formData, TRIP_FORM_KEYS)
  try {
    const trip = await createTripGroupDraft({
      agencyId: agencyId as string,
      name: String(formData.get("name") ?? ""),
      destination: String(formData.get("destination") ?? ""),
      departureDate: new Date(String(formData.get("departureDate") ?? "")),
      returnDate: new Date(String(formData.get("returnDate") ?? "")),
      totalSpots: Number(formData.get("totalSpots") ?? 0),
      pricePerPersonCents: brlToCents(String(formData.get("pricePerPerson") ?? "")),
    })
    revalidatePath("/trips")
    redirect(`/trips/${trip.id}`)
  } catch (err) {
    if (err instanceof Error && err.message === "NEXT_REDIRECT") throw err
    if (err instanceof ZodError) {
      console.error("createTripGroupAction validation failed:", err.issues)
      return { error: "Confira os campos obrigatórios.", values }
    }
    if (err instanceof Error && err.message === "slug_collision") {
      return { error: "Já existe uma viagem com esse nome." }
    }
    console.error("createTripGroupAction failed:", err)
    return { error: "Erro ao salvar. Tente novamente.", values }
  }
}

export async function updateTripGroupAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = extractFormValues(formData, [
    ...TRIP_FORM_KEYS,
    "coverImageUrl",
    "publicDescription",
    "interestDeadline",
  ])
  const rawPrice = formData.get("pricePerPerson")
  const priceCents = typeof rawPrice === "string" && rawPrice.trim() !== ""
    ? brlToCents(rawPrice)
    : undefined
  try {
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
  } catch (err) {
    if (err instanceof ZodError) {
      console.error("updateTripGroupAction validation failed:", err.issues)
      return { error: "Confira os campos obrigatórios.", values }
    }
    console.error("updateTripGroupAction failed:", err)
    return { error: "Erro ao salvar as alterações. Tente novamente.", values }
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

export type AddFormFieldInput = {
  tripId: string
  type: import("./schemas/form-field").FormFieldType
  sortOrder: number
}
export type AddFormFieldResult =
  | { ok: true; field: import("./repositories/form-fields").FormFieldRow }
  | { ok: false; error: string }

export async function addFormFieldAction(input: AddFormFieldInput): Promise<AddFormFieldResult> {
  try {
    const field = await addFormField({
      tripGroupId: input.tripId,
      type: input.type,
      label: "Sem rótulo",
      placeholder: null,
      helpText: null,
      isRequired: false,
      sortOrder: input.sortOrder,
      options: null,
    })
    revalidatePath(`/trips/${input.tripId}`)
    return { ok: true, field }
  } catch (err) {
    console.error("addFormFieldAction failed:", err)
    return { ok: false, error: "Não foi possível adicionar o campo." }
  }
}

export async function editFormFieldAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const parsedOptions = parseFormFieldOptions(formData.get("options"))
    if (!parsedOptions.ok) {
      return { error: "Opcoes invalidas. Verifique a lista e tente novamente." }
    }
    await editFormField({
      id: String(formData.get("id") ?? ""),
      tripGroupId: tripId,
      label: formData.get("label") ? String(formData.get("label")) : undefined,
      placeholder: formData.get("placeholder") !== null ? (formData.get("placeholder") as string) : undefined,
      helpText: formData.get("helpText") !== null ? (formData.get("helpText") as string) : undefined,
      isRequired: formData.get("isRequired") !== null ? formData.get("isRequired") === "on" : undefined,
      options: parsedOptions.value,
    })
    return null
  } catch (err) {
    console.error("editFormFieldAction failed:", err)
    return { error: "Nao foi possivel salvar o campo." }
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

export type UpdateFormFieldPatch = Partial<{
  label: string
  placeholder: string | null
  help_text: string | null
  is_required: boolean
  type: import("./schemas/form-field").FormFieldType
  options: { value: string; label: string }[] | null
}>

export type UpdateFormFieldResult =
  | { ok: true }
  | { ok: false; error: string }

export async function updateFormFieldAction(
  fieldId: string,
  patch: UpdateFormFieldPatch
): Promise<UpdateFormFieldResult> {
  try {
    const supabase = await createClient()
    const { error } = await supabase
      .from("form_fields")
      .update(patch)
      .eq("id", fieldId)
    if (error) throw error
    return { ok: true }
  } catch (err) {
    console.error("updateFormFieldAction failed:", err)
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
}
