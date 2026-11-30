import { describe, expect, it } from "vitest"
import { COIN_TYPE_DEFAULT, COIN_TYPE_ETH, coinTypeForChain } from "@/lib/records"
import { PLANETS, TARGETS } from "./sky"
import { planPointBack } from "./pointBack"

const me = "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6" as const
const them = "0x2208a26faa0f4ac65b42098419eb4daa5e583a9d" as const
const dflt = TARGETS.find((t) => t.kind === "default")!
const home = TARGETS.find((t) => t.kind === "home")!
const [base, op] = [PLANETS.find((t) => t.chain.id === 8453)!, PLANETS.find((t) => t.chain.id === 10)!]

describe("planPointBack", () => {
  it("one default record covers the sun and every L2 without its own address", () => {
    const fixes = planPointBack({ eth: me, dflt: null, l2: { 8453: null, 10: null } }, me, [dflt, base, op])
    expect(fixes).toEqual([{ coinType: COIN_TYPE_DEFAULT, where: "Any EVM chain", covers: ["Base", "Optimism", "other chains"], replaces: null }])
  })
  it("an L2 holding someone else's address gets its own record, flagged as replacing it", () => {
    const fixes = planPointBack({ eth: me, dflt: null, l2: { 8453: them } }, me, [base])
    expect(fixes).toEqual([{ coinType: coinTypeForChain(8453), where: "Base", covers: ["Base"], replaces: them }])
  })
  it("Ethereum needs the ETH address; replacing another wallet is flagged", () => {
    expect(planPointBack({ eth: them, dflt: null, l2: {} }, me, [home])).toEqual([{ coinType: COIN_TYPE_ETH, where: "Ethereum", covers: ["Ethereum"], replaces: them }])
  })
  it("flags a default that holds someone else's address", () => {
    expect(planPointBack({ eth: me, dflt: them, l2: {} }, me, [dflt])[0].replaces).toBe(them)
  })
})
