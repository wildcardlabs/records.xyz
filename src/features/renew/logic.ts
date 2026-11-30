import { type Hex, pad } from "viem"
import { type Pricing, type Solution, type Tier, YEAR, ceilToCent, priceFor, tierFor, tiers } from "@/lib/ens/renew"

export const MAINNET = 1
/** records.xyz is the referrer on every renewal it sends: the address, left-padded to 32 bytes. Never change it. */
export const REFERRER: Hex = pad("0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6", { size: 32 })
/** the quick picks in the duration view */
export const QUICK_YEARS = [1, 2, 3, 6]
/** a label every oracle prices, used to show prices before a name is picked */
export const SAMPLE_LABEL = "alice"

const MONTH_SECONDS = 2_629_800
const DAY = 86_400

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
