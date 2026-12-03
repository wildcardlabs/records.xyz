import { describe, expect, it } from "vitest"
import { readTypedName } from "./typedName"

const ok = (typed: string) => {
  const r = readTypedName(typed)
  if (!r?.ok) throw new Error(`expected ${JSON.stringify(typed)} to be valid: ${r && !r.ok ? r.problem : "empty"}`)
  return r
}
const problem = (typed: string) => {
  const r = readTypedName(typed)
  if (!r || r.ok) throw new Error(`expected ${JSON.stringify(typed)} to be invalid`)
  return r.problem
}

describe("readTypedName (ENSIP-15)", () => {
  it("reads a plain name, with or without .eth, ignoring capitals", () => {
    expect(ok("alice")).toMatchObject({ name: "alice.eth", label: "alice", changed: false })
    expect(ok(" Alice.ETH ")).toMatchObject({ name: "alice.eth", changed: false })
    expect(readTypedName("   ")).toBeNull()
  })

  it("maps lookalike forms to the name they stand for, and says it changed", () => {
    expect(ok("\u212Aelvin.eth")).toMatchObject({ name: "kelvin.eth", changed: false }) // Kelvin sign: reads as a capital K
    expect(ok("\uFB00.eth")).toMatchObject({ name: "ff.eth", changed: true }) // ligature
    expect(ok("cafe\u0301.eth")).toMatchObject({ name: "café.eth", changed: true }) // decomposed accent
    expect(ok("①②③.eth")).toMatchObject({ name: "123.eth", changed: true })
    expect(ok("Ⓥⓘⓣⓐⓛⓘⓚ.eth")).toMatchObject({ name: "vitalik.eth", changed: true })
  })

  it("drops characters ENS ignores, so the real name is shown", () => {
    expect(ok("vitalik\u200B.eth")).toMatchObject({ name: "vitalik.eth", changed: true }) // zero-width space
    expect(ok("vitalik\u00AD.eth")).toMatchObject({ name: "vitalik.eth", changed: true }) // soft hyphen
  })

  it("handles emoji: drops FE0F to store, shows it back, and that is no change", () => {
    expect(ok("❤\uFE0F.eth")).toMatchObject({ name: "❤.eth", label: "❤", display: "❤\uFE0F.eth", changed: false })
    const family = "👨\u200D👩\u200D👧\u200D👦"
    expect(ok(`${family}.eth`)).toMatchObject({ name: `${family}.eth`, changed: false }) // ZWJ kept
  })

  it("allows a leading underscore", () => {
    expect(ok("_vitalik.eth").name).toBe("_vitalik.eth")
  })

  it("explains what isn't allowed", () => {
    expect(problem("vit\u0430lik.eth")).toMatch(/mixes alphabets: "\u0430"\u200E? is Cyrillic, the rest is Latin/)
    expect(problem("vit_alik.eth")).toMatch(/underscore can only go at the very start/)
    expect(problem("my--name.eth")).toMatch(/“--”/)
    expect(problem("xn--ls8h.eth")).toMatch(/“--”/) // ENSIP-15 has no punycode exception
    expect(problem("foo..bar.eth")).toMatch(/nothing between two dots/)
    expect(problem("a b.eth")).toMatch(/can't be used in ENS names/)
    expect(problem("alice.com")).toMatch(/names like alice\.eth/)
    expect(problem("sub.alice.eth")).toMatch(/names like alice\.eth/)
  })

  it("gives a plain reason for every ENSIP-15 error", () => {
    expect(problem("a b")).toBe("Spaces can't be used in ENS names.")
    expect(problem("a!b")).toBe('"!" can\'t be used in ENS names.')
    expect(problem("a\u200Db")).toBe("It has an invisible character (U+200D) that can't be used in ENS names.")
    expect(problem("'a")).toBe("A name can't start with an apostrophe.")
    expect(problem("a\u30FB")).toBe("A name can't end with a middle dot.")
    expect(problem("1\u2044\u20442")).toBe("A fraction slash can't sit next to a fraction slash.")
    expect(problem("\u0303a")).toBe("A name can't start with an accent mark.")
    expect(problem("💩\u0303")).toBe("An accent mark can't follow an emoji.")
    expect(problem("a\u03B1")).toBe('It mixes alphabets: "\u03B1" is Greek, the rest is Latin. Lookalike letters from another alphabet aren\'t allowed.')
    expect(problem("\u0430\u0440\u0440\u04CF\u0435")).toBe("Every letter is Cyrillic but looks Latin, so it could pass for a different name.")
    expect(problem("\u0622\u064D\u064D")).toBe("The same accent mark is there twice in a row.")
    expect(problem("\u0625\u0610\u0611\u0612\u0613")).toBe("Too many accent marks in a row.")
  })
})
