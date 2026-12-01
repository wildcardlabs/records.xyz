import { describe, expect, it } from "vitest"
import { cn } from "cn"

describe("cn knows the theme", () => {
  it("keeps a type-scale size next to a colour", () => {
    expect(cn("text-caption", "text-soft")).toBe("text-caption text-soft")
    expect(cn("text-body font-semibold", "text-ink")).toBe("text-body font-semibold text-ink")
  })
  it("lets a later size win, as with any size", () => {
    expect(cn("text-footnote", "text-title3")).toBe("text-title3")
  })
  it("treats the corner sizes as corners", () => {
    expect(cn("rounded-box", "rounded-inner")).toBe("rounded-inner")
    expect(cn("rounded-card bg-white")).toBe("rounded-card bg-white")
  })
})
