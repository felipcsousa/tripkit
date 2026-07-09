// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import {
  DirectoryTable,
  DirectoryTableHeader,
  DirectoryMobileStack,
  directoryTableRowClassName,
  actionListRowClassName,
} from "../directory-table"

afterEach(cleanup)

describe("DirectoryTable", () => {
  it("renders a role=table with accessible name", () => {
    render(
      <DirectoryTable aria-label="Lista de viagens">
        <DirectoryTableHeader
          gridClassName="grid-cols-2"
          columns={[
            { key: "a", label: "Nome" },
            { key: "b", label: "Valor", align: "right" },
          ]}
        />
      </DirectoryTable>,
    )
    expect(screen.getByRole("table", { name: "Lista de viagens" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Nome" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Valor" })).toHaveClass("text-right")
  })

  it("header uses uppercase tracking-wide (canonical trips chrome)", () => {
    const { container } = render(
      <DirectoryTable aria-label="t">
        <DirectoryTableHeader
          gridClassName="grid-cols-1"
          columns={[{ key: "a", label: "X" }]}
        />
      </DirectoryTable>,
    )
    const row = container.querySelector('[role="row"]')
    expect(row?.className).toMatch(/\buppercase\b/)
    expect(row?.className).toMatch(/\btracking-wide\b/)
    expect(row?.className).toMatch(/\bborder-b\b/)
  })

  it("exports row class without bg-card cardwall", () => {
    expect(directoryTableRowClassName).not.toMatch(/\bbg-card\b/)
    expect(directoryTableRowClassName).toMatch(/\bhover:bg-row-hover\b/)
  })

  it("mobile stack is md:hidden (pairs with desktop table)", () => {
    const { container } = render(
      <DirectoryMobileStack>
        <div>item</div>
      </DirectoryMobileStack>,
    )
    expect(container.firstChild).toHaveClass("md:hidden")
  })

  it("action list row shares hairline + hover family (not card shell)", () => {
    expect(actionListRowClassName).toMatch(/\bborder-b\b/)
    expect(actionListRowClassName).toMatch(/\bhover:bg-row-hover\b/)
    expect(actionListRowClassName).not.toMatch(/\bbg-card\b/)
  })
})
