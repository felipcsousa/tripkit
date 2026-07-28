"use server"

import { ZodError } from "zod"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import {
  requireAgencyContext,
} from "@/domains/_shared/current-agency"
import { AgencyRoleError } from "@/domains/_shared/errors"
import { logoutWithReason } from "@/domains/_shared/actions"
import { brlToCents } from "@/lib/brl"
import {
  addFormField, archiveFormField, editFormField,
  reinstateFormField, reorderFormFields,
} from "./services/form-fields"
import {
  closeTripGroup, createTripGroupDraft, getTripGroup, publishTripGroup,
  reopenTripGroup, softDeleteTrip, unpublishTripGroup,
  updateTripGroupSettings,
} from "./services/trip-groups"
import {
  selectFormFieldOwnership,
  updateFormField as repoUpdateFormField,
} from "./repositories/form-fields"
import {
  parseFormFieldOptions,
  updateFormFieldPatchSchema,
} from "./schemas/form-field"

type ActionState = {
  error?: string
  values?: Record<string, string>
  fieldErrors?: Record<string, string>
} | null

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

/**
 * Service/DTO Zod paths that do not match HTML form field names.
 * Map at the action boundary so fieldErrors keys are form-shaped.
 */
const FIELD_ERROR_KEY_MAP: Record<string, string> = {
  pricePerPersonCents: "pricePerPerson",
}

/**
 * Map ZodError issues to a `{ fieldName: message }` record so the form
 * can render per-field errors inline. The first issue per field wins
 * (subsequent issues on the same field are usually cascading). Paths
 * like `["returnDate"]` become `"returnDate"`; nested paths join with `.`.
 * Domain keys (e.g. `pricePerPersonCents`) are remapped to form keys.
 */
function zodIssuesToFieldErrors(err: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}
  for (const issue of err.issues) {
    const rawKey = issue.path.join(".") || "_"
    const key = FIELD_ERROR_KEY_MAP[rawKey] ?? rawKey
    if (fieldErrors[key] === undefined) {
      fieldErrors[key] = issue.message
    }
  }
  return fieldErrors
}


const TRIP_FORBIDDEN = "Sem permissão para esta ação."
const TRIP_NOT_FOUND = "Viagem não encontrada."

async function requireTripMutationAccess(
  tripId: string,
): Promise<{ ok: true; agencyId: string } | { ok: false; error: string }> {
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(TRIP_FORBIDDEN)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) return { ok: false, error: err.message }
    return { ok: false, error: TRIP_FORBIDDEN }
  }
  const trip = await getTripGroup(tripId)
  if (!trip) return { ok: false, error: TRIP_NOT_FOUND }
  if (trip.agency_id !== agencyId) return { ok: false, error: TRIP_FORBIDDEN }
  return { ok: true, agencyId }
}

async function requireFormFieldMutationAccess(
  tripId: string,
  fieldId: string,
): Promise<{ ok: true; agencyId: string } | { ok: false; error: string }> {
  const tripAccess = await requireTripMutationAccess(tripId)
  if (!tripAccess.ok) return tripAccess

  try {
    const ownership = await selectFormFieldOwnership(fieldId)
    if (
      !ownership ||
      ownership.tripGroupId !== tripId ||
      ownership.agencyId !== tripAccess.agencyId
    ) {
      return { ok: false, error: TRIP_FORBIDDEN }
    }
  } catch (err) {
    console.error("form field ownership lookup failed:", err)
    return { ok: false, error: TRIP_FORBIDDEN }
  }

  return tripAccess
}

export async function createTripGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(TRIP_FORBIDDEN)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { error: err.message }
    }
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
      return { error: "Confira os campos obrigatórios.", values, fieldErrors: zodIssuesToFieldErrors(err) }
    }
    if (err instanceof Error && err.message === "slug_collision") {
      return { error: "Já existe uma viagem com esse nome." }
    }
    console.error("createTripGroupAction failed:", err)
    return { error: "Não foi possível criar a viagem. Tente novamente.", values }
  }
}

export async function updateTripGroupAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const values = extractFormValues(formData, [
    ...TRIP_FORM_KEYS,
    "coverImageUrl",
    "publicDescription",
    "interestDeadline",
  ])
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) return { error: access.error, values }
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
      return { error: "Confira os campos obrigatórios.", values, fieldErrors: zodIssuesToFieldErrors(err) }
    }
    console.error("updateTripGroupAction failed:", err)
    return { error: "Erro ao salvar as alterações. Tente novamente.", values }
  }
}

export async function publishTripGroupAction(tripId: string): Promise<void> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) throw new Error(access.error)
  try {
    await publishTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível publicar a viagem.")
  }
}

export async function closeTripGroupAction(tripId: string): Promise<void> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) throw new Error(access.error)
  try {
    await closeTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível fechar a captação.")
  }
}

export async function reopenTripGroupAction(tripId: string): Promise<void> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) throw new Error(access.error)
  try {
    await reopenTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível reabrir a captação.")
  }
}

export async function unpublishTripGroupAction(tripId: string): Promise<void> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) throw new Error(access.error)
  try {
    await unpublishTripGroup(tripId)
  } catch {
    throw new Error("Não foi possível despublicar a viagem.")
  }
}

export type SoftDeleteResult = { ok: true } | { ok: false; error: string }

export async function softDeleteTripGroupAction(tripId: string): Promise<SoftDeleteResult> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) return { ok: false, error: access.error }
  try {
    await softDeleteTrip(tripId)
  } catch (err) {
    console.error("softDeleteTripGroupAction failed:", err)
    return { ok: false, error: "Não foi possível excluir a viagem." }
  }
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
  const access = await requireTripMutationAccess(input.tripId)
  if (!access.ok) return { ok: false, error: access.error }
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
export async function editFormFieldAction(
  tripId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const fieldId = String(formData.get("id") ?? "")
  const access = await requireFormFieldMutationAccess(tripId, fieldId)
  if (!access.ok) return { error: access.error }
  try {
    const parsedOptions = parseFormFieldOptions(formData.get("options"))
    if (!parsedOptions.ok) {
      return { error: "Opcoes invalidas. Verifique a lista e tente novamente." }
    }
    await editFormField({
      id: fieldId,
      tripGroupId: tripId,
      label: formData.get("label") ? String(formData.get("label")) : undefined,
      placeholder:
        formData.get("placeholder") !== null
          ? (formData.get("placeholder") as string)
          : undefined,
      helpText:
        formData.get("helpText") !== null
          ? (formData.get("helpText") as string)
          : undefined,
      isRequired:
        formData.get("isRequired") !== null
          ? formData.get("isRequired") === "on"
          : undefined,
      options: parsedOptions.value,
    })
    return null
  } catch (err) {
    console.error("editFormFieldAction failed:", err)
    return { error: "Nao foi possivel salvar o campo." }
  }
}

export async function archiveFormFieldAction(
  tripId: string,
  fieldId: string,
): Promise<void> {
  const access = await requireFormFieldMutationAccess(tripId, fieldId)
  if (!access.ok) throw new Error(access.error)
  await archiveFormField(fieldId, tripId)
}

export async function reinstateFormFieldAction(
  tripId: string,
  fieldId: string,
): Promise<void> {
  const access = await requireFormFieldMutationAccess(tripId, fieldId)
  if (!access.ok) throw new Error(access.error)
  await reinstateFormField(fieldId, tripId)
}

export async function reorderFormFieldsAction(
  tripId: string,
  orderedIds: string[],
): Promise<void> {
  const access = await requireTripMutationAccess(tripId)
  if (!access.ok) throw new Error(access.error)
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
  // H9 + H5/H6:
  // 1. Parse through the strict Zod patch allowlist so the action never
  //    forwards `trip_group_id`, `deleted_at`, or any other non-allowlisted
  //    column to the repository. A `.strict()` schema rejects unknown
  //    keys up-front; this is the only thing standing between a hostile
  //    caller and the `form_fields` UPDATE.
  // 2. Require owner/admin via `requireAgencyContext`. RLS is the backstop,
  //    but the JS check gives us a clean localized "Sem permissão"
  //    error before the repo roundtrip.
  const parsedPatch = updateFormFieldPatchSchema.safeParse(patch)
  if (!parsedPatch.success) {
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
  // Resolve field → trip → agency server-side (do not trust client tripId).
  let ownership: Awaited<ReturnType<typeof selectFormFieldOwnership>>
  try {
    ownership = await selectFormFieldOwnership(fieldId)
  } catch (err) {
    console.error("updateFormFieldAction ownership lookup failed:", err)
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
  if (!ownership) {
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
  const access = await requireTripMutationAccess(ownership.tripGroupId)
  if (!access.ok) {
    return { ok: false, error: access.error }
  }
  if (ownership.agencyId !== access.agencyId) {
    return { ok: false, error: TRIP_FORBIDDEN }
  }
  try {
    await repoUpdateFormField(fieldId, ownership.tripGroupId, parsedPatch.data)
    return { ok: true }
  } catch (err) {
    console.error("updateFormFieldAction failed:", err)
    return { ok: false, error: "Não foi possível salvar o campo." }
  }
}
