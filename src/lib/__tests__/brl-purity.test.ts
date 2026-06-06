// @vitest-environment node
//
// This test guards against re-introducing test-runner imports into the
// production BRL helper. It scans the source of `brl.ts` and asserts that
// no vitest/jest imports or `@vitest-environment` pragmas are present.
// (Codex PR review flagged this as a P1 — a vitest import in a client-
// imported helper would bloat/fail production builds.)

import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const BRL_PATH = resolve(__dirname, "../brl.ts")

describe("BRL helper purity (regression: no test-runner imports in production code)", () => {
  it("does not import from vitest or jest", () => {
    const source = readFileSync(BRL_PATH, "utf-8")
    expect(source).not.toMatch(/from\s+["']vitest["']/)
    expect(source).not.toMatch(/from\s+["']jest["']/)
    expect(source).not.toMatch(/from\s+["']@jest\/globals["']/)
  })

  it("does not contain a @vitest-environment pragma", () => {
    const source = readFileSync(BRL_PATH, "utf-8")
    expect(source).not.toMatch(/@vitest-environment/)
    expect(source).not.toMatch(/@jest-environment/)
  })

  it("does not call vitest/jest globals (describe/it/expect/etc.)", () => {
    const source = readFileSync(BRL_PATH, "utf-8")
    // Allow these as substrings of other identifiers, but block standalone calls
    expect(source).not.toMatch(/\bdescribe\s*\(/)
    expect(source).not.toMatch(/\btest\s*\(/)
    expect(source).not.toMatch(/\bexpect\s*\(/)
  })
})
