import { describe, expect, it } from "vitest"
import { contenthashDef, decodeValue } from "@/lib/records"
import { REDIRECT_CONTENTHASH, REDIRECT_SITE, cleanDestination, isRedirect, isRedirectSite } from "./redirect"

describe("redirects", () => {
  it("recognises namepoint's redirect page", () => {
    expect(isRedirect(REDIRECT_CONTENTHASH)).toBe(true)
    expect(isRedirect(REDIRECT_CONTENTHASH.toUpperCase().replace("0X", "0x"))).toBe(true)
    expect(isRedirect("0xe301017012201111")).toBe(false)
    expect(isRedirect(null)).toBe(false)
  })
  it("knows the redirect page as typed", () => {
    expect(decodeValue(contenthashDef, REDIRECT_CONTENTHASH)).toBe(REDIRECT_SITE)
    expect(isRedirectSite(` ${REDIRECT_SITE} `)).toBe(true)
    expect(isRedirectSite("ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi")).toBe(false)
    expect(isRedirectSite("")).toBe(false)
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
