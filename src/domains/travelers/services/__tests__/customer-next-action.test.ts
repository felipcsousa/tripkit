import { describe, expect, it } from "vitest"
import {
  deriveCustomerNextAction,
  pickFollowUpSubmission,
  pickNewestWonWithoutActivePlan,
  type CustomerNextActionInput,
} from "../customer-next-action"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
const TRIP_GROUP_ID = "22222222-2222-4222-8222-222222222222"
const SUBMISSION_ID = "33333333-3333-4333-8333-333333333333"

const BASE: CustomerNextActionInput = {
  travelerId: TRAVELER_ID,
  overdueInstallmentsCount: 0,
  overdueAmountCents: 0,
  customerStatus: "recorrente",
  submissionsCount: 3,
  lastActivityAt: "2026-07-10T12:00:00.000Z",
  wonWithoutPlan: null,
  followUp: null,
  now: new Date("2026-07-16T12:00:00.000Z"),
}

describe("deriveCustomerNextAction", () => {
  it("routes overdue customers to filtered receivables with a formatted amount", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 2,
      overdueAmountCents: 123456,
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "collect",
        label: "Cobrar R$ 1.234,56",
        href: `/receivables?traveler=${TRAVELER_ID}`,
        body: "Entre em contato para regularizar o pagamento.",
        callout: true,
      }),
    )
    expect(action?.headline).toMatch(/2 parcelas em atraso/i)
  })

  it("uses the receivables label without a zero currency amount", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 1,
      overdueAmountCents: 0,
    })

    expect(action?.kind).toBe("collect")
    expect(action?.label).toBe("Cobrar no Recebíveis")
    expect(action?.label).not.toMatch(/R\$\s*0/)
    expect(action?.href).toBe(`/receivables?traveler=${TRAVELER_ID}`)
    expect(action?.callout).toBe(true)
  })

  it("keeps collect above create-plan and follow-up signals", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 1,
      overdueAmountCents: 1000,
      wonWithoutPlan: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action?.kind).toBe("collect")
  })

  it("keeps create-plan above follow-up signals", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "novo",
      submissionsCount: 1,
      wonWithoutPlan: {
        submissionId: SUBMISSION_ID,
        tripGroupId: TRIP_GROUP_ID,
      },
      followUp: {
        submissionId: "44444444-4444-4444-8444-444444444444",
        tripGroupId: "55555555-5555-4555-8555-555555555555",
      },
    })

    expect(action?.kind).toBe("create_plan")
    expect(action?.href).toBe(
      `/trips/${TRIP_GROUP_ID}/submissions?submission=${SUBMISSION_ID}`,
    )
  })

  it("routes the newest won submission without a plan to the drawer", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      wonWithoutPlan: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "create_plan",
        label: "Criar plano de pagamento",
        href: `/trips/${TRIP_GROUP_ID}/submissions?submission=${SUBMISSION_ID}`,
        body: "Organize os próximos recebimentos desta venda.",
        callout: false,
      }),
    )
  })

  it("routes a new customer with at most one submission to follow-up", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "novo",
      submissionsCount: 1,
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "follow_up",
        label: "Continuar atendimento",
        href: `/trips/${TRIP_GROUP_ID}/submissions?submission=${SUBMISSION_ID}`,
        body: "Retome a conversa para avançar este atendimento.",
        callout: false,
      }),
    )
  })

  it("routes stale non-VIP activity after more than 14 days", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "recorrente",
      lastActivityAt: "2026-07-01T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action?.kind).toBe("follow_up")
    expect(action?.label).toBe("Continuar atendimento")
  })

  it("does not treat exactly 14 days as stale and does not route VIPs for staleness", () => {
    const exactBoundary = deriveCustomerNextAction({
      ...BASE,
      lastActivityAt: "2026-07-02T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })
    const vip = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "vip",
      lastActivityAt: "2026-06-01T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(exactBoundary).toBeNull()
    expect(vip).toBeNull()
  })

  it("returns no action when a signal has no routable target", () => {
    expect(
      deriveCustomerNextAction({
        ...BASE,
        customerStatus: "novo",
        submissionsCount: 1,
        followUp: null,
      }),
    ).toBeNull()
  })

  it("returns null for a customer without an operational signal", () => {
    expect(deriveCustomerNextAction(BASE)).toBeNull()
  })
})

describe("pickNewestWonWithoutActivePlan", () => {
  type Row = Parameters<typeof pickNewestWonWithoutActivePlan>[0][number]

  const oldWon: Row = {
    id: "old-won",
    trip_group_id: "trip-old",
    status: "won",
    submitted_at: "2026-05-01T12:00:00.000Z",
  }
  const newestWon: Row = {
    id: "newest-won",
    trip_group_id: "trip-new",
    status: "won",
    submitted_at: "2026-06-10T12:00:00.000Z",
  }
  const contacted: Row = {
    id: "contacted",
    trip_group_id: "trip-c",
    status: "contacted",
    submitted_at: "2026-06-15T12:00:00.000Z",
  }

  it("returns null when there are no submissions", () => {
    expect(pickNewestWonWithoutActivePlan([], new Set())).toBeNull()
  })

  it("returns null when no submission is in 'won' status", () => {
    expect(
      pickNewestWonWithoutActivePlan([contacted], new Set()),
    ).toBeNull()
  })

  it("returns null when every won submission already has an active plan", () => {
    expect(
      pickNewestWonWithoutActivePlan(
        [oldWon, newestWon],
        new Set([oldWon.id, newestWon.id]),
      ),
    ).toBeNull()
  })

  it("picks the newest won submission by submitted_at", () => {
    expect(
      pickNewestWonWithoutActivePlan(
        [oldWon, newestWon],
        new Set([oldWon.id]),
      ),
    ).toEqual({ submissionId: newestWon.id, tripGroupId: newestWon.trip_group_id })
  })

  it("falls back to the older won when the newest already has a plan", () => {
    expect(
      pickNewestWonWithoutActivePlan(
        [oldWon, newestWon],
        new Set([newestWon.id]),
      ),
    ).toEqual({ submissionId: oldWon.id, tripGroupId: oldWon.trip_group_id })
  })
})

describe("pickFollowUpSubmission", () => {
  type Row = Parameters<typeof pickFollowUpSubmission>[0][number]

  it("returns null when there are no submissions", () => {
    expect(pickFollowUpSubmission([])).toBeNull()
  })

  it("prefers the newest non-terminal submission when one exists", () => {
    const newerContacted: Row = {
      id: "newer-contacted",
      trip_group_id: "trip-nc",
      status: "contacted",
      submitted_at: "2026-06-20T12:00:00.000Z",
    }
    const olderNegotiating: Row = {
      id: "older-negotiating",
      trip_group_id: "trip-on",
      status: "negotiating",
      submitted_at: "2026-06-10T12:00:00.000Z",
    }
    const won: Row = {
      id: "won",
      trip_group_id: "trip-w",
      status: "won",
      submitted_at: "2026-06-25T12:00:00.000Z",
    }
    expect(
      pickFollowUpSubmission([newerContacted, olderNegotiating, won]),
    ).toEqual({
      submissionId: newerContacted.id,
      tripGroupId: newerContacted.trip_group_id,
    })
  })

  it("falls back to the latest submission by submitted_at when no non-terminal row exists", () => {
    const olderWon: Row = {
      id: "older-won",
      trip_group_id: "trip-ow",
      status: "won",
      submitted_at: "2026-05-01T12:00:00.000Z",
    }
    const newestWon: Row = {
      id: "newest-won",
      trip_group_id: "trip-nw",
      status: "won",
      submitted_at: "2026-06-15T12:00:00.000Z",
    }
    const lost: Row = {
      id: "lost",
      trip_group_id: "trip-l",
      status: "lost",
      submitted_at: "2026-06-20T12:00:00.000Z",
    }
    expect(pickFollowUpSubmission([olderWon, newestWon, lost])).toEqual({
      submissionId: lost.id,
      tripGroupId: lost.trip_group_id,
    })
  })
})
