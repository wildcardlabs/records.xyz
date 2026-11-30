import { type Hex, pad } from "viem"
import { type Pricing, type Solution, type Tier, YEAR, ceilToCent, priceFor, solveBudget, tierFor, tiers } from "@/lib/ens/renew"

export const MAINNET = 1
/** records.xyz is the referrer on every renewal it sends: the address, left-padded to 32 bytes. Never change it. */
export const REFERRER: Hex = pad("0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6", { size: 32 })
/** the quick picks in the duration view */
export const QUICK_YEARS = [1, 2, 3, 6]
/** a label every oracle prices, used to show prices before a name is picked */
export const SAMPLE_LABEL = "alice"

const MONTH_SECONDS = 2_629_800
const DAY = 86_400
const DAY_SECONDS = 86_400n

/** "13 more months", or days when it is under a month */
export function fmtGain(seconds: bigint): string {
  const months = Math.round(Number(seconds) / MONTH_SECONDS)
  if (months >= 1) return `${months} more ${months === 1 ? "month" : "months"}`
  const days = Math.max(1, Math.round(Number(seconds) / DAY))
  return `${days} more ${days === 1 ? "day" : "days"}`
}

/** "Dec 4, 2032": a date a child can read (UTC, like the contracts) */
export function niceDate(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000)
  if (!Number.isFinite(d.getTime())) return "—"
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
}

/** seconds as (fractional) years */
export const yearsOf = (seconds: bigint) => Number(seconds) / Number(YEAR)

/** "6", "2.5", "1.08" years, for big numbers */
export function yearsText(seconds: bigint): string {
  const y = yearsOf(seconds)
  if (y <= 0) return "0"
  return String(Math.round(y * 100) / 100)
}

/** the discount tiers, shortest first, without the undiscounted base */
export function discountTiers(p: Pricing): Tier[] {
  return tiers(p)
    .filter((t) => t.start > 0n)
    .sort((a, b) => (a.start < b.start ? -1 : 1))
}

/** what each discount tier's entry costs for this label, rounded up to the cent */
export function tierCosts(p: Pricing, label: string, decimals: number): bigint[] {
  return discountTiers(p).map((t) => ceilToCent(priceFor(p, label, t.start), decimals))
}

/** the budget slider runs to 1.6× the best tier's entry price, so the sweet spot sits at the top of the comfortable range */
export const sliderMax = (costs: bigint[]) => (costs.length ? (costs[costs.length - 1] * 8n) / 5n : 0n)

export type Offer = { years: number; off: number; cost: bigint; extraAmount: bigint; extraDuration: bigint }

/** the next tier up, when it is within reach of the budget (at most 35% more) */
export function nextOffer(solution: Solution | null, budget: bigint | null, p: Pricing | undefined, decimals: number): Offer | null {
  const n = solution?.nextTier
  if (!n || budget === null || budget <= 0n) return null
  if (Number(n.extraAmount) > Number(budget) * 0.35) return null
  const t = p ? tierFor(p, n.duration) : null
  return { years: t?.years ?? 0, off: n.discountBps / 100, cost: ceilToCent(n.amount, decimals), extraAmount: n.extraAmount, extraDuration: n.extraDuration }
}

/** the picture for a discount tier: a star, a shining star, then the diamond (the Six-Year Club) */
export const tierArt = (years: number) => (years >= 6 ? "💎" : years >= 3 ? "🌟" : years >= 2 ? "⭐" : "🗓️")

/** what to tell someone who picked a term (by years or by date) */
export type DurationTip =
  /** a slightly longer term costs less than the one picked: the next discount starts just past it */
  | { kind: "longer-cheaper"; years: number; off: number; price: bigint; tierPrice: bigint }
  /** a little more money reaches the next discount */
  | { kind: "nudge"; offer: Offer }

/**
 * Asks ens-budget's solver what the picked term's price would buy. If that money buys more time
 * than was picked, a discount starts just past the pick and the longer term is cheaper; otherwise its
 * next-tier answer becomes the same "add $X" nudge the budget mode shows.
 */
export function durationTip(p: Pricing | undefined, label: string | undefined, seconds: bigint, decimals: number): DurationTip | null {
  if (!p || !label || seconds <= 0n) return null
  const price = priceFor(p, label, seconds)
  if (price <= 0n) return null
  const sol = solveBudget(p, label, price)
  if (!sol) return null
  if (sol.duration > seconds + DAY_SECONDS) {
    const t = tierFor(p, sol.duration)
    if (t.start > seconds) return { kind: "longer-cheaper", years: t.years, off: t.off, price, tierPrice: ceilToCent(priceFor(p, label, t.start), decimals) }
  }
  const offer = nextOffer(sol, price, p, decimals)
  return offer ? { kind: "nudge", offer } : null
}
