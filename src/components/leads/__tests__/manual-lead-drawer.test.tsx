// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ManualLeadDrawer } from "../manual-lead-drawer"
import { makeFormField } from "@/components/trips/__tests__/form-field-fixtures"

const createManualLeadActionMock = vi.fn()

vi.mock("@/domains/leads/actions", () => ({
  createManualLeadAction: (...args: unknown[]) => createManualLeadActionMock(...args),
}))

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: vi.fn().mockReturnValue(false),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("ManualLeadDrawer", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <ManualLeadDrawer open={false} onOpenChange={vi.fn()} tripGroupId="tg-1" />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("renders the fixed contact fields when open", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    expect(screen.getByLabelText(/nome completo/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/telefone/i)).toBeInTheDocument()
    expect(screen.getByText(/incluindo você/i)).toBeInTheDocument()
  })

  it("has HTML5 validation attributes on the fixed fields", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    expect(screen.getByLabelText(/nome completo/i)).toBeRequired()
    expect(screen.getByLabelText(/nome completo/i)).toHaveAttribute("minlength", "2")
    expect(screen.getByLabelText(/nome completo/i)).toHaveAttribute("maxlength", "120")
    expect(screen.getByLabelText(/email/i)).toBeRequired()
    expect(screen.getByLabelText(/email/i)).toHaveAttribute("type", "email")
    expect(screen.getByLabelText(/telefone/i)).toBeRequired()
    expect(screen.getByLabelText(/telefone/i)).toHaveAttribute("type", "tel")
    expect(screen.getByLabelText(/telefone/i)).toHaveAttribute("maxlength", "16")
  })

  it("applies BR phone mask as the user types", async () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    const phone = screen.getByLabelText(/telefone/i)
    await userEvent.type(phone, "11988881234")
    expect(phone).toHaveValue("(11) 98888-1234")
  })

  it("shows traveler match warning when action returns needs_confirmation", async () => {
    createManualLeadActionMock.mockResolvedValue({
      needs_confirmation: true,
      candidate: {
        id: "trav-1", full_name: "Maria Silva", email: "maria@x.com", phone: "(11) 98888-1234",
        submission_count: 3, matched_by: "email",
      },
      all_matches: 1,
    })

    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    expect(await screen.findByText(/já existe um traveler/i)).toBeInTheDocument()
  })

  it("calls onOpenChange(false) after successful create", async () => {
    createManualLeadActionMock.mockResolvedValue({ ok: true })
    const onOpenChange = vi.fn()
    render(<ManualLeadDrawer open={true} onOpenChange={onOpenChange} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it("shows server error message when action returns error result", async () => {
    createManualLeadActionMock.mockResolvedValue({ error: "Viagem não encontrada." })
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    expect(await screen.findByText(/viagem não encontrada/i)).toBeInTheDocument()
  })

  it("disables submit while pending", async () => {
    let resolvePromise: (v: unknown) => void = () => {}
    createManualLeadActionMock.mockImplementation(
      () => new Promise((resolve) => { resolvePromise = resolve })
    )
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    await waitFor(() => expect(screen.getByRole("button", { name: /criando/i })).toBeDisabled())
    resolvePromise({ ok: true })
  })

  it("increments party size when + clicked", async () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.click(screen.getByRole("button", { name: /aumentar/i }))
    expect(screen.getByText("2")).toBeInTheDocument()
  })

  describe("with custom fields", () => {
    const sampleField = makeFormField({
      id: "f1",
      type: "short_text",
      label: "Restrição alimentar",
      help_text: "Ex: vegetariano, sem glúten",
      is_required: true,
    })

    const sampleMulti = makeFormField({
      id: "f2",
      type: "multi_choice",
      label: "Preferências",
      options: [
        { value: "beach", label: "Praia" },
        { value: "mountain", label: "Montanha" },
      ],
    })

    it("renders the custom field label and help text", () => {
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[sampleField]}
        />
      )
      expect(screen.getByLabelText(/restrição alimentar/i)).toBeInTheDocument()
      expect(screen.getByText(/sem glúten/i)).toBeInTheDocument()
    })

    it("does not render the custom section when formFields is empty", () => {
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[]}
        />
      )
      expect(screen.queryByText(/restante do formulário/i)).toBeNull()
    })

    it("blocks submit and shows top-level + per-field error when required multi_choice is empty", async () => {
      // multi_choice is used here because HTML5's per-option `required` does
      // NOT mean "at least one" — that case is the drawer's only line of
      // defense, and the custom alert is what we want to assert on.
      const requiredMulti = makeFormField({
        id: "fmulti",
        type: "multi_choice",
        label: "Interesses",
        is_required: true,
        options: [
          { value: "beach", label: "Praia" },
          { value: "mountain", label: "Montanha" },
        ],
      })
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[requiredMulti]}
        />
      )
      await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
      await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
      await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
      const form = screen.getByRole("button", { name: /criar lead/i }).closest("form")!
      fireEvent.submit(form)

      expect(createManualLeadActionMock).not.toHaveBeenCalled()
      const alerts = await screen.findAllByRole("alert")
      expect(
        alerts.some((a) => a.textContent?.toLowerCase().includes("revise os campos")),
      ).toBe(true)
      expect(screen.getByText("Este campo é obrigatório.")).toBeInTheDocument()
    })

    it("clears the per-field error when the user selects an option", async () => {
      const requiredMulti = makeFormField({
        id: "fmulti",
        type: "multi_choice",
        label: "Interesses",
        is_required: true,
        options: [
          { value: "beach", label: "Praia" },
          { value: "mountain", label: "Montanha" },
        ],
      })
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[requiredMulti]}
        />
      )
      await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
      await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
      await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
      const form = screen.getByRole("button", { name: /criar lead/i }).closest("form")!
      fireEvent.submit(form)
      expect(await screen.findByText("Este campo é obrigatório.")).toBeInTheDocument()
      await userEvent.click(screen.getByRole("checkbox", { name: /praia/i }))
      expect(screen.queryByText("Este campo é obrigatório.")).toBeNull()
    })

    it("sends custom field value in the action payload when filled", async () => {
      createManualLeadActionMock.mockResolvedValue({ ok: true })
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[sampleField]}
        />
      )
      await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
      await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
      await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
      await userEvent.type(screen.getByLabelText(/restrição alimentar/i), "Vegetariano")
      await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
      await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalled())
      const call = createManualLeadActionMock.mock.calls[0][0]
      expect(call.custom).toEqual({ f1: "Vegetariano" })
    })

    it("sends multi_choice values as string array", async () => {
      createManualLeadActionMock.mockResolvedValue({ ok: true })
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[sampleMulti]}
        />
      )
      await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
      await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
      await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
      await userEvent.click(screen.getByRole("checkbox", { name: /praia/i }))
      await userEvent.click(screen.getByRole("checkbox", { name: /montanha/i }))
      await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
      await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalled())
      expect(createManualLeadActionMock.mock.calls[0][0].custom).toEqual({
        f2: ["beach", "mountain"],
      })
    })

    it("form uses min-h-0 so flex children can shrink below their content size", () => {
    // Regression: form had `flex flex-1 flex-col` without `min-h-0`, so when
    // the form contents exceeded the Sheet's height, the footer (with the
    // submit button) was rendered below the visible popup — base-ui Sheet's
    // popup uses `overflow: visible` and does not scroll the form
    // internally. The fix is `min-h-0` on the form so the flex chain can
    // collapse and the inner `overflow-y-auto` div actually scrolls.
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[makeFormField({ id: "f1", type: "long_text" })]}
      />
    )
    const form = document.querySelector("form")
    expect(form).not.toBeNull()
    expect(form!.className).toContain("min-h-0")
  })

  it("preserves custom values through traveler-match dedup path", async () => {
      createManualLeadActionMock
        .mockResolvedValueOnce({
          needs_confirmation: true,
          candidate: {
            id: "trav-1",
            full_name: "Maria",
            email: "m@x.com",
            phone: "(11) 98888-1234",
            submission_count: 1,
            matched_by: "email",
          },
          all_matches: 1,
        })
        .mockResolvedValueOnce({ ok: true })
      render(
        <ManualLeadDrawer
          open={true}
          onOpenChange={vi.fn()}
          tripGroupId="tg-1"
          formFields={[sampleField]}
        />
      )
      await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
      await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
      await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
      await userEvent.type(screen.getByLabelText(/restrição alimentar/i), "Veg")
      await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
      await screen.findByText(/já existe um traveler/i)
      await userEvent.click(screen.getByRole("button", { name: /reutilizar sem alterar/i }))
      await waitFor(() => expect(createManualLeadActionMock).toHaveBeenCalledTimes(2))
      const confirmCall = createManualLeadActionMock.mock.calls[1][0]
      expect(confirmCall.custom).toEqual({ f1: "Veg" })
    })
  })
})
