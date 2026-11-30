import { describe, expect, it } from "vitest"
import { fetchBasenameTarget, isBasename } from "./basenames"

describe("Basenames: each name's own resolver", () => {
  it("knows a Basename", () => {
    expect(isBasename("jesse.base.eth")).toBe(true)
    expect(isBasename("base.eth")).toBe(false)
    expect(isBasename("seg.eth")).toBe(false)
  })

  // live reads on Base: two names that use different resolvers
  it.skipIf(!process.env.LIVE)("reads each name's resolver and what it can do", async () => {
    const jesse = await fetchBasenameTarget("jesse.base.eth", undefined)
    const steve = await fetchBasenameTarget("stevegachau.base.eth", undefined)
    expect(jesse.resolver?.toLowerCase()).toBe("0xc6d566a56a1aff6508b41f6c90ff131615583bcd")
    expect(steve.resolver?.toLowerCase()).toBe("0x426fa03fb86e510d0dd9f70335cf102a98b10875")
    for (const t of [jesse, steve]) {
      expect(t.writable).toBe(true)
      expect(t.readable).toBe(true)
      expect(t.flavour).toBe("node")
    }
  }, 60000)
})
