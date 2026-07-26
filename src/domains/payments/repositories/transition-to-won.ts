import "server-only"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { generateInstallments } from "@/domains/payments/services/generate-installments"
import {
  DEFAULT_CURRENCY,
  type PaymentMethod,
} from "@/domains/payments/schemas/payment-plan"

/**
 * Wire shape sent to the `transition_to_won_with_payment_plan` RPC.
 * Snake_case is intentional: the RPC reads `closed_value_cents`
 * directly from `p_metadata`. The Zod schema validates the RPC's
 * return shape so callers don't have to `as string` the result.
 */
const rpcReturnSchema = z.string().max(36).uuid()

export interface TransitionToWonWithPlanInput {
  submissionId: string
  userId: string
  totalCents: number
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes?: string
  /**
   * Free-form metadata persisted into `submission_status_history`.
   * Carries `closed_value_cents` (the audit signal); other keys
   * can ride along but the lead-action path only sends the
   * closed value to keep the schema tight.
   */
  metadata: { closed_value_cents: number }
}

/** YYYY-MM-DD slice from an ISO datetime — lives here because the
 * `transition_to_won_with_payment_plan` RPC consumes date-only strings. */
function toIsoDate(d: Date): string {
  return d.toISOString().substring(0, 10)
}

export async function transitionToWonWithPaymentPlan(
  input: TransitionToWonWithPlanInput
): Promise<{ planId: string }> {
  const installments = generateInstallments({
    totalCents: input.totalCents,
    depositCents: input.depositCents,
    installmentCount: input.installmentCount,
    firstDueDate: new Date(input.firstDueDate),
    today: new Date(),
  })

  const supabase = await createClient()
  const { data, error } = await supabase.rpc(
    "transition_to_won_with_payment_plan",
    {
      p_submission_id: input.submissionId,
      p_metadata: input.metadata,
      p_user_id: input.userId,
      p_plan: {
        totalCents: input.totalCents,
        currency: DEFAULT_CURRENCY,
        depositCents: input.depositCents,
        installmentCount: input.installmentCount,
        firstDueDate: input.firstDueDate,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
      },
      p_installments: installments.map((i) => ({
        position: i.position,
        dueDate: toIsoDate(i.dueDate),
        amountCents: i.amountCents,
      })),
    }
  )
  if (error) throw error

  // Narrow the RPC's `unknown` return into a UUID string so callers
  // receive a typed payload without `as string` casts at every site.
  const planId = rpcReturnSchema.parse(data)
  return { planId }
}
