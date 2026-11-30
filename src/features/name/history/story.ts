import type { HistoryAction } from "@/lib/ens/actions"
import type { HistoryRow } from "@/lib/ens/history"
import type { Tint } from "@/kit"

/**
 * Turning a name's actions into a storybook: what kind of moment each one is (its picture and
 * colour), friendly dates, and chapters by month. The sentences themselves come from
 * `buildActions` unchanged; only their dates are spelled out and their first letter raised.
 */

export type MomentKind =
  | "registered" | "upgraded" | "reserved" | "extended" | "released" | "wrapped" | "owner" | "resolver"
  | "shared" | "wallet-added" | "wallet-removed" | "wallets" | "primary" | "access" | "picture" | "website"
  | "profile" | "cleared" | "other"

export type Kind = { kind: MomentKind; art: string; tint: Tint; /** a page of its own in the story */ big?: boolean }

/**
 * How each kind of moment looks: its picture and colour. Anything that shows the same events (the
 * renew screen's past extensions) uses this table, so one event has one picture everywhere.
 */
export const MOMENT_LOOK: Record<MomentKind, Omit<Kind, "kind">> = {
  registered: { art: "🎉", tint: "butter", big: true },
  upgraded: { art: "🌟", tint: "lilac", big: true },
  primary: { art: "⭐", tint: "butter", big: true },
  reserved: { art: "🎟️", tint: "ice" },
  extended: { art: "🗓️", tint: "peach" },
  released: { art: "🎈", tint: "sand" },
  wrapped: { art: "📦", tint: "sand" },
  owner: { art: "🎁", tint: "rose" },
  resolver: { art: "⚙️", tint: "sand" },
  shared: { art: "🧩", tint: "aqua" },
  "wallet-added": { art: "🤝", tint: "mint" },
  "wallet-removed": { art: "👋", tint: "rose" },
  wallets: { art: "🤝", tint: "mint" },
  access: { art: "🔑", tint: "ice" },
  picture: { art: "🖼️", tint: "lilac" },
  website: { art: "🌐", tint: "ice" },
  profile: { art: "✏️", tint: "lilac" },
  cleared: { art: "🧽", tint: "sand" },
  other: { art: "📜", tint: "sand" },
}

/** The parts of an action's sentence: "registered until … · updated avatar" → two lines. */
export const pieces = (text: string) => text.split(" · ").filter(Boolean)

/** What each sentence starts with, in the order they are tried. */
const RULES: [(first: string) => boolean, MomentKind][] = [
  [(f) => f.startsWith("upgraded to ENSv2"), "upgraded"],
  [(f) => f.startsWith("reserved on ENSv2"), "reserved"],
  [(f) => f.startsWith("registered"), "registered"],
  [(f) => f.startsWith("extended"), "extended"],
  [(f) => f.startsWith("released"), "released"],
  [(f) => f.startsWith("wrapped"), "wrapped"],
  [(f) => f.includes("primary name"), "primary"],
  [(f) => f.startsWith("owner now"), "owner"],
  [(f) => f.startsWith("resolver set"), "resolver"],
  [(f) => /(started|stopped) using/.test(f), "shared"],
  [(f) => /^added (wallet |\d+ wallets)/.test(f), "wallet-added"],
  [(f) => /^removed (wallet |\d+ wallets)/.test(f), "wallet-removed"],
  [(f) => f.startsWith("updated wallets"), "wallets"],
  [(f) => /^(allowed|revoked|changed what|approved (an )?operator|removed (an )?operator)/.test(f) || f.endsWith("'s access"), "access"],
  [(f) => /^updated .*(avatar|banner|header)/.test(f), "picture"],
  [(f) => f === "updated content hash" || f === "updated website", "website"],
  [(f) => f.startsWith("updated"), "profile"],
  [(f) => f.startsWith("cleared"), "cleared"],
]

/** What kind of moment an action is, read from what its sentence says first. */
export function kindOf(a: Pick<HistoryAction, "text" | "groups">): Kind {
  const first = pieces(a.text)[0] ?? ""
  const k: MomentKind = RULES.find(([test]) => test(first))?.[1] ?? (a.groups.includes("access") ? "access" : a.groups.includes("records") ? "profile" : "other")
  // a primary name cleared is worth a line, not a page of its own
  if (k === "primary" && first.startsWith("cleared")) return { kind: k, ...MOMENT_LOOK[k], big: false }
  return { kind: k, ...MOMENT_LOOK[k] }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/** "2027-01-01" → "Jan 1, 2027" (the dates in the sentences are UTC days, and stay so) */
export const prettyDates = (s: string) => s.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y: string, m: string, d: string) => `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`)

/** The first letter up: sentences start with a capital. */
export const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

const NAMES: Record<string, string> = {
  ethereum: "Ethereum", base: "Base", optimism: "Optimism", arbitrum: "Arbitrum", polygon: "Polygon", linea: "Linea", scroll: "Scroll", celo: "Celo",
  pgp: "PGP", abi: "ABI", x: "X", github: "GitHub", farcaster: "Farcaster", telegram: "Telegram", discord: "Discord", linkedin: "LinkedIn", reddit: "Reddit",
  // what the profile screen calls them
  avatar: "picture", description: "bio",
}

/**
 * The words the rest of the app uses: chain and app names capitalised, "picture" and "bio" as on the
 * profile, "site" for a content hash, plain words for the resolver (never inside a name like base.eth).
 */
const proper = (s: string) =>
  s.replace(/\bcontent hash\b/g, "site").replace(/\bresolver set to\b/g, "records contract set to").replace(/\bwallets on the record\b/g, "the wallet list").replace(/(?<![\w.-])(ethereum|base|optimism|arbitrum|polygon|linea|scroll|celo|pgp|abi|x|github|farcaster|telegram|discord|linkedin|reddit|avatar|description)(?![\w.-])/g, (w) => NAMES[w])

/** One line of the story, ready to read. */
export const line = (s: string) => capital(proper(prettyDates(s)))

const utc = (at: number) => new Date(at * 1000)
/** "Nov 19" */
export const dayLabel = (at: number) => `${MONTHS[utc(at).getUTCMonth()]} ${utc(at).getUTCDate()}`
/** "Nov 19, 2026" */
export const fullDay = (at: number) => `${MONTHS[utc(at).getUTCMonth()]} ${utc(at).getUTCDate()}, ${utc(at).getUTCFullYear()}`
/** "Nov 2021" */
export const monthYear = (at: number) => `${MONTHS[utc(at).getUTCMonth()]} ${utc(at).getUTCFullYear()}`
/** "Nov 19, 2026 · 14:05 UTC" */
export const whenFull = (at: number) => {
  const d = utc(at)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`
}

export type Chapter = { key: string; year: number; month: string; /** the first chapter of its year in this list */ newYear: boolean; actions: HistoryAction[] }

/** Actions (newest first) in chapters of one month each, newest first. */
export function chapters(actions: HistoryAction[]): Chapter[] {
  const out: Chapter[] = []
  for (const a of actions) {
    const d = utc(a.at)
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`
    let c = out[out.length - 1]
    if (!c || c.key !== key) {
      c = { key, year: d.getUTCFullYear(), month: MONTHS_LONG[d.getUTCMonth()], newYear: !out.length || out[out.length - 1].year !== d.getUTCFullYear(), actions: [] }
      out.push(c)
    }
    c.actions.push(a)
  }
  return out
}

export type Tab = HistoryRow["group"] | "all"

/** The filters, as the old history figure had them. */
export const TABS: { value: Tab; label: string; art: string; none: string }[] = [
  { value: "all", label: "Everything", art: "📖", none: "Nothing has happened yet" },
  { value: "records", label: "Profile", art: "✏️", none: "No profile changes yet" },
  { value: "accounts", label: "Proven Wallets", art: "🤝", none: "No proven wallet changes yet" },
  { value: "links", label: "Shared Profile", art: "🧩", none: "No shared profile changes yet" },
  { value: "access", label: "Who Can Edit", art: "🔑", none: "No changes to who can edit yet" },
  { value: "name", label: "Ownership", art: "🏠", none: "No ownership changes yet" },
]

/** "[9fd4…].addr.reverse" is the wallet's own reverse node when its label is the hash of the wallet address. */
export function reverseLabel(n: string, own: { hash: string; label: string } | null): string {
  const m = n.match(/^\[([0-9a-f]{64})\]\.addr\.reverse$/)
  if (m && own && `0x${m[1]}` === own.hash) return own.label
  return "another wallet"
}
