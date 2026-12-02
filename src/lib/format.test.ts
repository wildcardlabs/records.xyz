import { describe, expect, it } from "vitest"
import { shortName } from "./format"

describe("shortName", () => {
  it("leaves short names alone", () => {
    expect(shortName("alice.eth")).toBe("alice.eth")
  })
  it("cuts the middle of a long label and keeps the parent name", () => {
    const s = shortName("averyveryverylongensnamethatkeepsgoing.eth", 22)
    expect([...s].length).toBe(22)
    expect(s.startsWith("averyvery")).toBe(true)
    expect(s.endsWith(".eth")).toBe(true)
    expect(s).toContain("…")
  })
  it("handles a long parent", () => {
    const s = shortName("a.averyveryverylongparentnamewithnoend.eth", 20)
    expect([...s].length).toBe(20)
    expect(s).toContain("…")
  })
})
