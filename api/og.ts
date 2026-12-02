import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ReactElement } from "react"
import { ImageResponse } from "@vercel/og"
import { markSvg, INK, PURPLE } from "./_lib/brand.js"
import qrcode from "qrcode-generator"
import { SITE, TAGLINE } from "./_lib/meta.js"

/**
 * The picture a link shows when it's shared (X, iMessage, Slack, Discord, Telegram…), 1200 × 630.
 * Each moment gets its own card: a name is a pass, after Apple and Google Wallet (its own colour,
 * picture, name and bio, a row of small fields, a QR code to its page); a new name is a ticket; an
 * extension is the year it's now good until; a name to register is a search with the button to take
 * it; a name to extend is its countdown; and each fixed page shows what it's for.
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

/**
 * Pictures, loaded once per request before drawing: the white mark (a PNG: the renderer drops SVG
 * pictures inside turned cards) and the 3D art. Drawing is then synchronous.
 */
const pics: Record<string, string> = {}
const ART = ["1f389", "23f3", "1f5d3", "2b50", "1f50d", "1f310", "1fa90", "1f4d2", "1f3d7", "1f5c2", "1f39f", "1fa99", "2728", "1f3c6", "1f48e", "1f3f7", "1f9e9", "1f511", "231b"]
async function loadPictures() {
  if (pics.mark) return
  const png = async (file: string) => dataUri(await asset(file), "image/png")
  pics.mark = await png("mark-white.png")
  pics.wave = await png("mascot-wave.png")
  pics.happy = await png("mascot-happy.png")
  await Promise.all(ART.map(async (c) => (pics[c] = await png(`art/${c}.png`))))
}
const markWhite = () => pics.mark
const brandMark = () => svgUri(markSvg().replace("<svg ", '<svg width="128" height="128" '))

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

type Record_ = { found: boolean; bio?: string; registeredAt?: number; expiresAt?: number; latestExpiry?: number; v2?: boolean; records?: number }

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
    // when it stops working: a name still on ENSv1 runs out on its v1 date (the ENSv2 registry holds
    // a later one for it), the same date the app shows
    expiresAt: data.authority === "ens_v1" && num(data.ens_v1?.expires_at) ? num(data.ens_v1?.expires_at) : num(data.expires_at),
    // the latest of the two, to check an extension against
    latestExpiry: expiries.length ? Math.max(...expiries) : undefined,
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

/** a pass has a card's proportions (ISO/IEC 7810 ID-1, like a bank card or a Wallet pass): 85.6 × 54 mm */
const CARD = 85.6 / 53.98

/** a Wallet-style pass, `w` wide; everything inside is laid out for 760 wide and scales with it */
function pass(p: PassSpec, w: number, extra: Record<string, unknown> = {}): Node {
  const s = w / 760
  const height = w / CARD
  const [from, to, deep] = p.palette
  const pad = 40 * s
  const pic = 118 * s
  const room = 760 - 80 - 118 - 26 // for the name and bio, before scaling
  const label = (t: string) => h("div", { display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 12 * s, letterSpacing: 1.8 * s, color: "rgba(255,255,255,.66)" }, t.toUpperCase())
  const long = [...p.name].length * 0.56 * 32 > room
  return h(
    "div",
    {
      position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between",
      width: w, height, padding: pad, borderRadius: 34 * s, overflow: "hidden",
      backgroundImage: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
      boxShadow: `0 ${22 * s}px ${52 * s}px ${deep}59`,
      color: "#fff", fontFamily: "Fredoka", ...extra,
    },
    // the light across a glossy card, and the mark's pieces as a faint foil
    h("div", { position: "absolute", left: 0, top: 0, width: w, height, backgroundImage: "linear-gradient(150deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,.06) 40%, rgba(255,255,255,0) 62%)", display: "flex" }),
    img(markWhite(), { position: "absolute", right: -110 * s, bottom: -140 * s, width: 420 * s, height: 420 * s, opacity: 0.045 }),
    // header: the brand, and what this pass is
    h(
      "div",
      { display: "flex", alignItems: "center", justifyContent: "space-between" },
      h("div", { display: "flex", alignItems: "center", gap: 10 * s }, img(markWhite(), { width: 30 * s, height: 30 * s, opacity: 0.85 }), h("div", { display: "flex", fontSize: 23 * s, fontWeight: 600, letterSpacing: -0.2 * s }, "records.xyz")),
      p.badge
        ? h("div", { display: "flex", alignItems: "center", padding: `${7 * s}px ${15 * s}px`, borderRadius: 30 * s, background: "#fff", color: deep, fontFamily: "Inter", fontWeight: 600, fontSize: 13 * s, letterSpacing: 1.5 * s }, p.badge.toUpperCase())
        : label("ENS name")
    ),
    // the primary field: who
    h(
      "div",
      { display: "flex", alignItems: "center", gap: 26 * s },
      h("div", { display: "flex", width: pic, height: pic, borderRadius: pic, padding: 4 * s, background: "rgba(255,255,255,.92)", flexShrink: 0, boxShadow: `0 ${8 * s}px ${20 * s}px ${deep}55` }, img(p.picture, { width: pic - 8 * s, height: pic - 8 * s, borderRadius: pic, objectFit: "cover" })),
      h(
        "div",
        { display: "flex", flexDirection: "column", width: room * s, gap: 6 * s },
        // a long name may break before its last dot, never inside ".eth"
        h("div", { display: "block", fontSize: fit(p.name, room, 62, 32) * s, fontWeight: 600, lineHeight: 1.04, letterSpacing: -0.8 * s, wordBreak: "break-word" }, long ? p.name.replace(/\.(?=[^.]+$)/, "\u200B.") : p.name),
        p.bio ? h("div", { display: "block", fontFamily: "Inter", fontWeight: 500, fontSize: 19 * s, lineHeight: 1.35, color: "rgba(255,255,255,.84)", lineClamp: 2 }, p.bio) : null
      )
    ),
    // the secondary fields, and the barcode
    h(
      "div",
      { display: "flex", alignItems: "flex-end", justifyContent: "space-between" },
      h(
        "div",
        { display: "flex", gap: 40 * s },
        ...p.fields.map((f) => h("div", { display: "flex", flexDirection: "column", gap: 5 * s }, label(f.label), h("div", { display: "flex", fontSize: 26 * s, fontWeight: 600, letterSpacing: -0.3 * s }, f.value)))
      ),
      h("div", { display: "flex", padding: 9 * s, borderRadius: 15 * s, background: "#fff" }, img(qr(p.url, Math.round(84 * s), deep), { width: 84 * s, height: 84 * s }))
    ),
  )
}

// ------------------------------------------------------------------------------------- shared pieces

const WARM = "#f5f1ea"
const SOFT = "#5d5a77"

/** the stage a pass sits on: a quiet warm ground with the pass's own colour glowing under it */
const stage = (glow: string, ...children: Node[]) =>
  h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", alignItems: "center", justifyContent: "center", backgroundColor: WARM, backgroundImage: `radial-gradient(60% 70% at 50% 62%, ${glow}33, rgba(245,241,234,0))`, fontFamily: "Fredoka" },
    ...children
  )

/** the logo, for light grounds */
const lockup = (size = 28, color = INK) =>
  h("div", { display: "flex", alignItems: "center", gap: size * 0.32, fontSize: size, fontWeight: 600, color, letterSpacing: -0.3 }, img(brandMark(), { width: size * 1.15, height: size * 1.15 }), h("div", { display: "flex" }, "records", h("span", { color: PURPLE }, ".xyz")))

const smallCaps = (text: string, color: string, size = 16) => h("div", { display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: size, letterSpacing: size * 0.16, color }, text.toUpperCase())

/** a name with its picture, in a white pill */
const nameChip = (name: string, picture: string, size = 30) =>
  h(
    "div",
    { display: "flex", alignItems: "center", gap: 14, padding: `8px 26px 8px 8px`, borderRadius: 60, background: "#fff", boxShadow: "0 8px 24px rgba(42,37,80,.10)", alignSelf: "flex-start" },
    img(picture, { width: size * 1.9, height: size * 1.9, borderRadius: size * 2, objectFit: "cover" }),
    h("div", { display: "flex", fontSize: size, fontWeight: 600, color: INK_DARK, letterSpacing: -0.4 }, name)
  )

const pic = (code: string, size: number, style: Record<string, unknown> = {}) => img(pics[code], { width: size, height: size, ...style })

/** confetti bits scattered around the edges of a celebration */
function confetti(colors: string[]): Node[] {
  const bits: [number, number, number, number][] = [
    [70, 70, 25, 0], [210, 36, -35, 1], [400, 64, 15, 2], [820, 40, -20, 3], [1010, 70, 40, 0], [1120, 160, -30, 1],
    [60, 520, 30, 2], [180, 590, -15, 3], [1030, 560, 20, 1], [1130, 470, -40, 2], [1150, 300, 10, 3], [40, 300, -25, 0],
  ]
  return bits.map(([left, top, deg, c]) => h("div", { position: "absolute", left, top, width: 34, height: 14, borderRadius: 7, background: colors[c % colors.length], transform: `rotate(${deg}deg)`, display: "flex" }))
}

// ------------------------------------------------------------------------------------- a name: the pass

function profileCard(name: string, picture: string, rec: Record_, badge?: string): Node {
  const palette = paletteFor(name)
  const now = Date.now() / 1000
  const fields: Field[] = []
  if (rec.registeredAt) fields.push({ label: "Since", value: year(rec.registeredAt) })
  if (rec.expiresAt) fields.push({ label: rec.expiresAt < now ? "Expired" : "Expires", value: monthYear(rec.expiresAt) })
  if (rec.records) fields.push({ label: "Records", value: String(rec.records) })
  return stage(palette[0], pass({ name, picture, bio: rec.bio, badge, fields, url: `${SITE}/${name}`, palette }, 800))
}

// ------------------------------------------------------------------------------------- just registered: a ticket

function registeredCard(name: string, picture: string, rec: Record_): Node {
  const [from, to, deep] = paletteFor(name)
  const now = Date.now() / 1000
  const when = rec.registeredAt ?? now
  const tw = 880
  const th = 330
  const stub = 230
  const room = tw - stub - 2 * 44 - 104 - 24
  const field = (label: string, value: string) => h("div", { display: "flex", flexDirection: "column", gap: 6 }, smallCaps(label, "#8c88a6", 13), h("div", { display: "flex", fontSize: 26, fontWeight: 600, color: INK_DARK }, value))
  return h(
    "div",
    { width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", background: from, fontFamily: "Fredoka" },
    // soft light in the corners, clear of the ticket's notches
    h("div", { position: "absolute", left: -200, top: -260, width: 620, height: 620, borderRadius: 620, background: "rgba(255,255,255,.08)", display: "flex" }),
    h("div", { position: "absolute", right: -180, bottom: -300, width: 560, height: 560, borderRadius: 560, background: `${to}66`, display: "flex" }),
    ...confetti(["#ffd23f", "#ffffff", "#2ed3c6", "#ff7eb6"]),
    h(
      "div",
      { display: "flex", alignItems: "center", gap: 18, marginTop: 54 },
      pic("1f389", 74),
      h("div", { display: "flex", fontSize: 60, fontWeight: 600, color: "#fff", letterSpacing: -1 }, "Just registered!")
    ),
    // the ticket
    h(
      "div",
      { display: "flex", width: tw, height: th, marginTop: 40, borderRadius: 30, background: "#fffaf3", boxShadow: `0 28px 60px ${deep}80`, transform: "rotate(-2deg)", position: "relative" },
      h(
        "div",
        { display: "flex", flexDirection: "column", justifyContent: "space-between", width: tw - stub, padding: 44 },
        smallCaps("Welcome to ENS", deep, 15),
        h(
          "div",
          { display: "flex", alignItems: "center", gap: 24 },
          img(picture, { width: 104, height: 104, borderRadius: 104, objectFit: "cover", border: `4px solid ${from}` }),
          h("div", { display: "flex", width: room, fontSize: fit(name, room, 60, 30), fontWeight: 600, color: INK_DARK, letterSpacing: -1, lineHeight: 1.05 }, name)
        ),
        h("div", { display: "flex", gap: 48 }, field("Registered", longDate(when)), ...(rec.expiresAt ? [field("Good until", monthYear(rec.expiresAt))] : []))
      ),
      // the perforation, and the stub
      h("div", { position: "absolute", left: tw - stub - 22, top: -22, width: 44, height: 44, borderRadius: 44, background: from, display: "flex" }),
      h("div", { position: "absolute", left: tw - stub - 22, bottom: -22, width: 44, height: 44, borderRadius: 44, background: from, display: "flex" }),
      h("div", { position: "absolute", left: tw - stub, top: 34, height: th - 68, borderLeft: "3px dashed #e3dccf", display: "flex" }),
      h(
        "div",
        { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, width: stub },
        h("div", { display: "flex", padding: 10, borderRadius: 16, background: "#fff", border: "2px solid #efe8db" }, img(qr(`${SITE}/${name}`, 116, deep), { width: 116, height: 116 })),
        smallCaps("records.xyz", "#8c88a6", 13)
      )
    )
  )
}

// ------------------------------------------------------------------------------------- extended: the year

/** a tear-off calendar page for a date */
function calendarPage(unix: number | null, palette: [string, string, string], scale = 1): Node {
  const s = scale
  const d = unix ? new Date(unix * 1000) : null
  const month = d ? d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase() : "KEEP"
  const day = d ? String(d.getUTCDate()) : "✓"
  return h(
    "div",
    { display: "flex", flexDirection: "column", width: 300 * s, height: 330 * s, borderRadius: 34 * s, background: "#fff", overflow: "hidden", boxShadow: `0 26px 56px ${palette[2]}40`, position: "relative" },
    h("div", { display: "flex", alignItems: "center", justifyContent: "center", height: 92 * s, backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})`, color: "#fff", fontFamily: "Inter", fontWeight: 600, fontSize: 36 * s, letterSpacing: 6 * s }, month),
    h("div", { display: "flex", flex: 1, alignItems: "center", justifyContent: "center", fontSize: 168 * s, fontWeight: 600, color: INK_DARK, letterSpacing: -4 * s, lineHeight: 1 }, day),
    // the rings it hangs from
    h("div", { position: "absolute", left: 78 * s, top: -12 * s, width: 22 * s, height: 40 * s, borderRadius: 11 * s, background: "#2a2550", display: "flex" }),
    h("div", { position: "absolute", right: 78 * s, top: -12 * s, width: 22 * s, height: 40 * s, borderRadius: 11 * s, background: "#2a2550", display: "flex" })
  )
}

function extendedCard(name: string, picture: string, until: number | null): Node {
  const palette = paletteFor(name)
  const [from, to] = palette
  const thisYear = new Date().getUTCFullYear()
  const untilYear = until ? new Date(until * 1000).getUTCFullYear() : null
  const years = untilYear ? Array.from({ length: Math.min(untilYear - thisYear, 9) + 1 }, (_, i) => thisYear + i) : []
  const full = until ? new Date(until * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null
  return h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", backgroundColor: WARM, backgroundImage: `radial-gradient(50% 60% at 80% 45%, ${from}2e, rgba(245,241,234,0))`, fontFamily: "Fredoka" },
    h(
      "div",
      { position: "absolute", left: 80, top: 64, width: 640, display: "flex", flexDirection: "column" },
      nameChip(name, picture, 28),
      h("div", { display: "flex", marginTop: 34, fontSize: 40, fontWeight: 600, color: SOFT }, untilYear ? "is good until" : "was extended"),
      untilYear
        ? h("div", { display: "flex", fontSize: 230, fontWeight: 600, lineHeight: 0.9, letterSpacing: -10, color: from, backgroundImage: `linear-gradient(90deg, ${from}, ${to})`, backgroundClip: "text", marginTop: 6 }, String(untilYear))
        : h("div", { display: "flex", fontSize: 140, fontWeight: 600, lineHeight: 1, letterSpacing: -5, color: from, marginTop: 10 }, "Kept!"),
      full ? h("div", { display: "flex", marginTop: 10, fontSize: 34, fontWeight: 600, color: INK_DARK }, full) : null
    ),
    // the years it's kept, one dot each
    years.length > 1
      ? h(
          "div",
          { position: "absolute", left: 80, bottom: 56, display: "flex", alignItems: "center" },
          ...years.flatMap((y, i) => [
            ...(i > 0 ? [h("div", { display: "flex", width: Math.min(64, 520 / years.length), height: 5, background: `${from}55` })] : []),
            h(
              "div",
              { display: "flex", flexDirection: "column", alignItems: "center", gap: 8 },
              h("div", { display: "flex", width: 22, height: 22, borderRadius: 22, background: i === years.length - 1 ? from : "#fff", border: `4px solid ${from}` }),
              h("div", { display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: 15, color: i === years.length - 1 ? INK_DARK : "#8c88a6" }, String(y))
            ),
          ])
        )
      : null,
    h("div", { position: "absolute", left: 800, top: 132, transform: "rotate(6deg)", display: "flex" }, calendarPage(until, palette)),
    pic("2728", 70, { position: "absolute", left: 1080, top: 96 }),
    pic("23f3", 96, { position: "absolute", left: 760, top: 400, transform: "rotate(-12deg)" }),
    h("div", { position: "absolute", right: 64, bottom: 50, display: "flex" }, lockup(24))
  )
}

// ------------------------------------------------------------------------------------- register: the search

/** the search field with a name typed in and the button to take it */
function searchField(name: string, palette: [string, string, string], width = 980, placeholder = false): Node {
  const s = width / 980
  const btn = 240 * s
  const room = width - 28 * s - 84 * s - 24 * s - btn - 48 * s
  return h(
    "div",
    { display: "flex", alignItems: "center", width, height: 136 * s, padding: `0 ${16 * s}px 0 ${28 * s}px`, borderRadius: 70 * s, background: "#fff", boxShadow: `0 24px 60px ${palette[2]}33, 0 2px 0 rgba(42,37,80,.04)` },
    pic("1f50d", 84 * s),
    h("div", { display: "flex", width: room, marginLeft: 24 * s, fontSize: fit(name, room / s, 64, 30) * s, fontWeight: 600, color: placeholder ? "#a9a4c4" : INK_DARK, letterSpacing: -1 * s }, name),
    h("div", { display: "flex", alignItems: "center", justifyContent: "center", width: btn, height: 104 * s, marginLeft: "auto", borderRadius: 52 * s, backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})`, color: "#fff", fontSize: 34 * s, fontWeight: 600, boxShadow: `0 ${6 * s}px 0 ${palette[2]}` }, "Register")
  )
}

function registerCard(name: string): Node {
  const palette = paletteFor(name)
  return h(
    "div",
    { width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", backgroundColor: WARM, backgroundImage: `radial-gradient(70% 60% at 50% 40%, ${palette[0]}24, rgba(245,241,234,0))`, fontFamily: "Fredoka" },
    h("div", { display: "flex", marginTop: 92 }, smallCaps("Make it yours", palette[2], 18)),
    h("div", { display: "flex", marginTop: 16, fontSize: 52, fontWeight: 600, color: INK_DARK, letterSpacing: -1 }, "Your next ENS name"),
    h("div", { display: "flex", marginTop: 44 }, searchField(name, palette)),
    h(
      "div",
      { display: "flex", gap: 14, marginTop: 34 },
      ...([["1f5d3", "By years or by budget"], ["2728", "Profile set up as you go"], ["1fa99", "The exact price, up front"]] as const).map(([c, t]) =>
        h("div", { display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 10px 12px", borderRadius: 40, background: "#fff", boxShadow: "0 6px 18px rgba(42,37,80,.08)", fontFamily: "Inter", fontWeight: 600, fontSize: 19, color: INK_DARK }, pic(c, 34), t)
      )
    ),
    img(pics.happy, { position: "absolute", left: 870, top: 148, width: 120, height: 132 }),
    h("div", { position: "absolute", right: 64, bottom: 50, display: "flex" }, lockup(24))
  )
}

// ------------------------------------------------------------------------------------- extend a name: the countdown

function renewCard(name: string, picture: string, rec: Record_): Node {
  const palette = paletteFor(name)
  const [from, to] = palette
  const now = Date.now() / 1000
  const left = rec.expiresAt ? Math.ceil((rec.expiresAt - now) / DAY) : null
  // after it expires there's a grace period (90 days on ENSv1, 28 on ENSv2) to extend it; then anyone can register it
  const graceEnds = rec.expiresAt ? rec.expiresAt + (rec.v2 ? 28 : 90) * DAY : null
  const gone = graceEnds !== null && now > graceEnds
  const big = left === null ? "Keep it" : left > 0 ? `${left.toLocaleString("en-US")}` : "Expired"
  const sub = left === null ? "Extend it in a few taps." : left > 0 ? `${left === 1 ? "day" : "days"} left · until ${longDate(rec.expiresAt!)}` : gone ? `on ${longDate(rec.expiresAt!)}` : `on ${longDate(rec.expiresAt!)} · extend by ${longDate(graceEnds!)}`
  return h(
    "div",
    { width: W, height: H, display: "flex", position: "relative", backgroundColor: WARM, backgroundImage: `radial-gradient(45% 60% at 78% 50%, ${from}30, rgba(245,241,234,0))`, fontFamily: "Fredoka" },
    h(
      "div",
      { position: "absolute", left: 80, top: 70, width: 680, display: "flex", flexDirection: "column" },
      nameChip(name, picture, 28),
      h("div", { display: "flex", marginTop: 40, fontSize: big.length > 6 ? 150 : 200, fontWeight: 600, lineHeight: 0.92, letterSpacing: -8, color: left !== null && left <= 0 ? "#c62626" : from }, big),
      h("div", { display: "flex", marginTop: 16, fontSize: 34, fontWeight: 600, color: INK_DARK }, sub),
      h("div", { display: "flex", alignSelf: "flex-start", marginTop: 34, padding: "16px 30px", borderRadius: 40, backgroundImage: `linear-gradient(135deg, ${from}, ${to})`, color: "#fff", fontSize: 28, fontWeight: 600, boxShadow: `0 5px 0 ${palette[2]}` }, gone ? "Register it" : "Extend it")
    ),
    pic("23f3", 300, { position: "absolute", left: 790, top: 140, transform: "rotate(10deg)" }),
    h("div", { position: "absolute", right: 64, bottom: 50, display: "flex" }, lockup(24))
  )
}

// ------------------------------------------------------------------------------------- the fixed pages

const sample = (name: string, palette: [string, string, string], fields: Field[]): PassSpec => ({ name, picture: pics.wave, fields, url: `${SITE}/`, palette })

/** the words on the left of a page card */
const pageWords = (title: string, text: string) =>
  h(
    "div",
    { position: "absolute", left: 80, top: 0, width: 520, height: H, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 },
    lockup(30),
    h("div", { display: "flex", marginTop: 18, fontSize: 64, fontWeight: 600, lineHeight: 1.02, letterSpacing: -1.5, color: INK_DARK }, title),
    h("div", { display: "block", fontFamily: "Inter", fontWeight: 500, fontSize: 26, lineHeight: 1.4, color: SOFT }, text)
  )

const pageGround = (glow: string, ...children: Node[]) =>
  h("div", { width: W, height: H, display: "flex", position: "relative", backgroundColor: WARM, backgroundImage: `radial-gradient(55% 75% at 78% 55%, ${glow}30, rgba(245,241,234,0))`, fontFamily: "Fredoka", color: INK_DARK }, ...children)

function pageCard(key: string): Node {
  const page = PAGES[key] ?? PAGES.home
  const words = pageWords(page.title, page.text)
  const [indigo, midnight, sunset, ocean, forest] = PALETTES
  switch (key) {
    case "register":
      return pageGround(indigo[0], words, h("div", { position: "absolute", left: 590, top: 250, display: "flex", transform: "rotate(-4deg)" }, searchField("yourname.eth", indigo, 560)), img(pics.happy, { position: "absolute", left: 960, top: 360, width: 150, height: 165 }), pic("2728", 60, { position: "absolute", left: 640, top: 160 }))
    case "renew":
      return pageGround(sunset[0], words, h("div", { position: "absolute", left: 740, top: 140, display: "flex", transform: "rotate(6deg)" }, calendarPage(Date.UTC(2030, 2, 17) / 1000, sunset)), pic("23f3", 130, { position: "absolute", left: 650, top: 380, transform: "rotate(-12deg)" }))
    case "primary":
      return pageGround(
        ocean[0],
        words,
        pass(sample("yourname.eth", ocean, [{ label: "Primary on", value: "4 chains" }]), 480, { position: "absolute", left: 640, top: 120, transform: "rotate(-3deg)" }),
        h(
          "div",
          { position: "absolute", left: 620, top: 450, display: "flex", gap: 10 },
          ...["Ethereum", "Base", "Optimism", "Arbitrum"].map((c) => h("div", { display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 30, background: "#fff", boxShadow: "0 6px 18px rgba(42,37,80,.10)", fontFamily: "Inter", fontWeight: 600, fontSize: 17, color: INK_DARK }, h("div", { display: "flex", width: 20, height: 20, borderRadius: 20, background: "#267a37", color: "#fff", fontSize: 13, alignItems: "center", justifyContent: "center" }, "✓"), c))
        )
      )
    case "stickers":
      return pageGround(
        "#ffd23f",
        words,
        h(
          "div",
          { position: "absolute", left: 650, top: 95, width: 470, display: "flex", flexWrap: "wrap", gap: 22 },
          ...["2b50", "1f3c6", "1f48e", "1f511", "1f9e9", "1f389"].map((c, i) =>
            h("div", { display: "flex", alignItems: "center", justifyContent: "center", width: 142, height: 142, borderRadius: 30, background: "#fff", boxShadow: "0 10px 26px rgba(42,37,80,.12)", transform: `rotate(${[-6, 4, -3, 5, -4, 6][i]}deg)` }, pic(c, 96))
          )
        )
      )
    case "contract-names":
      return pageGround(
        midnight[1],
        words,
        h(
          "div",
          { position: "absolute", left: 650, top: 150, width: 460, height: 290, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 36, borderRadius: 30, backgroundImage: `linear-gradient(135deg, ${midnight[0]}, ${midnight[1]})`, boxShadow: `0 26px 60px ${midnight[2]}66`, transform: "rotate(-3deg)", color: "#fff" },
          h("div", { display: "flex", alignItems: "center", justifyContent: "space-between" }, smallCaps("Smart contract", "rgba(255,255,255,.6)", 14), pic("1f3d7", 54)),
          h("div", { display: "flex", fontFamily: "Inter", fontWeight: 500, fontSize: 30, letterSpacing: 1, color: "rgba(255,255,255,.88)" }, "0x5f3e…a2c4"),
          h("div", { display: "flex", alignSelf: "flex-start", alignItems: "center", gap: 10, padding: "10px 22px 10px 12px", borderRadius: 40, background: "#fff", color: INK_DARK, fontSize: 30, fontWeight: 600 }, pic("1f3f7", 40), "treasury.eth")
        )
      )
    case "account":
    case "names":
      // a stack, like the Wallet app: only the top edge of each pass behind the front one
      return pageGround(
        forest[0],
        words,
        pass(sample("garden.eth", forest, []), 470, { position: "absolute", left: 650, top: 90 }),
        pass(sample("studio.eth", sunset, []), 470, { position: "absolute", left: 650, top: 160 }),
        pass(sample("yourname.eth", indigo, [{ label: "Since", value: "2026" }, { label: "Records", value: "12" }]), 470, { position: "absolute", left: 650, top: 230 })
      )
    default:
      // home: a fan of passes
      return pageGround(
        indigo[1],
        words,
        pass(sample("friend.eth", sunset, [{ label: "Since", value: "2021" }]), 420, { position: "absolute", left: 690, top: 100, transform: "rotate(8deg)" }),
        pass(sample("yourname.eth", indigo, [{ label: "Since", value: "2026" }, { label: "Records", value: "12" }]), 460, { position: "absolute", left: 640, top: 250, transform: "rotate(-5deg)" })
      )
  }
}

// ------------------------------------------------------------------------------------- which card

async function nameCard(name: string, kind: string | null, claimedUntil: number | null): Promise<{ tree: Node; settled: boolean }> {
  const [picture, rec] = await Promise.all([avatar(name), lookup(name)])
  const now = Date.now() / 1000
  if (kind === "register") return { tree: registerCard(name), settled: true }
  if (kind === "renew") return { tree: renewCard(name, picture, rec), settled: true }
  if (kind === "registered") {
    // registered in the last month, or too new for the record yet; otherwise it's just the name's pass
    const recent = rec.registeredAt !== undefined && now - rec.registeredAt < 30 * DAY
    if (recent || !rec.found) return { tree: registeredCard(name, picture, rec), settled: rec.found }
    return { tree: profileCard(name, picture, rec), settled: true }
  }
  if (kind === "extended") {
    // the date shows once the record reaches it (within a day, for the v1 and v2 dates' rounding)
    const backed = claimedUntil && rec.latestExpiry !== undefined && rec.latestExpiry >= claimedUntil - DAY
    return { tree: extendedCard(name, picture, backed ? claimedUntil : null), settled: !claimedUntil || !!backed }
  }
  return { tree: profileCard(name, picture, rec), settled: true }
}

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams
  const raw = q.get("name")?.trim().toLowerCase()
  const name = raw && raw.length <= 255 && !/[\s/?#]/.test(raw) ? raw : undefined
  const until = Number(q.get("until"))
  await loadPictures()
  const { tree, settled } = name
    ? await nameCard(name, q.get("kind"), Number.isSafeInteger(until) && until > 0 ? until : null)
    : { tree: pageCard(q.get("page") ?? "home"), settled: true }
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
