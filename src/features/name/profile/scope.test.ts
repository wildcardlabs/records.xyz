import { describe, expect, it } from "vitest"
import { scopeLine } from "./DressUp"

const line = (whole: ("text" | "address" | "contenthash" | "abi" | "interface")[], textKeys: string[] = [], coins: number[] = []) => scopeLine({ whole, textKeys, coins }, 1)

describe("what a key holder's card says", () => {
  it("names up to three single records", () => {
    expect(line([], ["name"], [60])).toBe("Your keys open: Display name, Ethereum address")
    expect(line([], ["name", "description", "avatar"])).toBe("Your keys open: Display name, Description, Avatar")
  })
  it("counts more than three", () => {
    expect(line([], ["name", "description", "avatar", "url"], [60, 0])).toBe("Your keys open 6 records")
  })
  it("names whole kinds", () => {
    expect(line(["text"])).toBe("Your keys open: all text records")
    expect(line(["text", "address"])).toBe("Your keys open: all text records, all payment addresses")
    expect(line(["contenthash"])).toBe("Your keys open: the website")
  })
  it("adds single records on top of whole kinds as a count", () => {
    expect(line(["text"], [], [60])).toBe("Your keys open: all text records, and 1 more record")
    expect(line(["address"], ["name", "avatar"])).toBe("Your keys open: all payment addresses, and 2 more records")
  })
})
