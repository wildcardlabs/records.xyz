import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ReactElement } from "react"
import { ImageResponse } from "@vercel/og"
import { TAGLINE } from "./_lib/meta.js"

/**
 * The picture a link shows when it's shared (X, iMessage, Slack, Discord, Telegram…), 1200 × 630.
 * Each moment gets its own card: a name is a pass, after Apple and Google Wallet (its own colour,
 * picture, name and bio, a row of small fields, a QR code to its page); the two moments people share,
 * a new name and an extension, are bold colour with the logo's own shapes and the name or the year
 * set huge; a name to register is a search with the button to take it; a name to extend is its
 * countdown; and each fixed page shows what it's for.
 *
 *   /api/og?name=alice.eth              the name: its picture, name and bio
 *   /api/og?name=alice.eth&kind=register  …with "Register" over it (or kind=renew: "Extend")
 *   /api/og?page=home                    a fixed page: its title, what it does, and a fan of passes
 *   /api/og?name=alice.eth&kind=registered          shared after registering: "Just registered"
 *   /api/og?name=alice.eth&kind=extended&until=…    shared after extending: "Extended to …" (unix seconds)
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

// ------------------------------------------------------------------------------------- the look: shapes

/**
 * One look for every card, after Spotify Wrapped: a solid colour, the logo's own pieces (a quarter
 * circle, a triangle, a half disc) drawn big in bright colours and bleeding off the edges, type set
 * huge, and the 3D pictures and the mascot standing on the shapes.
 */

/** the grounds: each name always gets the same one, all deep enough for white type */
const PALETTES: [string, string, string][] = [
  // the ground, a second shade for a shape, and a deep shade for type on white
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
const SUN = "#ffd23f"
const PINK = "#ff7eb6"
const TEAL = "#2ed3c6"

/** as big as fits the line (Fredoka averages about 0.56 em a letter), within limits */
const fit = (text: string, room: number, max: number, min: number) => Math.round(Math.max(min, Math.min(max, room / ([...text].length * 0.56))))

const smallCaps = (text: string, color: string, size = 16) => h("div", { display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: size, letterSpacing: size * 0.16, color }, text.toUpperCase())
const pic = (code: string, size: number, style: Record<string, unknown> = {}) => img(pics[code], { width: size, height: size, ...style })
const soft = (text: string, size = 26, style: Record<string, unknown> = {}) => h("div", { display: "block", fontFamily: "Inter", fontWeight: 500, fontSize: size, lineHeight: 1.38, color: "rgba(255,255,255,.84)", ...style }, text)

/** the logo in white */
const lockupWhite = (size = 24) =>
  h("div", { display: "flex", alignItems: "center", gap: size * 0.32, fontSize: size, fontWeight: 600, color: "#fff" }, img(markWhite(), { width: Math.round(size * 1.15), height: Math.round(size * 1.15) }), "records.xyz")

/** one of the logo's pieces, drawn big: a quarter circle, a triangle or a half disc, turned any way */
const shape = (kind: "quarter" | "tri" | "half", size: number, color: string, turn = 0, style: Record<string, unknown> = {}) => {
  const d = kind === "quarter" ? "M0 0H100V100A100 100 0 0 1 0 0Z" : kind === "tri" ? "M0 0H100L0 100Z" : "M0 0H50A50 50 0 0 1 50 100H0Z"
  return img(svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><path d="${d}" fill="${color}" transform="rotate(${turn} 50 50)"/></svg>`), { position: "absolute", width: size, height: size, ...style })
}

function shapesGround(palette: [string, string, string], ...children: (Node | null)[]): Node {
  return h("div", { width: W, height: H, display: "flex", position: "relative", background: palette[0], fontFamily: "Fredoka", color: "#fff" }, ...children)
}

/** a picture in a white ring */
const ringed = (picture: string, size: number, style: Record<string, unknown> = {}) =>
  h("div", { position: "absolute", display: "flex", width: size, height: size, borderRadius: size, padding: size * 0.04, background: "#fff", boxShadow: "0 20px 40px rgba(0,0,0,.18)", ...style }, img(picture, { width: size * 0.92, height: size * 0.92, borderRadius: size, objectFit: "cover" }))

/** a white pill, like a button or a tag */
const pill = (text: string, color: string, size = 28, lead?: Node) =>
  h("div", { display: "flex", alignItems: "center", gap: 10, alignSelf: "flex-start", padding: lead ? `10px 26px 10px 12px` : "14px 30px", borderRadius: 60, background: "#fff", color, fontSize: size, fontWeight: 600, boxShadow: "0 8px 0 rgba(0,0,0,.12)" }, ...(lead ? [lead] : []), text)

// ------------------------------------------------------------------------------------- a name

function profileCard(name: string, picture: string, rec: Record_): Node {
  const palette = paletteFor(name)
  const now = Date.now() / 1000
  const facts: [string, string][] = []
  if (rec.registeredAt) facts.push(["Since", year(rec.registeredAt)])
  if (rec.expiresAt) facts.push([rec.expiresAt < now ? "Expired" : "Expires", monthYear(rec.expiresAt)])
  if (rec.records) facts.push(["Records", String(rec.records)])
  return shapesGround(
    palette,
    shape("quarter", 560, SUN, 180, { right: -80, bottom: -90 }),
    shape("tri", 200, PINK, 90, { right: -10, top: -10 }),
    shape("half", 180, palette[1], 90, { left: 620, top: -90 }),
    ringed(picture, 280, { right: 130, bottom: 120 }),
    h(
      "div",
      { position: "absolute", left: 80, top: 70, width: 640, display: "flex", flexDirection: "column" },
      smallCaps("ENS name", "rgba(255,255,255,.7)", 18),
      h("div", { display: "block", marginTop: 14, fontSize: fit(name, 640, 112, 46), fontWeight: 600, lineHeight: 0.98, letterSpacing: -4, wordBreak: "break-word" }, name),
      rec.bio ? soft(rec.bio, 26, { marginTop: 18, maxWidth: 600, lineClamp: 2 }) : null
    ),
    facts.length
      ? h(
          "div",
          { position: "absolute", left: 80, bottom: 120, display: "flex", gap: 44 },
          ...facts.map(([label, value]) => h("div", { display: "flex", flexDirection: "column", gap: 6 }, smallCaps(label, "rgba(255,255,255,.62)", 14), h("div", { display: "flex", fontSize: 36, fontWeight: 600, color: SUN }, value)))
        )
      : null,
    h("div", { position: "absolute", left: 80, bottom: 52, display: "flex" }, lockupWhite(24))
  )
}

// ------------------------------------------------------------------------------------- the two moments people share

function registeredCard(name: string, picture: string, rec: Record_): Node {
  const palette = paletteFor(name)
  const when = rec.registeredAt ?? Date.now() / 1000
  return shapesGround(
    palette,
    shape("quarter", 520, "#ffd23f", 180, { right: -60, bottom: -70 }),
    shape("tri", 210, "#ff7eb6", 90, { right: -10, top: -10 }),
    shape("half", 230, palette[1], 0, { left: -60, bottom: -40 }),
    h("div", { position: "absolute", right: 160, bottom: 150, display: "flex", width: 240, height: 240, borderRadius: 240, padding: 10, background: "#fff", boxShadow: "0 20px 40px rgba(0,0,0,.18)" }, img(picture, { width: 220, height: 220, borderRadius: 220, objectFit: "cover" })),
    img(pics.happy, { position: "absolute", right: 40, bottom: 30, width: 150, height: 165 }),
    h(
      "div",
      { position: "absolute", left: 80, top: 80, width: 620, display: "flex", flexDirection: "column" },
      smallCaps("Just registered", "rgba(255,255,255,.75)", 20),
      h("div", { display: "block", marginTop: 16, fontSize: fit(name, 620, 116, 46), fontWeight: 600, lineHeight: 0.98, letterSpacing: -4, wordBreak: "break-word" }, name),
      h("div", { display: "flex", marginTop: 22, fontSize: 48, fontWeight: 600, color: "#ffd23f" }, "It's mine!"),
      h("div", { display: "flex", marginTop: 10, fontFamily: "Inter", fontWeight: 500, fontSize: 24, color: "rgba(255,255,255,.75)" }, `On ENS · ${longDate(when)}`)
    ),
    h("div", { position: "absolute", left: 80, bottom: 56, display: "flex" }, lockupWhite(24))
  )
}

function extendedCard(name: string, picture: string, until: number | null): Node {
  const palette = paletteFor(name)
  const untilYear = until ? new Date(until * 1000).getUTCFullYear() : null
  const full = until ? new Date(until * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null
  return shapesGround(
    palette,
    shape("half", 420, "#2ed3c6", 0, { right: -120, top: 60 }),
    shape("quarter", 300, "#ffd23f", 270, { right: 210, bottom: -110 }),
    shape("tri", 200, "#ff7eb6", 90, { left: 560, top: -30 }),
    pic("23f3", 170, { position: "absolute", right: 120, top: 150, transform: "rotate(12deg)" }),
    h(
      "div",
      { position: "absolute", left: 80, top: 70, width: 720, display: "flex", flexDirection: "column" },
      h("div", { display: "flex", alignItems: "center", gap: 14 }, img(picture, { width: 64, height: 64, borderRadius: 64, objectFit: "cover", border: "3px solid #fff" }), h("div", { display: "flex", fontSize: 34, fontWeight: 600 }, name)),
      h("div", { display: "flex", marginTop: 26, fontSize: 44, fontWeight: 600, color: "rgba(255,255,255,.8)" }, untilYear ? "Extended to" : "Just"),
      // the year, or (until the record shows the new date) the word itself, as big
      h("div", { display: "flex", fontSize: untilYear ? 250 : 176, fontWeight: 600, lineHeight: 0.86, letterSpacing: untilYear ? -12 : -7, color: "#ffd23f", marginTop: untilYear ? 0 : 10 }, untilYear ? String(untilYear) : "Extended!"),
      h("div", { display: "flex", marginTop: 14, fontFamily: "Inter", fontWeight: 500, fontSize: 26, color: "rgba(255,255,255,.85)" }, full ? `Now expires ${full}.` : "Kept on ENS for longer.")
    ),
    h("div", { position: "absolute", right: 64, bottom: 56, display: "flex" }, lockupWhite(24))
  )
}

// ------------------------------------------------------------------------------------- a name to register, a name to extend

function registerCard(name: string): Node {
  const palette = paletteFor(name)
  return shapesGround(
    palette,
    shape("quarter", 520, SUN, 180, { right: -60, bottom: -70 }),
    shape("half", 220, TEAL, 90, { right: 260, top: -110 }),
    pic("1f50d", 230, { position: "absolute", right: 110, bottom: 110, transform: "rotate(-8deg)" }),
    h(
      "div",
      { position: "absolute", left: 80, top: 80, width: 640, display: "flex", flexDirection: "column" },
      smallCaps("Register on ENS", "rgba(255,255,255,.72)", 20),
      h("div", { display: "block", marginTop: 16, fontSize: fit(name, 640, 116, 46), fontWeight: 600, lineHeight: 0.98, letterSpacing: -4, wordBreak: "break-word" }, name),
      h("div", { display: "flex", marginTop: 20, fontSize: 48, fontWeight: 600, color: SUN }, "Make it yours."),
      h("div", { display: "flex", marginTop: 34 }, pill("Register", palette[2], 30))
    ),
    h("div", { position: "absolute", left: 80, bottom: 52, display: "flex" }, lockupWhite(24))
  )
}

function renewCard(name: string, picture: string, rec: Record_): Node {
  const palette = paletteFor(name)
  const now = Date.now() / 1000
  const left = rec.expiresAt ? Math.ceil((rec.expiresAt - now) / DAY) : null
  // after it expires there's a grace period (90 days on ENSv1, 28 on ENSv2) to extend it; then anyone can register it
  const graceEnds = rec.expiresAt ? rec.expiresAt + (rec.v2 ? 28 : 90) * DAY : null
  const gone = graceEnds !== null && now > graceEnds
  const expired = left !== null && left <= 0
  const label = left === null ? "Keep it" : expired ? "It's" : "Expires in"
  const big = left === null ? "Extend it" : expired ? "Expired" : left.toLocaleString("en-US")
  const sub = left === null ? "A few taps on records.xyz." : expired ? (gone ? `On ${longDate(rec.expiresAt!)}.` : `On ${longDate(rec.expiresAt!)}. Extend it by ${longDate(graceEnds!)}.`) : `${left === 1 ? "day" : "days"} · on ${longDate(rec.expiresAt!)}`
  return shapesGround(
    palette,
    shape("half", 420, TEAL, 0, { right: -120, top: 60 }),
    shape("quarter", 300, SUN, 270, { right: 210, bottom: -110 }),
    shape("tri", 200, PINK, 90, { left: 560, top: -30 }),
    pic("23f3", 190, { position: "absolute", right: 110, top: 140, transform: "rotate(12deg)" }),
    h(
      "div",
      { position: "absolute", left: 80, top: 70, width: 720, display: "flex", flexDirection: "column" },
      h("div", { display: "flex", alignItems: "center", gap: 14 }, img(picture, { width: 64, height: 64, borderRadius: 64, objectFit: "cover", border: "3px solid #fff" }), h("div", { display: "flex", fontSize: 34, fontWeight: 600 }, name)),
      h("div", { display: "flex", marginTop: 26, fontSize: 44, fontWeight: 600, color: "rgba(255,255,255,.8)" }, label),
      h("div", { display: "flex", fontSize: big.length > 6 ? 170 : 230, fontWeight: 600, lineHeight: 0.86, letterSpacing: -10, color: expired ? PINK : SUN, marginTop: 6 }, big),
      soft(sub, 26, { marginTop: 14 }),
      h("div", { display: "flex", marginTop: 26 }, pill(gone ? "Register it" : "Extend it", palette[2], 26))
    ),
    h("div", { position: "absolute", right: 64, bottom: 52, display: "flex" }, lockupWhite(24))
  )
}

// ------------------------------------------------------------------------------------- the fixed pages

/** a page card: its colour, the title huge, what it's for, and its picture on the shapes */
function pageShapes(palette: [string, string, string], title: string, text: string, ...decor: Node[]): Node {
  return shapesGround(
    palette,
    ...decor,
    h(
      "div",
      { position: "absolute", left: 80, top: 0, width: 600, height: H, display: "flex", flexDirection: "column", justifyContent: "center" },
      lockupWhite(26),
      h("div", { display: "flex", marginTop: 34, fontSize: 84, fontWeight: 600, lineHeight: 0.98, letterSpacing: -3 }, title),
      soft(text, 28, { marginTop: 22 })
    )
  )
}

/** a name in a white pill, with the mascot as its picture */
const namePill = (name: string, color: string) => pill(name, color, 30, img(pics.wave, { width: 52, height: 57 }))

function pageCard(key: string): Node {
  const page = PAGES[key] ?? PAGES.home
  const [indigo, midnight, sunset, ocean, forest, orchid, ember] = PALETTES
  switch (key) {
    case "register":
      return pageShapes(
        orchid,
        page.title,
        page.text,
        shape("quarter", 500, SUN, 180, { right: -60, bottom: -70 }),
        shape("tri", 190, PINK, 90, { right: -10, top: -10 }),
        h(
          "div",
          { position: "absolute", left: 680, top: 230, display: "flex", alignItems: "center", gap: 14, padding: "14px 14px 14px 22px", width: 470, borderRadius: 60, background: "#fff", boxShadow: "0 18px 40px rgba(0,0,0,.18)", transform: "rotate(-4deg)" },
          pic("1f50d", 52),
          h("div", { display: "flex", flex: 1, fontSize: 32, fontWeight: 600, color: INK_DARK }, "yourname.eth"),
          h("div", { display: "flex", padding: "12px 22px", borderRadius: 40, background: orchid[0], color: "#fff", fontSize: 24, fontWeight: 600 }, "Register")
        ),
        img(pics.happy, { position: "absolute", right: 90, bottom: 40, width: 170, height: 187 })
      )
    case "renew":
      return pageShapes(sunset, page.title, page.text, shape("half", 420, TEAL, 0, { right: -120, top: 60 }), shape("quarter", 300, SUN, 270, { right: 230, bottom: -110 }), pic("23f3", 220, { position: "absolute", right: 110, top: 140, transform: "rotate(12deg)" }), pic("1f5d3", 120, { position: "absolute", right: 360, top: 70, transform: "rotate(-10deg)" }))
    case "primary":
      return pageShapes(
        ocean,
        page.title,
        page.text,
        shape("quarter", 480, SUN, 180, { right: -60, bottom: -60 }),
        shape("tri", 180, PINK, 90, { right: -10, top: -10 }),
        pic("1f310", 230, { position: "absolute", right: 150, top: 110 }),
        h("div", { position: "absolute", left: 660, bottom: 70, width: 480, display: "flex", flexWrap: "wrap", gap: 10 }, ...["Ethereum", "Base", "Optimism", "Arbitrum"].map((c) => pill(c, ocean[2], 20)))
      )
    case "stickers":
      return pageShapes(
        ember,
        page.title,
        page.text,
        shape("quarter", 520, SUN, 180, { right: -60, bottom: -70 }),
        shape("half", 200, TEAL, 90, { right: 300, top: -100 }),
        h(
          "div",
          { position: "absolute", left: 700, top: 120, width: 440, display: "flex", flexWrap: "wrap", gap: 20 },
          ...["2b50", "1f3c6", "1f48e", "1f511", "1f9e9", "1f389"].map((c, i) =>
            h("div", { display: "flex", alignItems: "center", justifyContent: "center", width: 126, height: 126, borderRadius: 28, background: "#fff", boxShadow: "0 10px 0 rgba(0,0,0,.12)", transform: `rotate(${[-6, 4, -3, 5, -4, 6][i]}deg)` }, pic(c, 86))
          )
        )
      )
    case "contract-names":
      return pageShapes(
        midnight,
        page.title,
        page.text,
        shape("half", 420, TEAL, 0, { right: -120, top: 60 }),
        shape("quarter", 280, SUN, 270, { right: 260, bottom: -100 }),
        pic("1f3d7", 220, { position: "absolute", right: 110, top: 120 }),
        h("div", { position: "absolute", left: 690, top: 420, display: "flex", transform: "rotate(-5deg)" }, pill("treasury.eth", midnight[2], 32, pic("1f3f7", 46)))
      )
    case "account":
    case "names":
      return pageShapes(
        forest,
        page.title,
        page.text,
        shape("quarter", 520, SUN, 180, { right: -60, bottom: -70 }),
        shape("tri", 190, PINK, 90, { right: -10, top: -10 }),
        h("div", { position: "absolute", left: 700, top: 130, display: "flex", flexDirection: "column", gap: 18 }, namePill("garden.eth", forest[2]), h("div", { display: "flex", marginLeft: 50 }, namePill("studio.eth", forest[2])), h("div", { display: "flex", marginLeft: 100 }, namePill("yourname.eth", forest[2])))
      )
    default:
      // home
      return pageShapes(
        indigo,
        page.title,
        page.text,
        shape("quarter", 540, SUN, 180, { right: -70, bottom: -80 }),
        shape("tri", 210, PINK, 90, { right: -10, top: -10 }),
        shape("half", 190, TEAL, 90, { right: 330, top: -100 }),
        img(pics.wave, { position: "absolute", right: 110, bottom: 70, width: 280, height: 308 })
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
    const at = backed ? claimedUntil : null
    return { tree: extendedCard(name, picture, at), settled: !claimedUntil || !!backed }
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
