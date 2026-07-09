// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { makeFormField } from "@/components/trips/__tests__/form-field-fixtures"

const manualLeadDrawerSpy = vi.fn()
const bulkActionBarMountSpy = vi.fn()

vi.mock("@/components/leads/manual-lead-drawer", () => ({
  ManualLeadDrawer: (props: { formFields?: ReturnType<typeof makeFormField>[] }) => {
    manualLeadDrawerSpy(props)
    return null
  },
}))
vi.mock("@/components/trips/submissions-drawer", () => ({ SubmissionsDrawer: () => null }))
vi.mock("@/components/trips/submission-row", () => ({ SubmissionRow: () => null }))
vi.mock("@/components/trips/submissions-bulk-action-bar", () => ({
  SubmissionsBulkActionBar: (props: { selectedCount: number; className?: string }) => {
    bulkActionBarMountSpy(props)
    return (
      <div
        data-testid="bulk-action-bar-mock"
        data-selected={props.selectedCount}
        data-sticky-class={props.className}
      />
    )
  },
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/trips/tg-1/submissions",
}))

import { SubmissionsTab } from "../SubmissionsTab"

const baseSubmissions = [
  { id: "s1", status: "lost", source: "manual", custom_field_values: {}, submitted_at: "2026-06-25T16:39:00Z", created_at: "2026-06-25T16:39:00Z", updated_at: "2026-06-25T16:39:00Z", trip_group_id: "tg-1", created_by_user_id: null, travelers: { id: "t1", full_name: "Test", email: "test@test.com", phone: "(34) 98887-0022" } },
  { id: "s2", status: "won", source: "manual", custom_field_values: {}, submitted_at: "2026-06-25T16:38:00Z", created_at: "2026-06-25T16:38:00Z", updated_at: "2026-06-25T16:38:00Z", trip_group_id: "tg-1", created_by_user_id: null, travelers: { id: "t2", full_name: "Test", email: "test@test.com", phone: "(34) 98887-0022" } },
] as never

afterEach(() => {
  cleanup()
  manualLeadDrawerSpy.mockClear()
  bulkActionBarMountSpy.mockClear()
})

describe("SubmissionsTab", () => {
  it("forwards formFields to ManualLeadDrawer", () => {
    const fields = [makeFormField({ id: "f1" })]
    render(
      <SubmissionsTab
        tripId="tg-1"
        initialSubmissions={[]}
        tripStatus="draft"
        canCreateManual={true}
        formFields={fields}
      />
    )
    expect(manualLeadDrawerSpy).toHaveBeenCalled()
    const lastCall = manualLeadDrawerSpy.mock.calls.at(-1)?.[0] as {
      formFields?: ReturnType<typeof makeFormField>[]
    }
    expect(lastCall?.formFields).toBe(fields)
  })

  it("does not stack an extra top border under the tab nav (rhythm under tabs)", () => {
    const { container } = render(
      <SubmissionsTab
        tripId="tg-1"
        initialSubmissions={[]}
        tripStatus="draft"
        canCreateManual={true}
        formFields={[]}
      />
    )
    const section = container.querySelector("section")
    expect(section?.className).not.toMatch(/border-t/)
    expect(section?.className).not.toMatch(/\bpt-(8|10)\b/)
  })

  it("does not mount a sticky wrapper until at least one row is selected", () => {
    const { container } = render(
      <SubmissionsTab
        tripId="tg-1"
        initialSubmissions={baseSubmissions}
        tripStatus="capturing"
        canCreateManual={true}
        formFields={[]}
      />
    )
    // No checkbox is ticked in this render, so the sticky bar slot must
    // not occupy any vertical space — otherwise we'd see the
    // "flutuando" gap the user reported.
    const wrappers = container.querySelectorAll("[data-sticky-wrapper]")
    expect(wrappers.length).toBe(0)
    // The list uses hairline dividers, NOT a rounded card container
    // (DESIGN.md §5: cards reserved for genuinely contained units).
    const cardList = container.querySelector(".overflow-hidden.rounded-lg")
    expect(cardList).toBeNull()
    // And the list must not reserve space for a bar that isn't there.
    const list = container.querySelector("[data-submission-list]")
    expect(list?.className).not.toMatch(/\bpb-(24|20)\b/)
  })

  it("does not pin the bar slot in the empty-state either", () => {
    const { container } = render(
      <SubmissionsTab
        tripId="tg-1"
        initialSubmissions={[]}
        tripStatus="draft"
        canCreateManual={true}
        formFields={[]}
      />
    )
    const wrappers = container.querySelectorAll("[data-sticky-wrapper]")
    expect(wrappers.length).toBe(0)
  })
})
