import { describe, expect, it } from "vitest"
import { REDIRECT_CONTENTHASH, cleanDestination, isRedirect } from "./redirect"

describe("redirects", () => {
  it("recognises namepoint's redirect page", () => {
    expect(isRedirect(REDIRECT_CONTENTHASH)).toBe(true)
    expect(isRedirect(REDIRECT_CONTENTHASH.toUpperCase().replace("0X", "0x"))).toBe(true)
    expect(isRedirect("0xe301017012201111")).toBe(false)
    expect(isRedirect(null)).toBe(false)
  })
  it("only takes http and https destinations", () => {
    expect(cleanDestination("jesse.xyz")).toBe("https://jesse.xyz")
    expect(cleanDestination("https://example.com/a?b=1")).toBe("https://example.com/a?b=1")
    expect(cleanDestination("http://example.com")).toBe("http://example.com")
    expect(cleanDestination("javascript:alert(1)")).toBeNull()
    expect(cleanDestination("ipfs://bafy")).toBeNull()
    expect(cleanDestination("localhost")).toBeNull()
    expect(cleanDestination("  ")).toBeNull()
  })
})
