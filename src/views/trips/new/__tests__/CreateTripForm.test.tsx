// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const useTransitionMock = vi.fn()
let pendingValue = false
let startTransitionImpl: (cb: () => void) => void = (cb) => cb()

vi.mock("server-only", () => ({}))

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react")
  return {
    ...actual,
    useTransition: (...args: unknown[]) => useTransitionMock(...args),
  }
})

import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react"
import { CreateTripForm } from "../CreateTripForm"

function setupTransition() {
  useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
}

afterEach(cleanup)

describe("CreateTripForm preserves values on action error", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
  })

  it("renders empty inputs when state has no values", () => {
    setupTransition()
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const allNameInputs = container.querySelectorAll("input[name=name]")
    const allDestInputs = container.querySelectorAll("input[name=destination]")
    const allSpotInputs = container.querySelectorAll("input[name=totalSpots]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPerson]")
    expect((allNameInputs[0] as HTMLInputElement).value).toBe("")
    expect((allDestInputs[0] as HTMLInputElement).value).toBe("")
    expect((allSpotInputs[0] as HTMLInputElement).value).toBe("")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("")
  })

  it("shows the error message when action returned an error state", async () => {
    setupTransition()
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: { name: "X" },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    await waitFor(() => {
      expect(screen.getByText(/confira os campos/i)).toBeTruthy()
    })
  })

  it("populates inputs with action state values (regression: fields must not be lost)", async () => {
    setupTransition()
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: {
        name: "Europa 2026",
        destination: "Paris",
        departureDate: "2026-08-01",
        returnDate: "2026-08-15",
        totalSpots: "20",
        pricePerPerson: "50,00",
      },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement
    fireEvent.click(submitButton)
    await waitFor(() => {
      const allNameInputs = container.querySelectorAll("input[name=name]")
      expect((allNameInputs[0] as HTMLInputElement).value).toBe("Europa 2026")
    })
    const allDestInputs = container.querySelectorAll("input[name=destination]")
    const allDepInputs = container.querySelectorAll("input[name=departureDate]")
    const allRetInputs = container.querySelectorAll("input[name=returnDate]")
    const allSpotInputs = container.querySelectorAll("input[name=totalSpots]")
    const allPriceInputs = container.querySelectorAll("input[name=pricePerPerson]")

    expect((allDestInputs[0] as HTMLInputElement).value).toBe("Paris")
    expect((allDepInputs[0] as HTMLInputElement).value).toBe("2026-08-01")
    expect((allRetInputs[0] as HTMLInputElement).value).toBe("2026-08-15")
    expect((allSpotInputs[0] as HTMLInputElement).value).toBe("20")
    expect((allPriceInputs[0] as HTMLInputElement).value).toBe("50,00")
  })
})

describe("CreateTripForm uses design-system form controls", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("renders the submit button with the primary button touch target and classes", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    const submitButton = screen.getByRole("button", { name: /criar viagem/i })
    const className = submitButton.className
    expect(className).toContain("h-11")
    expect(className).toContain("bg-primary")
  })

  it("applies mono + h-11 on date, spots, and currency value inputs (surface-scoped)", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    for (const id of ["departureDate", "returnDate", "totalSpots", "pricePerPerson"]) {
      const el = container.querySelector(`#${id}`) as HTMLInputElement
      expect(el).toBeTruthy()
      expect(el.className).toMatch(/\bfont-mono\b/)
      expect(el.className).toMatch(/\btabular-nums\b/)
      expect(el.className).toMatch(/\bh-11\b/)
    }
  })
})

describe("CreateTripForm layout (critique A+B)", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("shows the required-fields copy and no RequiredIndicator dots", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    expect(
      screen.getByText("Todos os campos são necessários para criar o rascunho.")
    ).toBeTruthy()
    // RequiredIndicator uses role="img" with aria-label "Obrigatório"
    expect(container.querySelectorAll('[role="img"][aria-label="Obrigatório"]')).toHaveLength(0)
  })

  it("renders the three group section labels", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(screen.getByText("Identidade")).toBeTruthy()
    expect(screen.getByText("Datas")).toBeTruthy()
    expect(screen.getByText("Comercial")).toBeTruthy()
  })

  it("does not render a Cancelar link", () => {
    render(<CreateTripForm action={vi.fn() as never} />)
    expect(screen.queryByRole("link", { name: /cancelar/i })).toBeNull()
  })

  it("renders a single primary submit and footer uses mt-8", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    const submits = container.querySelectorAll('button[type="submit"]')
    expect(submits).toHaveLength(1)
    expect(submits[0].className).toContain("bg-primary")
    const footer = submits[0].parentElement
    expect(footer?.className).toMatch(/\bmt-8\b/)
    expect(footer?.className).toMatch(/\bflex\b/)
    expect(footer?.className).toMatch(/\bjustify-end\b/)
  })
})

describe("CreateTripForm field errors (server → UI)", () => {
  beforeEach(() => {
    useTransitionMock.mockReset()
    pendingValue = false
    startTransitionImpl = (cb) => cb()
    useTransitionMock.mockImplementation(() => [pendingValue, startTransitionImpl])
  })

  it("renders inline field errors and aria-invalid from action fieldErrors", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: { name: "a", destination: "Paris" },
      fieldErrors: {
        name: "Nome deve ter pelo menos 2 caracteres.",
        returnDate: "A data de volta deve ser igual ou posterior à ida.",
      },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByText(/Nome deve ter pelo menos 2 caracteres/i)).toBeTruthy()
    })
    expect(screen.getByText(/data de volta deve ser igual/i)).toBeTruthy()

    const nameInput = container.querySelector("#name") as HTMLInputElement
    const returnInput = container.querySelector("#returnDate") as HTMLInputElement
    expect(nameInput.getAttribute("aria-invalid")).toBe("true")
    expect(returnInput.getAttribute("aria-invalid")).toBe("true")
    expect(nameInput.getAttribute("aria-describedby")).toBe("name-error")
  })

  it("does not show the top banner when fieldErrors are present", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      fieldErrors: { name: "Nome inválido." },
      values: { name: "a" },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByText(/Nome inválido/i)).toBeTruthy()
    })
    // Top summary must not appear when field errors carry the detail
    expect(screen.queryByText(/Confira os campos obrigatórios/i)).toBeNull()
  })

  it("shows role=alert banner for non-field errors (slug collision)", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Já existe uma viagem com esse nome.",
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Já existe uma viagem/i)
    })
  })

  it("focuses the first invalid field after a fieldErrors response", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      fieldErrors: {
        destination: "Destino inválido.",
        name: "Nome inválido.",
      },
      values: {},
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(document.activeElement?.id).toBe("name")
    })
    const focused = document.activeElement as HTMLInputElement
    expect(focused.getAttribute("aria-invalid")).toBe("true")
    expect(focused.getAttribute("aria-describedby")).toBe("name-error")
    expect(document.getElementById("name-error")).toBeTruthy()
  })

  it("wires pricePerPerson fieldErrors to CurrencyInput (form key, not DTO cents key)", async () => {
    const action = vi.fn().mockResolvedValue({
      error: "Confira os campos obrigatórios.",
      values: { pricePerPerson: "" },
      fieldErrors: {
        pricePerPerson: "Informe um valor por pessoa maior que zero.",
      },
    })
    const { container } = render(<CreateTripForm action={action as never} />)
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(screen.getByText(/Informe um valor por pessoa maior que zero/i)).toBeTruthy()
    })
    const priceInput = container.querySelector("#pricePerPerson") as HTMLInputElement
    expect(priceInput.getAttribute("aria-invalid")).toBe("true")
    expect(priceInput.getAttribute("aria-describedby")).toBe("pricePerPerson-error")
    expect(document.getElementById("pricePerPerson-error")).toBeTruthy()
  })

  it("labels sections for assistive tech via aria-labelledby", () => {
    const { container } = render(<CreateTripForm action={vi.fn() as never} />)
    expect(container.querySelector('section[aria-labelledby="create-trip-identity"]')).toBeTruthy()
    expect(container.querySelector('section[aria-labelledby="create-trip-dates"]')).toBeTruthy()
    expect(container.querySelector('section[aria-labelledby="create-trip-commercial"]')).toBeTruthy()
  })
})
