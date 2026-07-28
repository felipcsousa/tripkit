import { describe, it, expect, vi, beforeEach } from "vitest"
import { ZodError } from "zod"

const mocks = vi.hoisted(() => ({
  requireAgencyContext: vi.fn(),
  createTripGroupDraft: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((_url: string) => {
    throw new Error("NEXT_REDIRECT")
  }),
  logoutWithReason: vi.fn(async (_reason: "no_agency") => {
    throw new Error("NEXT_REDIRECT")
  }),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: (msg?: string) => mocks.requireAgencyContext(msg),
}))
vi.mock("@/domains/_shared/errors", () => ({
  AgencyRoleError: class AgencyRoleError extends Error {
    constructor(message?: string) {
      super(message ?? "forbidden")
      this.name = "AgencyRoleError"
    }
  },
}))

vi.mock("@/domains/_shared/actions", () => ({
  logout: () => mocks.logoutWithReason(undefined as never),
  logoutWithReason: (reason: "no_agency") => mocks.logoutWithReason(reason),
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  createTripGroupDraft: (...args: unknown[]) => mocks.createTripGroupDraft(...args),
}))

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mocks.revalidatePath(...args),
}))

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mocks.redirect(url),
}))

import { createTripGroupAction } from "../actions"

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe("createTripGroupAction", () => {
  beforeEach(() => {
    mocks.requireAgencyContext.mockReset()
    mocks.createTripGroupDraft.mockReset()
    mocks.revalidatePath.mockReset()
    mocks.redirect.mockReset()
  })

  it("calls logoutWithReason and throws redirect when the user has no agency", async () => {
    mocks.requireAgencyContext.mockRejectedValue(new Error("unauthenticated"))

    const fd = makeFormData({
      name: "Europa 2026",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "5000",
    })

    await expect(createTripGroupAction(null, fd)).rejects.toThrow("NEXT_REDIRECT")

    expect(mocks.logoutWithReason).toHaveBeenCalledWith("no_agency")
    expect(mocks.createTripGroupDraft).not.toHaveBeenCalled()
    expect(mocks.revalidatePath).not.toHaveBeenCalled()
    expect(mocks.redirect).not.toHaveBeenCalled()
  })

  it("creates the trip and redirects when the user has an agency", async () => {
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockResolvedValue({ id: "trip-1" })

    const fd = makeFormData({
      name: "Europa 2026",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "50,00",
    })

    await expect(createTripGroupAction(null, fd)).rejects.toThrow("NEXT_REDIRECT")

    expect(mocks.createTripGroupDraft).toHaveBeenCalledTimes(1)
    expect(mocks.createTripGroupDraft).toHaveBeenCalledWith(
      expect.objectContaining({ pricePerPersonCents: 5000 })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips")
    expect(mocks.redirect).toHaveBeenCalledWith("/trips/trip-1")
  })

  it("parses BRL-formatted price from a single text input (no hidden input needed)", async () => {
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockResolvedValue({ id: "trip-2" })

    const fd = makeFormData({
      name: "Trip",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "10",
      pricePerPerson: "1.234,56",
    })

    await expect(createTripGroupAction(null, fd)).rejects.toThrow("NEXT_REDIRECT")
    expect(mocks.createTripGroupDraft).toHaveBeenCalledWith(
      expect.objectContaining({ pricePerPersonCents: 123456 })
    )
  })

  it("returns error when price is empty or zero (preserves user-typed values)", async () => {
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockRejectedValue(
      new ZodError([{ path: ["pricePerPersonCents"], message: "Informe um valor por pessoa maior que zero.", code: "too_small", origin: "number", minimum: 1, inclusive: true } as never])
    )

    const fd = makeFormData({
      name: "Trip",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "10",
      pricePerPerson: "",
    })

    const result = await createTripGroupAction(null, fd)

    expect(result?.error).toMatch(/confira os campos/i)
    expect(result?.values?.pricePerPerson).toBe("")
    // Service DTO key must map to form field name for CreateTripForm wiring.
    expect(result?.fieldErrors).toEqual({
      pricePerPerson: "Informe um valor por pessoa maior que zero.",
    })
    expect(result?.fieldErrors).not.toHaveProperty("pricePerPersonCents")
  })

  it("preserves form values and returns validation error when schema fails", async () => {
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockRejectedValue(
      new ZodError([{ path: ["name"], message: "Informe um nome com pelo menos 2 caracteres.", code: "too_small", origin: "string", minimum: 2, inclusive: true } as never])
    )

    const fd = makeFormData({
      name: "a",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "50,00",
    })

    const result = await createTripGroupAction(null, fd)

    expect(result).toEqual({
      error: "Confira os campos obrigatórios.",
      values: {
        name: "a",
        destination: "Paris",
        departureDate: "2026-08-01",
        returnDate: "2026-08-15",
        totalSpots: "20",
        pricePerPerson: "50,00",
      },
      fieldErrors: {
        name: "Informe um nome com pelo menos 2 caracteres.",
      },
    })
  })

  it("returns slug_collision error without values when name collides repeatedly", async () => {
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockRejectedValue(new Error("slug_collision"))

    const fd = makeFormData({
      name: "Europa 2026",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "5000",
    })

    const result = await createTripGroupAction(null, fd)

    expect(result).toEqual({
      error: "Já existe uma viagem com esse nome.",
    })
    expect(result).not.toHaveProperty("values")
  })

  it("returns generic error with values and logs server-side for unexpected errors", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.createTripGroupDraft.mockRejectedValue(new Error("connection timeout"))

    const fd = makeFormData({
      name: "Europa 2026",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "50,00",
    })

    const result = await createTripGroupAction(null, fd)

    expect(result?.error).toBe("Não foi possível criar a viagem. Tente novamente.")
    expect(result?.values).toEqual({
      name: "Europa 2026",
      destination: "Paris",
      departureDate: "2026-08-01",
      returnDate: "2026-08-15",
      totalSpots: "20",
      pricePerPerson: "50,00",
    })
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })
})
