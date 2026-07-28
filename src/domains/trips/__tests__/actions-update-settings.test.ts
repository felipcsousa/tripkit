import { describe, it, expect, vi, beforeEach } from "vitest"
import { ZodError } from "zod"

const mocks = vi.hoisted(() => ({
  updateTripGroupSettings: vi.fn(),
  editFormField: vi.fn(),
  parseFormFieldOptions: vi.fn(),
  revalidatePath: vi.fn(),
  requireAgencyContext: vi.fn(),
  getTripGroup: vi.fn(),
  selectFormFieldOwnership: vi.fn(),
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

vi.mock("@/domains/trips/services/trip-groups", () => ({
  updateTripGroupSettings: (...args: unknown[]) => mocks.updateTripGroupSettings(...args),
  getTripGroup: (...args: unknown[]) => mocks.getTripGroup(...args),
}))

vi.mock("@/domains/trips/services/form-fields", () => ({
  editFormField: (...args: unknown[]) => mocks.editFormField(...args),
}))

vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldOwnership: (...args: unknown[]) =>
    mocks.selectFormFieldOwnership(...args),
  updateFormField: vi.fn(),
}))

vi.mock("@/domains/trips/schemas/form-field", () => ({
  parseFormFieldOptions: (...args: unknown[]) => mocks.parseFormFieldOptions(...args),
}))

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mocks.revalidatePath(...args),
}))

import { editFormFieldAction, updateTripGroupAction } from "../actions"

const TRIP_ID = "00000000-0000-4000-8000-000000000001"

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData()
  for (const [k, v] of Object.entries(entries)) fd.set(k, v)
  return fd
}

describe("updateTripGroupAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
    mocks.getTripGroup.mockResolvedValue({ id: TRIP_ID, agency_id: "agency-1" })
  })

  it("returns null on success and forwards the patch to the service", async () => {
    mocks.updateTripGroupSettings.mockResolvedValueOnce({ id: TRIP_ID })

    const fd = makeFormData({
      name: "Updated",
      destination: "PE",
      departureDate: "2026-10-01",
      returnDate: "2026-10-10",
      totalSpots: "20",
      pricePerPerson: "1.234,56",
      coverImageUrl: "https://cdn.example.com/img.jpg",
      publicDescription: "A lovely trip",
      interestDeadline: "2026-09-01",
    })

    const result = await updateTripGroupAction(TRIP_ID, null, fd)
    expect(result).toBeNull()
    expect(mocks.updateTripGroupSettings).toHaveBeenCalledWith(
      TRIP_ID,
      expect.objectContaining({
        id: TRIP_ID,
        name: "Updated",
        destination: "PE",
        pricePerPersonCents: 123456,
        coverImageUrl: "https://cdn.example.com/img.jpg",
        publicDescription: "A lovely trip",
      })
    )
  })

  it("skips empty optional fields and leaves them undefined", async () => {
    mocks.updateTripGroupSettings.mockResolvedValueOnce({ id: TRIP_ID })

    const fd = makeFormData({
      name: "X",
      destination: "Y",
      departureDate: "2026-10-01",
      returnDate: "2026-10-10",
      totalSpots: "5",
      pricePerPerson: "100",
      // coverImageUrl, publicDescription, interestDeadline omitted
    })

    await updateTripGroupAction(TRIP_ID, null, fd)
    expect(mocks.updateTripGroupSettings).toHaveBeenCalledWith(
      TRIP_ID,
      expect.objectContaining({
        coverImageUrl: undefined,
        publicDescription: undefined,
      })
    )
  })

  it("treats an empty pricePerPerson as undefined (not 0)", async () => {
    mocks.updateTripGroupSettings.mockResolvedValueOnce({ id: TRIP_ID })

    const fd = makeFormData({
      name: "X",
      destination: "Y",
      departureDate: "2026-10-01",
      returnDate: "2026-10-10",
      totalSpots: "5",
      pricePerPerson: "",
    })

    await updateTripGroupAction(TRIP_ID, null, fd)
    expect(mocks.updateTripGroupSettings).toHaveBeenCalledWith(
      TRIP_ID,
      expect.objectContaining({ pricePerPersonCents: undefined })
    )
  })

  it("returns a localized error and per-field errors when the schema throws ZodError", async () => {
    mocks.updateTripGroupSettings.mockRejectedValueOnce(
      new ZodError([
        { path: ["name"], message: "Informe um nome com pelo menos 2 caracteres.", code: "too_small", origin: "string" },
        { path: ["returnDate"], message: "A volta precisa ser no mesmo dia ou depois da ida.", code: "custom", origin: "string" },
      ] as never)
    )

    const fd = makeFormData({
      name: "X",
      destination: "Y",
      departureDate: "2026-10-01",
      returnDate: "2026-09-01",
      totalSpots: "5",
      pricePerPerson: "100",
    })

    const result = await updateTripGroupAction(TRIP_ID, null, fd)
    expect(result?.error).toMatch(/confira os campos/i)
    expect(result?.fieldErrors).toEqual({
      name: "Informe um nome com pelo menos 2 caracteres.",
      returnDate: "A volta precisa ser no mesmo dia ou depois da ida.",
    })
    expect(result?.values).toEqual({
      name: "X",
      destination: "Y",
      departureDate: "2026-10-01",
      returnDate: "2026-09-01",
      totalSpots: "5",
      pricePerPerson: "100",
    })
  })

  it("returns a generic error for unexpected failures", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.updateTripGroupSettings.mockRejectedValueOnce(new Error("connection reset"))

    const fd = makeFormData({
      name: "X",
      destination: "Y",
      departureDate: "2026-10-01",
      returnDate: "2026-10-10",
      totalSpots: "5",
      pricePerPerson: "100",
    })

    const result = await updateTripGroupAction(TRIP_ID, null, fd)
    expect(result?.error).toMatch(/salvar|tente novamente/i)
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })
})

describe("editFormFieldAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requireAgencyContext.mockResolvedValue({
      agencyId: "agency-1",
      userId: "u1",
      role: "owner",
    })
    mocks.getTripGroup.mockResolvedValue({ id: TRIP_ID, agency_id: "agency-1" })
    mocks.selectFormFieldOwnership.mockResolvedValue({
      id: "f-1",
      tripGroupId: TRIP_ID,
      agencyId: "agency-1",
    })
  })

  it("returns null on success and forwards the patch", async () => {
    mocks.parseFormFieldOptions.mockReturnValueOnce({ ok: true, value: [{ value: "a", label: "A" }] })
    mocks.editFormField.mockResolvedValueOnce(undefined)

    const fd = makeFormData({
      id: "f-1",
      label: "Updated",
      placeholder: "Type here",
      helpText: "Help",
      isRequired: "on",
    })

    const result = await editFormFieldAction(TRIP_ID, null, fd)
    expect(result).toBeNull()
    expect(mocks.editFormField).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "f-1",
        tripGroupId: TRIP_ID,
        label: "Updated",
        placeholder: "Type here",
        helpText: "Help",
        isRequired: true,
        options: [{ value: "a", label: "A" }],
      })
    )
  })

  it("treats isRequired absent as undefined", async () => {
    mocks.parseFormFieldOptions.mockReturnValueOnce({ ok: true, value: null })
    mocks.editFormField.mockResolvedValueOnce(undefined)

    const fd = makeFormData({
      id: "f-2",
      label: "X",
      placeholder: "",
      helpText: "",
    })

    await editFormFieldAction(TRIP_ID, null, fd)
    expect(mocks.editFormField).toHaveBeenCalledWith(
      expect.objectContaining({ isRequired: undefined })
    )
  })

  it("returns a localized error when parseFormFieldOptions rejects the payload", async () => {
    mocks.parseFormFieldOptions.mockReturnValueOnce({ ok: false, error: "bad json" })

    const fd = makeFormData({ id: "f-1", label: "x" })
    const result = await editFormFieldAction(TRIP_ID, null, fd)
    expect(result?.error).toMatch(/opcoes invalidas/i)
    expect(mocks.editFormField).not.toHaveBeenCalled()
  })

  it("returns a localized error when the service throws", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.parseFormFieldOptions.mockReturnValueOnce({ ok: true, value: null })
    mocks.editFormField.mockRejectedValueOnce(new Error("db down"))

    const fd = makeFormData({ id: "f-1", label: "x" })
    const result = await editFormFieldAction(TRIP_ID, null, fd)
    expect(result?.error).toMatch(/salvar o campo/i)
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })
})