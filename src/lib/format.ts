import type { Address } from "viem"

export const shortAddr = (a: string, n = 4) => `${a.slice(0, 2 + n)}…${a.slice(-n)}`

/** "Jan 15, 2027" (UTC, so everyone sees the same day) */
export function fmtDate(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000)
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—"
}

export function daysUntil(unixSeconds: bigint | number, now = Date.now()): number {
  return Math.ceil((Number(unixSeconds) * 1000 - now) / 86_400_000)
}

/**
 * An expiry past the year 3000 isn't a real one. On the old (v1) registrar, ENSv2 holds names that
 * aren't registered until the largest date the contract can store, less the grace period
 * (etax.eth: 2^64 seconds less 90 days), so nobody can register them there.
 */
export const NEVER_EXPIRES_AFTER = 32_503_680_000n
export const isForever = (unixSeconds: bigint | number | null | undefined) => unixSeconds !== null && unixSeconds !== undefined && BigInt(unixSeconds) >= NEVER_EXPIRES_AFTER

/** A name expiring within this many days is "soon" everywhere (amber chips, the ! badge). */
export const SOON_DAYS = 30
export const isSoon = (days: number) => days <= SOON_DAYS

export const nowSeconds = () => BigInt(Math.floor(Date.now() / 1000))

export const sameAddr = (a?: Address | null, b?: Address | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/**
 * A long ENS name shortened in the middle so its start and its ending (the parent name) both
 * stay visible: "averyveryverylongname.eth" → "averyvery…name.eth". For tiles, chips and titles;
 * pass the full name as a title/aria-label where it is cut.
 */
export function shortName(name: string, max = 22): string {
  const chars = [...name]
  if (chars.length <= max) return name
  const dot = name.indexOf(".")
  const tail = dot > 0 ? name.slice(dot) : ""
  const label = [...(dot > 0 ? name.slice(0, dot) : name)]
  const room = max - [...tail].length - 1
  if (room < 6) return chars.slice(0, Math.ceil((max - 1) / 2)).join("") + "…" + chars.slice(-Math.floor((max - 1) / 2)).join("")
  const head = Math.ceil(room * 0.6)
  return label.slice(0, head).join("") + "…" + label.slice(label.length - (room - head)).join("") + tail
}
