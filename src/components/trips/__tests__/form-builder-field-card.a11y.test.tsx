// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1",
  trip_group_id: "t-1",
  type: "email",
  label: "Email",
  placeholder: null,
  help_text: null,
  is_required: true,
  sort_order: 0,
  options: null,
  deleted_at: null,
  created_at: "",
  updated_at: "",
}

describe("FormBuilderFieldCard a11y", () => {
  afterEach(() => cleanup())

  it("has no violations when collapsed", async () => {
    const { container } = render(
      <FormBuilderFieldCard
        field={field}
        expanded={false}
        onClick={() => {}}
        onPatch={() => {}}
        onDone={() => {}}
        onArchive={() => {}}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("has no violations when expanded", async () => {
    const { container } = render(
      <FormBuilderFieldCard
        field={field}
        expanded
        onClick={() => {}}
        onPatch={() => {}}
        onDone={() => {}}
        onArchive={() => {}}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
