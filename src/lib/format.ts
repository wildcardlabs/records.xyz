import type { Address } from "viem"

export const shortAddr = (a: string, n = 4) => `${a.slice(0, 2 + n)}…${a.slice(-n)}`

/** "Jan 15, 2027" (UTC, so everyone sees the same day) */
export function fmtDate(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000)
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—"
}

/** "2027-12-02" (UTC): the only form a date input takes for its value and min */
export function isoDay(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000)
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : ""
}

export function daysUntil(unixSeconds: bigint | number, now = Date.now()): number {
  return Math.ceil((Number(unixSeconds) * 1000 - now) / 86_400_000)
}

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
