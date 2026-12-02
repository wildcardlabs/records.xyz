import { describe, expect, it } from "vitest"
import { fetchBasenameTarget, isBasename } from "./basenames"

describe("Basenames: each name's own resolver", () => {
  it("knows a Basename", () => {
    expect(isBasename("jesse.base.eth")).toBe(true)
    expect(isBasename("base.eth")).toBe(false)
    expect(isBasename("alice.eth")).toBe(false)
  })

  // a live read on Base: the name's own resolver and what it can do
  it.skipIf(!process.env.LIVE)("reads a name's resolver and what it can do", async () => {
    const t = await fetchBasenameTarget("jesse.base.eth", undefined)
    expect(t.resolver?.toLowerCase()).toBe("0xc6d566a56a1aff6508b41f6c90ff131615583bcd")
    expect(t.writable).toBe(true)
    expect(t.readable).toBe(true)
    expect(t.flavour).toBe("node")
  }, 60000)
})
