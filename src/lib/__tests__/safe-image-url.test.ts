import { describe, it, expect } from "vitest"
import { isSafeImageUrl } from "../safe-image-url"

describe("isSafeImageUrl", () => {
  it("accepts https URLs", () => {
    expect(isSafeImageUrl("https://cdn.example.com/cover.jpg")).toBe(true)
  })

  it("accepts http URLs", () => {
    expect(isSafeImageUrl("http://legacy.example.com/cover.jpg")).toBe(true)
  })

  it("rejects javascript: URLs", () => {
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false)
  })

  it("rejects data: URLs", () => {
    expect(
      isSafeImageUrl("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==")
    ).toBe(false)
  })

  it("rejects vbscript: URLs", () => {
    expect(isSafeImageUrl("vbscript:msgbox(1)")).toBe(false)
  })

  it("rejects relative paths", () => {
    expect(isSafeImageUrl("/images/cover.jpg")).toBe(false)
    expect(isSafeImageUrl("./cover.jpg")).toBe(false)
    expect(isSafeImageUrl("../cover.jpg")).toBe(false)
  })

  it("rejects invalid URLs", () => {
    expect(isSafeImageUrl("not a url")).toBe(false)
  })

  it("rejects empty strings", () => {
    expect(isSafeImageUrl("")).toBe(false)
  })

  it("rejects file: URLs", () => {
    expect(isSafeImageUrl("file:///etc/passwd")).toBe(false)
  })

  it("rejects ftp: URLs", () => {
    expect(isSafeImageUrl("ftp://example.com/cover.jpg")).toBe(false)
  })
})