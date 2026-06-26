"use client"

import { useState, useTransition } from "react"
import { createManualLeadAction } from "@/domains/leads/actions"
import type { TravelerMatchCandidate, TravelerDraft } from "@/domains/leads/schemas/traveler"
import type { ManualLeadConfirmInput, ManualLeadFirstStepInput } from "@/domains/leads/schemas/manual-lead"
import type { FormFieldRow, FormFieldValue } from "@/domains/trips"
import { scrollAndFocusField } from "@/components/trips/form-field-error"
import {
  useCustomFieldValidation,
  type CustomFieldValidationMessages,
} from "@/hooks/use-custom-field-validation"

export type ManualLeadPhase = "contact" | "reviewing-dedup"

export interface ManualLeadFormState {
  fullName: string
  email: string
  phone: string
  partySize: number
  notes: string
  custom: Record<string, FormFieldValue>
}

const EMPTY_STATE: ManualLeadFormState = {
  fullName: "",
  email: "",
  phone: "",
  partySize: 1,
  notes: "",
  custom: {},
}

function buildFirstPayload(tripGroupId: string, state: ManualLeadFormState): ManualLeadFirstStepInput {
  return {
    kind: "first",
    trip_group_id: tripGroupId,
    fixed: {
      full_name: state.fullName,
      email: state.email,
      phone: state.phone,
      party_size: state.partySize,
      ...(state.notes ? { notes: state.notes } : {}),
    },
    custom: state.custom,
  }
}

function buildConfirmPayload(
  tripGroupId: string,
  state: ManualLeadFormState,
  candidate: TravelerMatchCandidate,
  sync: boolean
): ManualLeadConfirmInput {
  return {
    ...buildFirstPayload(tripGroupId, state),
    kind: "confirm",
    confirm_reuse_traveler_id: candidate.id,
    sync_traveler_fields: sync,
  }
}

/**
 * Owns the manual lead form lifecycle: state, custom-field validation,
 * payload construction, and the server action call. The caller passes
 * `tripGroupId`, the form fields definition, validation messages, and
 * an `onSuccess` callback; the hook handles everything else.
 */
export function useManualLeadForm({
  tripGroupId,
  formFields,
  validationMessages,
  onSuccess,
}: {
  tripGroupId: string
  formFields: FormFieldRow[]
  validationMessages?: CustomFieldValidationMessages
  onSuccess: () => void
}) {
  const [state, setState] = useState<ManualLeadFormState>(EMPTY_STATE)
  const [candidate, setCandidate] = useState<TravelerMatchCandidate | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [phase, setPhase] = useState<ManualLeadPhase>("contact")

  const validation = useCustomFieldValidation(formFields, validationMessages)

  const draft: TravelerDraft = {
    full_name: state.fullName,
    email: state.email,
    phone: state.phone,
  }

  function setCustomValue(id: string, next: FormFieldValue) {
    setState((s) => ({ ...s, custom: { ...s.custom, [id]: next } }))
    validation.clearError(id)
  }

  function submit(payload: ManualLeadFirstStepInput | ManualLeadConfirmInput) {
    setServerError(null)
    startTransition(async () => {
      const result = await createManualLeadAction(payload)
      if ("needs_confirmation" in result) {
        setCandidate(result.candidate)
        setPhase("reviewing-dedup")
      } else if ("error" in result) {
        setServerError(result.error)
      } else {
        onSuccess()
      }
    })
  }

  function submitFirst() {
    const result = validation.validate(state.custom)
    if (!result.success) {
      const firstId = result.missingFieldIds[0]
      if (firstId) scrollAndFocusField(firstId)
      return
    }
    submit(buildFirstPayload(tripGroupId, state))
  }

  function submitConfirm(sync: boolean) {
    if (!candidate) return
    submit(buildConfirmPayload(tripGroupId, state, candidate, sync))
  }

  return {
    state,
    setState,
    setCustomValue,
    draft,
    candidate,
    serverError,
    pending,
    phase,
    setPhase,
    fieldErrors: validation.fieldErrors,
    topLevelError: validation.topLevelError ?? serverError,
    submitFirst,
    submitConfirm,
  }
}