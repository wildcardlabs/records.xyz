import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ReactElement } from "react"
import { ImageResponse } from "@vercel/og"
import { markSvg, INK, PURPLE } from "./_lib/brand.js"
import { TAGLINE } from "./_lib/meta.js"

/**
 * The picture a link shows when it's shared (X, iMessage, Slack, Discord, Telegram…), 1200 × 630.
 *   /api/og?name=alice.eth              the name: its picture, name and bio
 *   /api/og?name=alice.eth&kind=register  …with "Register" over it (or kind=renew: "Extend")
 *   /api/og?page=home                    a fixed page: its title, what it does, and the mascot
 *   /api/og?name=alice.eth&kind=registered          shared after registering: "Just registered"
 *   /api/og?name=alice.eth&kind=extended&until=…    shared after extending: "Extended", good until (unix seconds)
 *
 * What a celebration card claims is checked against the name's record first; a claim the record
 * doesn't back (yet: the indexer can lag the transaction by a minute) is left off, and that image
 * is cached for a minute only, so the next look shows it once the record catches up.
 */

const W = 1200
const H = 630
const C = { paper: "#fff6e8", ink: INK, soft: "#666283", primary: PURPLE, ok: "#267a37", lilac: "#dcd9ff", butter: "#ffe3a6", mint: "#cdf3d3", rose: "#ffd3e2" }

const PAGES: Record<string, { title: string; text: string; mascot?: "wave" | "happy" }> = {
  home: { title: TAGLINE, text: "Edit, register and extend names." },
  register: { title: "Register a name", text: "Search for an available name.", mascot: "happy" },
  renew: { title: "Extend your names", text: "Extend one name or many." },
  primary: { title: "Set your primary name", text: "Choose the name apps show." },
  "contract-names": { title: "Name your contracts", text: "Give your smart contracts names." },
  stickers: { title: "Sticker book", text: "Earn stickers as you use the app.", mascot: "happy" },
  account: { title: "Your names", text: "The names your wallet holds." },
  names: { title: "Your names", text: "The names your wallet holds." },
}

type Node = { type: string; props: Record<string, unknown> }
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string | null | false)[]): Node => ({
  type,
  props: { style, children: kids(children) },
})
const kids = (list: (Node | string | null | false)[]) => {
  const out = list.filter((c) => c !== null && c !== false)
  return out.length === 1 ? out[0] : out
}
const img = (src: string, style: Record<string, unknown>): Node => ({ type: "img", props: { src, style, width: style.width, height: style.height } })

const MARK = `data:image/svg+xml;base64,${Buffer.from(markSvg()).toString("base64")}`

const files: Record<string, Promise<Buffer>> = {}
const asset = (file: string) => (files[file] ??= readFile(join(process.cwd(), "api", "_assets", file)))
const dataUri = (buf: ArrayBuffer | Buffer, type: string) => `data:${type};base64,${Buffer.from(buf as ArrayBuffer).toString("base64")}`

async function timed(url: string, ms: number): Promise<Response | undefined> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: "image/png,image/jpeg,application/json;q=0.9,*/*;q=0.5" } })
    return res.ok ? res : undefined
  } catch {
    return undefined
  }
}

/** the name's picture as PNG or JPEG (the only kinds the renderer reads), else its generated one */
async function avatar(name: string): Promise<string> {
  const res = await timed(`https://metadata.ens.domains/mainnet/avatar/${encodeURIComponent(name)}`, 3000)
  const type = res?.headers.get("content-type")?.split(";")[0] ?? ""
  if (res && (type === "image/png" || type === "image/jpeg")) {
    const buf = await res.arrayBuffer().catch(() => undefined)
    if (buf && buf.byteLength < 4_000_000) return dataUri(buf, type)
  }
  const dice = await timed(`https://api.dicebear.com/11.x/waves/png?size=512&seed=${encodeURIComponent(name)}`, 3000)
  const buf = await dice?.arrayBuffer().catch(() => undefined)
  if (buf) return dataUri(buf, "image/png")
  return dataUri(await asset("mascot-wave.png"), "image/png")
}

type Record_ = { found: boolean; bio?: string; registeredAt?: number; expiresAt?: number }

/** the name's bio, when it was registered, and when it expires (the later of its v1 and v2 dates) */
async function lookup(name: string): Promise<Record_> {
  const res = await timed(`https://api.bigname.sh/v1/names/${encodeURIComponent(name)}`, 2500)
  type Data = { registered_at?: string; expires_at?: string; ens_v1?: { expires_at?: string }; records?: { texts?: Record<string, string> } }
  const data = ((await res?.json().catch(() => undefined)) as { data?: Data } | undefined)?.data
  if (!data) return { found: false }
  const text = data.records?.texts?.description?.trim()
  const num = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : undefined)
  const expiries = [num(data.expires_at), num(data.ens_v1?.expires_at)].filter((n): n is number => n !== undefined)
  return {
    found: true,
    bio: text ? text.replace(/\s+/g, " ").slice(0, 160) : undefined,
    registeredAt: num(data.registered_at),
    expiresAt: expiries.length ? Math.max(...expiries) : undefined,
  }
}

const DAY = 86_400
const longDate = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })

/** a few bits of confetti around the edges, for the celebration cards */
function confetti(): Node[] {
  // along the top and down the right edge, clear of the name, its line and the footer
  const bits: [number, number, number, string][] = [
    [300, 28, 20, "#ff7eb6"], [470, 44, -30, "#ffd23f"], [640, 24, 15, "#2ed3c6"], [810, 40, -20, "#ff9f43"],
    [980, 26, 40, "#62cf5c"], [1146, 130, 30, "#4dabff"], [1150, 300, -35, "#ff6b6b"], [1140, 470, 25, "#ffd23f"],
  ]
  return bits.map(([left, top, deg, color]) =>
    h("div", { position: "absolute", left, top, width: 30, height: 14, borderRadius: 7, background: color, transform: `rotate(${deg}deg)`, display: "flex" })
  )
}

function blobs(): Node[] {
  const dot = (left: number, top: number, size: number, color: string) =>
    h("div", { position: "absolute", left, top, width: size, height: size, borderRadius: size, background: color, display: "flex" })
  return [dot(-170, -190, 480, C.butter), dot(930, 40, 360, C.lilac), dot(-140, 430, 400, C.mint), dot(1010, 470, 260, C.rose)]
}

function footer(tagline = true): Node {
  return h(
    "div",
    { position: "absolute", left: 80, bottom: 46, display: "flex", alignItems: "center", gap: 10, fontSize: 36, fontWeight: 600 },
    img(MARK, { width: 41, height: 41 }),
    h("div", { display: "flex", color: C.ink, letterSpacing: -0.4 }, "records", h("span", { color: C.primary }, ".xyz")),
    tagline ? h("div", { color: C.soft, fontWeight: 500, display: "flex", fontSize: 32, marginLeft: 14 }, TAGLINE) : null
  )
}

/** as big as fits on one line (Fredoka's letters average about 0.56 em), between 40 and 100 px; longer names wrap */
const nameSize = (n: string) => Math.round(Math.max(40, Math.min(100, (W - 160 - 312 - 64) / ([...n].length * 0.56))))

async function nameCard(name: string, kind: string | null, claimedUntil: number | null): Promise<{ tree: Node; settled: boolean }> {
  const [pic, rec] = await Promise.all([avatar(name), lookup(name)])
  const now = Date.now() / 1000
  let label: string | null = kind === "register" ? "Register" : kind === "renew" ? "Extend" : null
  let tone = C.primary
  let text = rec.bio ?? null
  let settled = true
  let party = false
  if (kind === "registered") {
    // registered in the last month, or too new for the record yet
    const recent = rec.registeredAt !== undefined && now - rec.registeredAt < 30 * DAY
    if (recent || !rec.found) {
      label = "Just registered"
      tone = C.ok
      party = true
      settled = rec.found
    }
  } else if (kind === "extended") {
    label = "Extended"
    tone = C.ok
    party = true
    // the date shows once the record reaches it (within a day, for the v1 and v2 dates' rounding)
    if (claimedUntil && rec.expiresAt !== undefined && rec.expiresAt >= claimedUntil - DAY) text = `Good until ${longDate(claimedUntil)}`
    else if (claimedUntil) settled = false
  }
  const tree = h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", background: C.paper, color: C.ink, fontFamily: "Fredoka" },
    ...blobs(),
    ...(party ? confetti() : []),
    h(
      "div",
      { position: "absolute", left: 80, top: 0, width: W - 160, height: H - 90, display: "flex", alignItems: "center", gap: 64 },
      h(
        "div",
        { width: 312, height: 312, borderRadius: 312, background: "#fff", padding: 12, display: "flex", flexShrink: 0, boxShadow: "0 10px 40px rgba(42,37,80,0.14)" },
        img(pic, { width: 288, height: 288, borderRadius: 288, objectFit: "cover" })
      ),
      h(
        "div",
        { display: "flex", flexDirection: "column", width: W - 160 - 312 - 64, gap: 14 },
        label
          ? h("div", { display: "flex" }, h("div", { display: "flex", alignItems: "center", gap: 10, background: tone, color: "#fff", fontSize: 34, fontWeight: 600, padding: "6px 26px", borderRadius: 40 }, label))
          : null,
        h("div", { display: "flex", fontSize: nameSize(name), fontWeight: 600, lineHeight: 1.05, wordBreak: "break-all" }, name),
        text ? h("div", { display: "block", fontSize: 36, fontWeight: 500, color: C.soft, lineHeight: 1.3, lineClamp: 2 }, text) : null
      )
    ),
    footer()
  )
  return { tree, settled }
}

async function pageCard(key: string): Promise<Node> {
  const page = PAGES[key] ?? PAGES.home
  const mascot = dataUri(await asset(`mascot-${page.mascot ?? "wave"}.png`), "image/png")
  return h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", background: C.paper, color: C.ink, fontFamily: "Fredoka" },
    ...blobs(),
    h(
      "div",
      { position: "absolute", left: 80, top: 0, width: 640, height: H - 90, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 },
      h("div", { display: "flex", fontSize: 78, fontWeight: 600, lineHeight: 1.05 }, page.title),
      h("div", { display: "block", fontSize: 36, fontWeight: 500, color: C.soft, lineHeight: 1.3, lineClamp: 3 }, page.text)
    ),
    img(mascot, { position: "absolute", right: 70, top: 70, width: 400, height: 440 }),
    footer(key !== "home" && key in PAGES)
  )
}

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams
  const raw = q.get("name")?.trim().toLowerCase()
  const name = raw && raw.length <= 255 && !/[\s/?#]/.test(raw) ? raw : undefined
  const until = Number(q.get("until"))
  const { tree, settled } = name
    ? await nameCard(name, q.get("kind"), Number.isSafeInteger(until) && until > 0 ? until : null)
    : { tree: await pageCard(q.get("page") ?? "home"), settled: true }
  const [medium, bold] = await Promise.all([asset("fredoka-500.ttf"), asset("fredoka-600.ttf")])
  // the renderer takes plain element objects as well as React ones
  return new ImageResponse(tree as unknown as ReactElement, {
    width: W,
    height: H,
    emoji: "fluent",
    fonts: [
      { name: "Fredoka", data: medium, weight: 500, style: "normal" },
      { name: "Fredoka", data: bold, weight: 600, style: "normal" },
    ],
    // a name's picture and bio change rarely: keep the image a day, serve the old one while refreshing.
    // A card waiting on the record to catch up is kept a minute only.
    headers: settled
      ? { "cache-control": "public, max-age=3600", "cdn-cache-control": "public, s-maxage=86400, stale-while-revalidate=604800" }
      : { "cache-control": "public, max-age=60", "cdn-cache-control": "public, s-maxage=60" },
  })
}

/** link checkers and some crawlers ask with HEAD first: the same answer, without the body */
export async function HEAD(request: Request): Promise<Response> {
  const res = await GET(request)
  return new Response(null, { status: res.status, headers: res.headers })
}
