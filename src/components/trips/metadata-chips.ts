import {
  contactMethodLabel,
  lossReasonLabel,
  type ContactMethod,
  type LossReason,
} from "@/domains/leads"
import { fmtBRLCompact } from "@/lib/brl"

interface ChipValidationSets {
  contactMethods: Set<string>
  lossReasons: Set<string>
}

export function formatMetadataChips(
  metadata: Record<string, unknown> | null,
  sets: ChipValidationSets
): string[] {
  if (!metadata) return []
  const chips: string[] = []
  const cm = metadata.contact_method
  if (typeof cm === "string" && sets.contactMethods.has(cm)) {
    chips.push(contactMethodLabel(cm as ContactMethod))
  }
  if (typeof metadata.quoted_value_cents === "number") {
    chips.push(`R$ ${fmtBRLCompact(metadata.quoted_value_cents)}`)
  }
  if (typeof metadata.closed_value_cents === "number") {
    const confirmed = metadata.booking_confirmed === true
    chips.push(
      `R$ ${fmtBRLCompact(metadata.closed_value_cents)} · ${
        confirmed ? "reserva confirmada" : "sem reserva"
      }`
    )
  }
  if (typeof metadata.loss_reason === "string" && sets.lossReasons.has(metadata.loss_reason)) {
    chips.push(`Perdido · ${lossReasonLabel(metadata.loss_reason as LossReason)}`)
  }
  if (typeof metadata.notes === "string" && metadata.notes.length > 0) {
    chips.push(metadata.notes.slice(0, 80) + (metadata.notes.length > 80 ? "…" : ""))
  }
  return chips
}
