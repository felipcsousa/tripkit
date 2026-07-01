// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

vi.mock("@/domains/leads/actions", () => ({
  bulkUpdateSubmissionStatusAction: vi.fn(async () => ({ ok: true as const, data: undefined })),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock("@/lib/feedback", () => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}))

import { SubmissionsBulkActionBar } from "../submissions-bulk-action-bar"

afterEach(() => cleanup())

describe("SubmissionsBulkActionBar a11y", () => {
  it("estado vazio (selectedCount=0) não tem violações de acessibilidade", async () => {
    const { container } = render(
      <SubmissionsBulkActionBar
        selectedCount={0} hiddenByFilter={0}
        tripId="tg-1"
        submissionIds={[]}
        onClear={vi.fn()}
      />,
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("com seleção não tem violações de acessibilidade", async () => {
    const { container } = render(
      <SubmissionsBulkActionBar
        selectedCount={3} hiddenByFilter={0}
        tripId="tg-1"
        submissionIds={["s1", "s2", "s3"]}
        onClear={vi.fn()}
      />,
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("com sub-form de Won expandido não tem violações de acessibilidade", async () => {
    const { container } = render(
      <SubmissionsBulkActionBar
        selectedCount={3} hiddenByFilter={0}
        tripId="tg-1"
        submissionIds={["s1", "s2", "s3"]}
        onClear={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
