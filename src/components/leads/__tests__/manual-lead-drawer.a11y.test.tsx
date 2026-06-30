// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { axe } from "vitest-axe"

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

import { ManualLeadDrawer } from "../manual-lead-drawer"

describe("ManualLeadDrawer a11y", () => {
  it("has no axe violations in step 1", async () => {
    const { container } = render(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("has no axe violations when reviewing dedup", async () => {
    createManualLeadActionMock.mockResolvedValue({
      needs_confirmation: true,
      candidate: {
        id: "trav-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234",
        submission_count: 3, matched_by: "email",
      },
      all_matches: 1,
    })
    const { container } = render(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    await screen.findByText(/já existe um traveler/i)
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("has no axe violations when custom fields are populated", async () => {
    const { container } = render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[
          {
            id: "f1",
            trip_group_id: "tg-1",
            type: "short_text",
            label: "Restrição alimentar",
            placeholder: null,
            help_text: null,
            is_required: true,
            sort_order: 0,
            options: null,
            deleted_at: null,
            created_at: "",
            updated_at: "",
          },
          {
            id: "f2",
            trip_group_id: "tg-1",
            type: "single_choice",
            label: "Contato preferido",
            placeholder: null,
            help_text: null,
            is_required: false,
            sort_order: 1,
            options: [
              { value: "whatsapp", label: "WhatsApp" },
              { value: "phone", label: "Telefone" },
            ],
            deleted_at: null,
            created_at: "",
            updated_at: "",
          },
        ]}
      />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("error alerts have role=alert and are queryable when action fails", async () => {
    createManualLeadActionMock.mockResolvedValue({ error: "Viagem não encontrada." })
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
        formFields={[
          {
            id: "f1",
            trip_group_id: "tg-1",
            type: "short_text",
            label: "Restrição",
            placeholder: null,
            help_text: null,
            is_required: true,
            sort_order: 0,
            options: null,
            deleted_at: null,
            created_at: "",
            updated_at: "",
          },
        ]}
      />
    )
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria")
    await userEvent.type(screen.getByLabelText(/email/i), "m@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.type(screen.getByLabelText(/restrição/i), "Veg")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))
    const alerts = await screen.findAllByRole("alert")
    expect(alerts.length).toBeGreaterThanOrEqual(1)
  })
})
