// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormFieldInput } from "../form-field-input"
import { makeFormField } from "./form-field-fixtures"

afterEach(() => cleanup())

describe("FormFieldInput", () => {
  it("renders a text input by default", () => {
    render(<FormFieldInput field={makeFormField()} value="" onChange={() => {}} />)
    expect(screen.getByLabelText(/field label/i).tagName).toBe("INPUT")
  })

  it("renders long_text as a textarea", () => {
    render(
      <FormFieldInput
        field={makeFormField({ type: "long_text" })}
        value=""
        onChange={() => {}}
      />
    )
    expect(screen.getByLabelText(/field label/i).tagName).toBe("TEXTAREA")
  })

  it("renders email input with type=email", () => {
    render(
      <FormFieldInput field={makeFormField({ type: "email" })} value="" onChange={() => {}} />
    )
    expect(screen.getByLabelText(/field label/i)).toHaveAttribute("type", "email")
  })

  it("renders number input with type=number", () => {
    render(
      <FormFieldInput field={makeFormField({ type: "number" })} value="" onChange={() => {}} />
    )
    expect(screen.getByLabelText(/field label/i)).toHaveAttribute("type", "number")
  })

  it("renders date input with type=date", () => {
    render(
      <FormFieldInput field={makeFormField({ type: "date" })} value="" onChange={() => {}} />
    )
    expect(screen.getByLabelText(/field label/i)).toHaveAttribute("type", "date")
  })

  it("renders phone input with type=tel", () => {
    render(
      <FormFieldInput field={makeFormField({ type: "phone" })} value="" onChange={() => {}} />
    )
    expect(screen.getByLabelText(/field label/i)).toHaveAttribute("type", "tel")
  })

  it("renders single_choice radios", () => {
    const field = makeFormField({
      id: "f1",
      type: "single_choice",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    })
    render(<FormFieldInput field={field} value={null} onChange={() => {}} />)
    expect(screen.getByRole("radio", { name: "A" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "B" })).toBeInTheDocument()
  })

  it("calls onChange with the selected value for single_choice", async () => {
    const onChange = vi.fn()
    const field = makeFormField({
      id: "f1",
      type: "single_choice",
      options: [{ value: "a", label: "A" }],
    })
    render(<FormFieldInput field={field} value={null} onChange={onChange} />)
    await userEvent.click(screen.getByRole("radio", { name: "A" }))
    expect(onChange).toHaveBeenLastCalledWith("a")
  })

  it("renders multi_choice checkboxes", () => {
    const field = makeFormField({
      id: "f1",
      type: "multi_choice",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    })
    render(<FormFieldInput field={field} value={[]} onChange={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "A" })).toBeInTheDocument()
  })

  it("calls onChange with the typed value for text", async () => {
    const onChange = vi.fn()
    render(<FormFieldInput field={makeFormField()} value="" onChange={onChange} />)
    await userEvent.type(screen.getByLabelText(/field label/i), "x")
    expect(onChange).toHaveBeenLastCalledWith("x")
  })

  it("toggles multi_choice options (add then remove)", async () => {
    const onChange = vi.fn()
    const field = makeFormField({
      id: "f1",
      type: "multi_choice",
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    })
    const { rerender } = render(<FormFieldInput field={field} value={[]} onChange={onChange} />)
    await userEvent.click(screen.getByRole("checkbox", { name: "A" }))
    expect(onChange).toHaveBeenLastCalledWith(["a"])
    rerender(<FormFieldInput field={field} value={["a"]} onChange={onChange} />)
    await userEvent.click(screen.getByRole("checkbox", { name: "A" }))
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it("does not set required on individual multi_choice checkboxes", () => {
    const field = makeFormField({
      id: "f1",
      type: "multi_choice",
      is_required: true,
      options: [{ value: "a", label: "A" }],
    })
    render(<FormFieldInput field={field} value={[]} onChange={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "A" })).not.toBeRequired()
  })

  it("sets aria-required on choice fieldsets when required", () => {
    const field = makeFormField({
      id: "f1",
      type: "single_choice",
      is_required: true,
      options: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    })
    const { container } = render(<FormFieldInput field={field} value={null} onChange={() => {}} />)
    expect(container.querySelector("fieldset")).toHaveAttribute("aria-required", "true")
  })

  it("sets required on text-like inputs when field is required", () => {
    render(
      <FormFieldInput
        field={makeFormField({ is_required: true })}
        value=""
        onChange={() => {}}
      />
    )
    expect(screen.getByLabelText(/field label/i)).toBeRequired()
  })

  it("renders help_text and wires it via aria-describedby", () => {
    const { container } = render(
      <FormFieldInput
        field={makeFormField({ help_text: "Texto de ajuda" })}
        value=""
        onChange={() => {}}
      />
    )
    expect(screen.getByText("Texto de ajuda")).toBeInTheDocument()
    const help = container.querySelector("#field_f1-help")
    expect(help).not.toBeNull()
    expect(screen.getByLabelText(/field label/i)).toHaveAttribute("aria-describedby", "field_f1-help")
  })

  it("uses field_<id> as default id and name on text-like inputs", () => {
    render(<FormFieldInput field={makeFormField({ id: "f1" })} value="" onChange={() => {}} />)
    const input = screen.getByLabelText(/field label/i)
    expect(input).toHaveAttribute("id", "field_f1")
    expect(input).toHaveAttribute("name", "field_f1")
  })

  it("uses field_<id> as default name on choice groups", () => {
    render(
      <FormFieldInput
        field={makeFormField({
          id: "f1",
          type: "single_choice",
          options: [{ value: "a", label: "A" }],
        })}
        value={null}
        onChange={() => {}}
      />
    )
    expect(screen.getByRole("radio", { name: "A" })).toHaveAttribute("name", "field_f1")
  })

  describe("input/error wiring", () => {
    it("renders a choice fieldset with id field_<id> so focus-on-error works", () => {
      const field = makeFormField({
        id: "fchoice",
        type: "multi_choice",
        options: [{ value: "a", label: "A" }],
      })
      const { container } = render(<FormFieldInput field={field} value={[]} onChange={() => {}} />)
      const fieldset = container.querySelector("fieldset")
      expect(fieldset).not.toBeNull()
      expect(fieldset?.id).toBe("field_fchoice")
    })

    it("sets aria-invalid and aria-describedby when error is provided", () => {
      render(
        <FormFieldInput field={makeFormField({ id: "f1" })} value="" onChange={() => {}} error="Obrigatório" />
      )
      const input = screen.getByLabelText(/field label/i)
      expect(input).toHaveAttribute("aria-invalid", "true")
      expect(input.getAttribute("aria-describedby")).toContain("field_f1-error")
    })

    it("includes both help and error in aria-describedby when both are present", () => {
      render(
        <FormFieldInput
          field={makeFormField({ id: "f1", help_text: "Ajuda" })}
          value=""
          onChange={() => {}}
          error="Obrigatório"
        />
      )
      const input = screen.getByLabelText(/field label/i)
      const describedBy = input.getAttribute("aria-describedby") ?? ""
      expect(describedBy).toContain("field_f1-help")
      expect(describedBy).toContain("field_f1-error")
    })
  })
})
