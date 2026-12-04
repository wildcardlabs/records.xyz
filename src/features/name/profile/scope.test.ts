import { describe, expect, it } from "vitest"
import { scopeLine } from "./DressUp"

const line = (whole: ("text" | "address" | "contenthash" | "abi" | "interface")[], textKeys: string[] = [], coins: number[] = []) => scopeLine({ whole, textKeys, coins }, 1)

describe("what a key holder's card says", () => {
  it("names up to three single records, in a sentence", () => {
    expect(line([], ["name"])).toBe("You can edit its display name")
    expect(line([], ["name"], [60])).toBe("You can edit its display name and Ethereum address")
    expect(line([], ["name", "description", "com.twitter"])).toBe("You can edit its display name, description and X")
  })
  it("counts more than three", () => {
    expect(line([], ["name", "description", "avatar", "url"], [60, 0])).toBe("You can edit 6 of its records")
  })
  it("names whole kinds", () => {
    expect(line(["text"])).toBe("You can edit all of its text records")
    expect(line(["text", "address"])).toBe("You can edit all of its text records and payment addresses")
    expect(line(["contenthash"])).toBe("You can edit its website")
    expect(line(["text", "contenthash"])).toBe("You can edit its website and all of its text records")
  })
  it("adds single records on top of whole kinds as a count", () => {
    expect(line(["text"], [], [60])).toBe("You can edit all of its text records, plus 1 other record")
    expect(line(["address"], ["name", "avatar"])).toBe("You can edit all of its payment addresses, plus 2 other records")
  })
})
