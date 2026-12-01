import { describe, expect, it } from "vitest"
import { createPublicClient, custom, encodeAbiParameters, maxUint256 } from "viem"
import { mainnet } from "viem/chains"
import { type Pricing, PAY_TOKENS, RENEW, YEAR, fmtToken, parseDollars, renewCalls, solveBudget, spendable, tierFor } from "@/lib/ens/renew"
import { REFERRER, durationTip, fmtGain, nextOffer, niceDate, sliderMax, tierCosts, yearsText } from "./logic"

// the mainnet oracle as read on 2026-10-28, priced in USDC (6 decimals)
const p: Pricing = {
  oracle: "0x76f29609a363a8a1a2a6abe2e859c0f8916af469",
  token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  baseRates: [0n, 0n, 20_294_267n, 5_073_567n, 253_679n],
  discountPoints: [
    { duration: 2n * YEAR, numer: 87_500_000_000_000_000_000_000_000_000_000_000_000n },
    { duration: 3n * YEAR, numer: 68_750_000_000_000_000_000_000_000_000_000_000_000n },
    { duration: 6n * YEAR, numer: 56_250_000_000_000_000_000_000_000_000_000_000_000n },
  ],
  discountDenominator: 100_000_000_000_000_000_000_000_000_000_000_000_000n,
  tokenRatio: { numer: 1n, denom: 1_000_000n },
}
const usd = (s: string) => parseDollars(s, 6)!

describe("extend a name", () => {
  it("always refers renewals to records.xyz", () => {
    expect(REFERRER.toLowerCase()).toBe("0x000000000000000000000000bc9c9a6fd4db085a653a6bb72c5c4088621c5308")
  })

  it("puts the referrer in the renew call, after an exact approval when needed", async () => {
    const quote = { label: "alice", renewer: RENEW.registrar, token: PAY_TOKENS[0].address, oracle: p.oracle, budget: usd("8"), duration: YEAR, amount: usd("8"), tier: null, nextTier: null }
    const client = (allowance: bigint) => createPublicClient({ chain: mainnet, transport: custom({ request: async ({ method }) => (method === "eth_call" ? encodeAbiParameters([{ type: "uint256" }], [allowance]) : method === "eth_chainId" ? "0x1" : null) }) })
    const account = "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6"
    const ref = REFERRER.slice(2).toLowerCase()

    const two = await renewCalls(client(0n), quote, account, REFERRER)
    expect(two).toHaveLength(2)
    expect(two[0].to).toBe(PAY_TOKENS[0].address)
    expect(two[0].data.endsWith(usd("8").toString(16).padStart(64, "0"))).toBe(true)
    expect(two[1].to).toBe(RENEW.registrar)
    expect(two[1].data.toLowerCase()).toContain(ref)

    const one = await renewCalls(client(maxUint256), quote, account, REFERRER)
    expect(one).toHaveLength(1)
    expect(one[0].data.toLowerCase()).toContain(ref)
  })

  it("prices the treasures and the slider", () => {
    // exact: a few millionths over the round price, shown to the nearest cent
    expect(tierCosts(p, "alice", 6).map((c) => fmtToken(c, 6))).toEqual(["14.00", "16.50", "27.00"])
    expect(tierCosts(p, "alice", 6).every((c, i) => c > [usd("14"), usd("16.5"), usd("27")][i])).toBe(true)
    expect(fmtToken(sliderMax(tierCosts(p, "alice", 6)), 6)).toBe("43.20")
  })

  it("nudges toward the next tier only when it is close", () => {
    const near = nextOffer(solveBudget(p, "alice", usd("27.00")), usd("27.00"), p, 6)!
    expect(near.years).toBe(6)
    expect(near.off).toBe(43.75)
    expect(fmtToken(near.cost, 6)).toBe("27.00")
    expect(nextOffer(solveBudget(p, "alice", usd("8.01")), usd("8.01"), p, 6)).toBeNull()
  })

  it("lets a budget buy what shows as at most it", () => {
    // $14.00 buys two years at 14.000037 USDC, $27.00 six years at 27.000071
    for (const [budget, years] of [["14.00", 2], ["16.50", 3], ["27.00", 6], ["8.00", 1]] as const) {
      const sol = solveBudget(p, "alice", spendable(usd(budget), 6))!
      expect(tierFor(p, sol.duration).years >= years || sol.duration >= BigInt(years) * YEAR).toBe(true)
      expect(fmtToken(sol.amount, 6)).toBe(budget)
    }
  })

  it("speaks plainly", () => {
    expect(fmtGain(13n * 2_629_800n)).toBe("13 more months")
    expect(fmtGain(86_400n)).toBe("1 more day")
    expect(niceDate(1_798_761_600)).toBe("Jan 1, 2027")
    expect(yearsText(6n * YEAR)).toBe("6")
    expect(yearsText(YEAR / 2n)).toBe("0.5")
  })
})

describe("durationTip: a longer term or a small top-up", () => {
  // the same mainnet prices as above: alice is a 5+ letter name, $8 a year
  const yrs = (y: number) => BigInt(Math.round(y * Number(YEAR)))

  it("says 2 years costs less than a date just short of it", () => {
    const t = durationTip(p, "alice", yrs(1.95), 6)
    expect(t?.kind).toBe("longer-cheaper")
    if (t?.kind === "longer-cheaper") {
      expect(t.years).toBe(2)
      expect(t.tierPrice < t.price).toBe(true)
    }
  })

  it("says 6 years costs less than 5.5", () => {
    const t = durationTip(p, "alice", yrs(5.5), 6)
    expect(t?.kind === "longer-cheaper" && t.years).toBe(6)
  })

  it("nudges from 4 years to the 6-year rate when the top-up is small", () => {
    const t = durationTip(p, "alice", yrs(4), 6)
    expect(t?.kind).toBe("nudge")
    if (t?.kind === "nudge") expect(t.offer.years).toBe(6)
  })

  it("stays quiet when the next discount is far away", () => {
    expect(durationTip(p, "alice", yrs(1), 6)).toBeNull()
    expect(durationTip(p, "alice", yrs(3), 6)).toBeNull()
    expect(durationTip(p, "alice", yrs(6), 6)).toBeNull()
  })
})
