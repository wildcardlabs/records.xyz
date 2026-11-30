import { describe, expect, it } from "vitest"
import { COIN_TYPE_DEFAULT, abiDef, addressDef, contenthashDef, textDef } from "@/lib/records"
import { chainTitle, host, imageSrc, isHexColor, recordTitle, shortHash, siteFor, siteKind } from "./site"
import { stepOf } from "./wardrobe"

describe("profile helpers", () => {
  it("opens .eth sites through eth.limo, only for gateway-served schemes", () => {
    expect(siteFor("vitalik.eth", "ipfs://bafy")).toBe("https://vitalik.eth.limo")
    expect(siteFor("a.b.eth", "ar://x")).toBe("https://a.b.eth.limo")
    expect(siteFor("vitalik.eth", "onion3://x")).toBeNull()
    expect(siteFor("example.com", "ipfs://bafy")).toBeNull()
  })

  it("names the kind of site", () => {
    expect(siteKind("ipfs://x")).toBe("IPFS site")
    expect(siteKind("bzz://x")).toBe("Swarm site")
    expect(siteKind("ar://x")).toBe("Arweave site")
    expect(siteKind("weird://x")).toBe("Site")
  })

  it("reads hosts and shortens hashes", () => {
    expect(host("https://www.example.com/a")).toBe("example.com")
    expect(host("ens.domains")).toBe("ens.domains")
    expect(shortHash(`ipfs://${"a".repeat(40)}`)).toContain("…")
  })

  it("turns picture records into urls a browser can show", () => {
    expect(imageSrc("https://x.io/y.png", "a.eth", "avatar", false)).toBe("https://x.io/y.png")
    expect(imageSrc("ipfs://bafy", "a.eth", "avatar", true)).toBe("https://metadata.ens.domains/mainnet/avatar/a.eth")
    expect(imageSrc("ipfs://bafy", "a.eth", "header", false)).toBe("https://ipfs.io/ipfs/bafy")
    expect(imageSrc("eip155:1/erc721:0x0000000000000000000000000000000000000001/1", "a.eth", "avatar", false)).toBeNull()
    expect(imageSrc("", "a.eth", "avatar", true)).toBeNull()
  })

  it("knows a hex colour", () => {
    expect(isHexColor("#5b5bd6")).toBe(true)
    expect(isHexColor("blue")).toBe(false)
  })

  it("labels records for people", () => {
    expect(chainTitle(COIN_TYPE_DEFAULT, 1)).toBe("Any EVM chain")
    expect(chainTitle(60, 1)).toBe("Ethereum")
    expect(chainTitle(0, 1)).toBe("Bitcoin")
    expect(recordTitle(textDef("com.github"), 1)).toBe("GitHub")
    expect(recordTitle(textDef("my.key"), 1)).toBe("my.key")
  })

  it("puts every record in exactly one dress-up step", () => {
    expect(stepOf(textDef("avatar"))).toBe("picture")
    expect(stepOf(textDef("theme"))).toBe("picture")
    expect(stepOf(textDef("description"))).toBe("about")
    expect(stepOf(textDef("com.twitter"))).toBe("links")
    expect(stepOf(addressDef(0))).toBe("pay")
    expect(stepOf(contenthashDef)).toBe("site")
    expect(stepOf(abiDef(1))).toBe("more")
    expect(stepOf(textDef("GitHub"))).toBe("more")
  })
})
