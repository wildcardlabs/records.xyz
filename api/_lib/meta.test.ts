import { describe, expect, it } from "vitest"
import { inject, metaFor, shareLink, SITE } from "./meta"

describe("metaFor", () => {
  it("home", () => {
    const m = metaFor("/")
    expect(m.canonical).toBe(`${SITE}/`)
    expect(m.image).toBe("/api/og?page=home")
    expect(m.noindex).toBeUndefined()
  })
  it("a name and its pages", () => {
    expect(metaFor("/Vitalik.eth")).toMatchObject({ title: "vitalik.eth · records.xyz", image: "/api/og?name=vitalik.eth", canonical: `${SITE}/vitalik.eth` })
    expect(metaFor("/vitalik.eth/wallets")).toMatchObject({ title: "vitalik.eth wallets · records.xyz", canonical: `${SITE}/vitalik.eth/wallets` })
    expect(metaFor("/moltclaw.eth/upgrade")).toMatchObject({ title: "Upgrade moltclaw.eth to ENSv2 · records.xyz" })
    expect(metaFor("/vitalik.eth/nope").noindex).toBe(true)
  })
  it("register and extend a name", () => {
    expect(metaFor("/register/alice.eth")).toMatchObject({ title: "Register alice.eth · records.xyz", image: "/api/og?name=alice.eth&kind=register" })
    expect(metaFor("/register/alice")).toMatchObject({ title: "Register alice.eth · records.xyz" })
    expect(metaFor("/renew/alice.eth")).toMatchObject({ title: "Extend alice.eth · records.xyz", image: "/api/og?name=alice.eth&kind=renew" })
  })
  it("fixed pages; wallet pages stay out of search", () => {
    expect(metaFor("/primary")).toMatchObject({ title: "Set your primary name · records.xyz", canonical: `${SITE}/primary`, image: "/api/og?page=primary" })
    expect(metaFor("/account").noindex).toBe(true)
    expect(metaFor("/0x00000000000000000000000000000000000A11cE")).toMatchObject({ noindex: true, title: "0x0000…11cE's names · records.xyz" })
    expect(metaFor("/nothing-here").noindex).toBe(true)
  })
  it("names with emoji and percent-escapes", () => {
    expect(metaFor("/%F0%9F%A6%8A.eth").title).toBe("🦊.eth · records.xyz")
    expect(() => metaFor("/%E0%A4%A.eth")).not.toThrow()
  })
})

describe("share links", () => {
  it("open the name's page with a celebration card", () => {
    const reg = shareLink(SITE, "alice.eth", { registered: true })
    expect(reg).toBe(`${SITE}/alice.eth?share=registered`)
    const u = new URL(reg)
    expect(metaFor(u.pathname, u.search)).toMatchObject({ title: "alice.eth · Just registered · records.xyz", image: "/api/og?name=alice.eth&kind=registered", canonical: `${SITE}/alice.eth` })
    const ext = new URL(shareLink(SITE, "alice.eth", { extended: true, until: 1900000000 }))
    expect(metaFor(ext.pathname, ext.search).image).toBe("/api/og?name=alice.eth&kind=extended&until=1900000000")
    expect(metaFor("/alice.eth", "share=extended&until=<script>").image).toBe("/api/og?name=alice.eth&kind=extended")
    expect(metaFor("/alice.eth/wallets", "share=registered").image).toBe("/api/og?name=alice.eth")
  })
})

describe("inject", () => {
  const html = `<head>\n    <!-- page-meta -->\n    <title>old</title>\n    <!-- /page-meta -->\n</head>`
  it("swaps the marked block and escapes what it puts in", () => {
    const out = inject(html, { title: `a "b" <c>`, description: "d & e", image: "/api/og?name=x.eth&kind=renew" }, "https://p.vercel.app")
    expect(out).not.toContain("<title>old</title>")
    expect(out).toContain("<title>a &quot;b&quot; &lt;c&gt;</title>")
    expect(out).toContain(`content="d &amp; e"`)
    expect(out).toContain(`<meta property="og:image" content="https://p.vercel.app/api/og?name=x.eth&amp;kind=renew" />`)
    expect(out).toContain(`<meta name="twitter:card" content="summary_large_image" />`)
    expect(out).not.toContain("canonical")
  })
  it("leaves a page without markers alone", () => {
    expect(inject("<head></head>", metaFor("/"), SITE)).toBe("<head></head>")
  })
})
