// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { makeFormField } from "@/components/trips/__tests__/form-field-fixtures"

const manualLeadDrawerSpy = vi.fn()

vi.mock("@/components/leads/manual-lead-drawer", () => ({
  ManualLeadDrawer: (props: { formFields?: ReturnType<typeof makeFormField>[] }) => {
    manualLeadDrawerSpy(props)
    return null
  },
}))
vi.mock("@/components/trips/submissions-drawer", () => ({ SubmissionsDrawer: () => null }))
vi.mock("@/components/trips/submission-row", () => ({ SubmissionRow: () => null }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { SubmissionsTab } from "../SubmissionsTab"

afterEach(() => {
  cleanup()
  manualLeadDrawerSpy.mockClear()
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
})
