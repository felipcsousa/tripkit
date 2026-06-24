import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

describe("TripSubmissionsPage", () => {
  it("loads form fields through the service, not the repository", () => {
    // The page is a Server Component that calls getActiveFormFields in
    // parallel with listSubmissions. We assert at the source level so the
    // contract is locked in without spinning up a full server render.
    const source = readFileSync(
      resolve(__dirname, "../[tripId]/submissions/page.tsx"),
      "utf8",
    )
    expect(source).toMatch(/getActiveFormFields/)
    expect(source).not.toMatch(/selectFormFieldsByTrip/)
    expect(source).not.toMatch(/@\/domains\/trips\/repositories\/form-fields/)
  })
})
