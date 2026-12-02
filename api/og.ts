import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ReactElement } from "react"
import { ImageResponse } from "@vercel/og"
import { markSvg, INK, PURPLE } from "./_lib/brand.js"
import qrcode from "qrcode-generator"
import { SITE, TAGLINE } from "./_lib/meta.js"

/**
 * The picture a link shows when it's shared (X, iMessage, Slack, Discord, Telegram…), 1200 × 630.
 * Each is a pass, after Apple and Google Wallet: the name's own colour, its picture, name and bio as
 * the primary field, a row of small fields, and a QR code to its page.
 *
 *   /api/og?name=alice.eth              the name: its picture, name and bio
 *   /api/og?name=alice.eth&kind=register  …with "Register" over it (or kind=renew: "Extend")
 *   /api/og?page=home                    a fixed page: its title, what it does, and a fan of passes
 *   /api/og?name=alice.eth&kind=registered          shared after registering: "Just registered"
 *   /api/og?name=alice.eth&kind=extended&until=…    shared after extending: "Extended", good until (unix seconds)
 *
 * What a celebration card claims is checked against the name's record first; a claim the record
 * doesn't back (yet: the indexer can lag the transaction by a minute) is left off, and that image
 * is cached for a minute only, so the next look shows it once the record catches up.
 */

const W = 1200
const H = 630
const INK_DARK = "#17152b"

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
const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`

/** the mark for a coloured pass: white pieces, the bowl a softer white */
const markOn = (bowl: string) =>
  svgUri(markSvg().replace(new RegExp(INK, "g"), "#ffffff").replace(new RegExp(PURPLE, "g"), bowl))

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

type Record_ = { found: boolean; bio?: string; registeredAt?: number; expiresAt?: number; v2?: boolean; records?: number }

/** the name's bio, when it was registered, when it expires (the later of its v1 and v2 dates), and how much it holds */
async function lookup(name: string): Promise<Record_> {
  const res = await timed(`https://api.bigname.sh/v1/names/${encodeURIComponent(name)}`, 2500)
  type Data = { registered_at?: string; expires_at?: string; authority?: string; ens_v1?: { expires_at?: string }; records?: { texts?: Record<string, string>; addresses?: Record<string, string> } }
  const data = ((await res?.json().catch(() => undefined)) as { data?: Data } | undefined)?.data
  if (!data) return { found: false }
  const text = data.records?.texts?.description?.trim()
  const num = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : undefined)
  const expiries = [num(data.expires_at), num(data.ens_v1?.expires_at)].filter((n): n is number => n !== undefined)
  const filled = (o?: Record<string, string>) => Object.values(o ?? {}).filter((v) => v && !/^0x0*$/.test(v)).length
  return {
    found: true,
    bio: text ? text.replace(/\s+/g, " ").slice(0, 160) : undefined,
    registeredAt: num(data.registered_at),
    expiresAt: expiries.length ? Math.max(...expiries) : undefined,
    v2: data.authority === "ens_v2",
    records: filled(data.records?.texts) + filled(data.records?.addresses),
  }
}

const DAY = 86_400
const longDate = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
const monthYear = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
const year = (unix: number) => String(new Date(unix * 1000).getUTCFullYear())

// ------------------------------------------------------------------------------------- the pass

/** each name gets one of these, always the same one: deep enough for white text, like a Wallet pass */
const PALETTES: [string, string, string][] = [
  // from, to, the glow and QR ink
  ["#5b5bd6", "#8b7cf6", "#3b3aa8"], // indigo
  ["#262350", "#5a4fc4", "#1b1940"], // midnight
  ["#ff6f61", "#ff4f8b", "#c2334f"], // sunset
  ["#1f6fe0", "#2bb5c8", "#17519f"], // ocean
  ["#0f8a6a", "#46c08a", "#0b5f49"], // forest
  ["#8a3ffc", "#e0559c", "#5c27ad"], // orchid
  ["#e2601d", "#e83a5f", "#a8401a"], // ember
]
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.codePointAt(0)!) >>> 0, 7)
const paletteFor = (name: string) => PALETTES[hash(name) % PALETTES.length]

/** a QR code as one SVG path: the pass's barcode, pointing at the name's page */
function qr(url: string, size: number, ink: string): string {
  const code = qrcode(0, "M")
  code.addData(url)
  code.make()
  const n = code.getModuleCount()
  let d = ""
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges"><path d="${d}" fill="${ink}"/></svg>`)
}

type Field = { label: string; value: string }
type PassSpec = { name: string; picture: string; bio?: string; badge?: string; fields: Field[]; url: string; palette: [string, string, string] }

/** as big as fits the line (Fredoka averages about 0.56 em a letter), within limits */
const fit = (text: string, room: number, max: number, min: number) => Math.round(Math.max(min, Math.min(max, room / ([...text].length * 0.56))))

/** a Wallet-style pass, `w` wide (its proportions and type scale with it) */
function pass(p: PassSpec, w: number, extra: Record<string, unknown> = {}): Node {
  const s = w / 1060
  const [from, to, deep] = p.palette
  const pad = 52 * s
  const pic = 156 * s
  const room = w - 2 * pad - pic - 34 * s
  const label = (t: string) => h("div", { display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 15 * s, letterSpacing: 2.2 * s, color: "rgba(255,255,255,.66)" }, t.toUpperCase())
  return h(
    "div",
    {
      position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between",
      width: w, height: w * (540 / 1060), padding: pad, borderRadius: 46 * s, overflow: "hidden",
      backgroundImage: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
      boxShadow: `0 ${26 * s}px ${64 * s}px ${deep}59`,
      color: "#fff", fontFamily: "Fredoka", ...extra,
    },
    // the light across a glossy card, and the mark's pieces as a faint foil
    h("div", { position: "absolute", left: 0, top: 0, width: w, height: w * (540 / 1060), backgroundImage: "linear-gradient(155deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,.06) 38%, rgba(255,255,255,0) 60%)", display: "flex" }),
    img(markOn("#ffffff"), { position: "absolute", right: -150 * s, bottom: -190 * s, width: 560 * s, height: 560 * s, opacity: 0.045 }),
    // header: the brand, and what this pass is
    h(
      "div",
      { display: "flex", alignItems: "center", justifyContent: "space-between" },
      h("div", { display: "flex", alignItems: "center", gap: 12 * s }, img(markOn("rgba(255,255,255,.78)"), { width: 38 * s, height: 38 * s }), h("div", { display: "flex", fontSize: 29 * s, fontWeight: 600, letterSpacing: -0.3 * s }, "records.xyz")),
      p.badge
        ? h("div", { display: "flex", alignItems: "center", gap: 8 * s, padding: `${8 * s}px ${18 * s}px`, borderRadius: 40 * s, background: "#fff", color: deep, fontFamily: "Inter", fontWeight: 600, fontSize: 16 * s, letterSpacing: 1.8 * s }, p.badge.toUpperCase())
        : label("ENS name")
    ),
    // the primary field: who
    h(
      "div",
      { display: "flex", alignItems: "center", gap: 34 * s },
      h("div", { display: "flex", width: pic, height: pic, borderRadius: pic, padding: 5 * s, background: "rgba(255,255,255,.92)", flexShrink: 0, boxShadow: `0 ${10 * s}px ${24 * s}px ${deep}55` }, img(p.picture, { width: pic - 10 * s, height: pic - 10 * s, borderRadius: pic, objectFit: "cover" })),
      h(
        "div",
        { display: "flex", flexDirection: "column", width: room, gap: 8 * s },
        // a long name may break before its last dot, never inside ".eth"
        h("div", { display: "block", fontSize: fit(p.name, room, 84, 40) * s, fontWeight: 600, lineHeight: 1.04, letterSpacing: -1 * s, wordBreak: "break-word" }, [...p.name].length * 0.56 * 40 > room ? p.name.replace(/\.(?=[^.]+$)/, "\u200B.") : p.name),
        p.bio ? h("div", { display: "block", fontFamily: "Inter", fontWeight: 500, fontSize: 24 * s, lineHeight: 1.35, color: "rgba(255,255,255,.84)", lineClamp: 2 }, p.bio) : null
      )
    ),
    // the secondary fields, and the barcode
    h(
      "div",
      { display: "flex", alignItems: "flex-end", justifyContent: "space-between" },
      h(
        "div",
        { display: "flex", gap: 54 * s },
        ...p.fields.map((f) => h("div", { display: "flex", flexDirection: "column", gap: 6 * s }, label(f.label), h("div", { display: "flex", fontSize: 34 * s, fontWeight: 600, letterSpacing: -0.4 * s }, f.value)))
      ),
      h("div", { display: "flex", padding: 12 * s, borderRadius: 20 * s, background: "#fff" }, img(qr(p.url, Math.round(112 * s), deep), { width: 112 * s, height: 112 * s }))
    ),
  )
}

/** the stage a pass sits on: a quiet warm ground with the pass's own colour glowing under it */
const stage = (glow: string, ...children: Node[]) =>
  h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", alignItems: "center", justifyContent: "center", backgroundColor: "#f5f1ea", backgroundImage: `radial-gradient(60% 70% at 50% 62%, ${glow}33, rgba(245,241,234,0))`, fontFamily: "Fredoka" },
    ...children
  )

async function nameCard(name: string, kind: string | null, claimedUntil: number | null): Promise<{ tree: Node; settled: boolean }> {
  const [picture, rec] = await Promise.all([avatar(name), lookup(name)])
  const now = Date.now() / 1000
  const palette = paletteFor(name)
  let settled = true
  let badge: string | undefined
  let bio = rec.bio
  const fields: Field[] = []
  if (rec.registeredAt) fields.push({ label: "Since", value: year(rec.registeredAt) })
  if (rec.expiresAt) fields.push({ label: rec.expiresAt < now ? "Expired" : "Expires", value: monthYear(rec.expiresAt) })
  if (rec.records) fields.push({ label: "Records", value: String(rec.records) })

  if (kind === "register") {
    badge = "Register"
    bio ??= "Register it on records.xyz."
  } else if (kind === "renew") {
    badge = "Extend"
  } else if (kind === "registered") {
    // registered in the last month, or too new for the record yet
    const recent = rec.registeredAt !== undefined && now - rec.registeredAt < 30 * DAY
    if (recent || !rec.found) {
      badge = "Just registered"
      settled = rec.found
      fields.splice(0, fields.length, { label: "Registered", value: longDate(rec.registeredAt ?? now) }, ...(rec.expiresAt ? [{ label: "Expires", value: monthYear(rec.expiresAt) }] : []))
    }
  } else if (kind === "extended") {
    badge = "Extended"
    // the date shows once the record reaches it (within a day, for the v1 and v2 dates' rounding)
    if (claimedUntil && rec.expiresAt !== undefined && rec.expiresAt >= claimedUntil - DAY) {
      fields.splice(0, fields.length, { label: "Valid until", value: longDate(claimedUntil) }, ...(rec.registeredAt ? [{ label: "Since", value: year(rec.registeredAt) }] : []))
    } else if (claimedUntil) settled = false
  }
  const spec: PassSpec = { name, picture, bio, badge, fields: fields.slice(0, 3), url: `${SITE}/${name}`, palette }
  return { tree: stage(palette[0], pass(spec, 1000)), settled }
}

async function pageCard(key: string): Promise<Node> {
  const page = PAGES[key] ?? PAGES.home
  const mascot = dataUri(await asset(`mascot-${page.mascot ?? "wave"}.png`), "image/png")
  const sample = (name: string, palette: [string, string, string], fields: Field[]): PassSpec => ({ name, picture: mascot, fields, url: `${SITE}/`, palette })
  return h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", backgroundColor: "#f5f1ea", backgroundImage: "radial-gradient(55% 75% at 78% 55%, #8b7cf633, rgba(245,241,234,0))", fontFamily: "Fredoka", color: INK_DARK },
    // the words, left
    h(
      "div",
      { position: "absolute", left: 80, top: 0, width: 520, height: H, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 },
      h("div", { display: "flex", alignItems: "center", gap: 12, fontSize: 30, fontWeight: 600, color: INK }, img(svgUri(markSvg()), { width: 36, height: 36 }), h("div", { display: "flex" }, "records", h("span", { color: PURPLE }, ".xyz"))),
      h("div", { display: "flex", marginTop: 18, fontSize: 66, fontWeight: 600, lineHeight: 1.02, letterSpacing: -1.5 }, page.title),
      h("div", { display: "block", fontFamily: "Inter", fontWeight: 500, fontSize: 27, lineHeight: 1.4, color: "#5d5a77" }, page.text)
    ),
    // a fan of passes, right
    pass(sample("friend.eth", PALETTES[2], [{ label: "Since", value: "2021" }]), 460, { position: "absolute", left: 690, top: 92, transform: "rotate(9deg)" }),
    pass(sample("yourname.eth", PALETTES[0], [{ label: "Since", value: "2026" }, { label: "Records", value: "12" }]), 500, { position: "absolute", left: 610, top: 236, transform: "rotate(-5deg)" })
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
  const [medium, bold, interMedium, interBold] = await Promise.all([asset("fredoka-500.ttf"), asset("fredoka-600.ttf"), asset("inter-500.ttf"), asset("inter-600.ttf")])
  // the renderer takes plain element objects as well as React ones
  return new ImageResponse(tree as unknown as ReactElement, {
    width: W,
    height: H,
    emoji: "fluent",
    fonts: [
      { name: "Fredoka", data: medium, weight: 500, style: "normal" },
      { name: "Fredoka", data: bold, weight: 600, style: "normal" },
      { name: "Inter", data: interMedium, weight: 500, style: "normal" },
      { name: "Inter", data: interBold, weight: 600, style: "normal" },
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
