#!/usr/bin/env node
// The README's pictures, light and dark: .github/readme/{banner,tour,stack}-{light,dark}.png.
// The app's screens sit in an iPhone drawn here (titanium edge, Dynamic Island, status bar, home
// indicator), from the screenshots scripts/readme-shots.cjs takes.
//
//   node scripts/readme-shots.cjs            (with the app running, see that file)
//   node --experimental-strip-types scripts/readme-images.mjs [shots-dir]
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { MARK_PARTS, MARK_SOFT, MARK_VIEWBOX, partTransform } from "../api/_lib/brand.ts"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")
const ROOT = path.resolve(import.meta.dirname, "..")
const SHOTS = path.resolve(process.argv[2] || path.join(ROOT, "node_modules/.cache/readme-shots"))
const OUT = path.join(ROOT, ".github/readme")
fs.mkdirSync(OUT, { recursive: true })

const b64 = (file) => fs.readFileSync(file).toString("base64")
const font = b64(path.join(ROOT, "public/fonts/fredoka.woff2"))
const shot = (name) => `data:image/png;base64,${b64(path.join(SHOTS, `${name}.png`))}`
const art = (code) => `data:image/webp;base64,${b64(path.join(ROOT, "public/art", `${code}.webp`))}`
const mascot = `data:image/png;base64,${b64(path.join(ROOT, "api/_assets/mascot-wave.png"))}`
const mascotHappy = `data:image/png;base64,${b64(path.join(ROOT, "api/_assets/mascot-happy.png"))}`

const THEMES = {
  light: { page: "#ffffff", card: "#fff6e8", line: "#efe3cf", ink: "#2a2550", soft: "#666283", faint: "#8f8aae", piece: "#2a2550", bowl: "#5b5bd6", accent: "#5b5bd6", tile: "#fffbf4", blobs: ["#ffe3a6", "#dcd9ff", "#cdf3d3", "#ffd3e2"], blobA: 1, box: "#ffffff", arrow: "#b9b2cc", shadow: "0 30px 60px rgba(42,37,80,.18)" },
  dark: { page: "#0d0c12", card: "#17161f", line: "#2a2838", ink: "#f4f2ff", soft: "#a9a4c7", faint: "#7c7799", piece: "#ffffff", bowl: "#7c6cf0", accent: "#a99dff", tile: "#1c1b26", blobs: ["#7c6cf0", "#2ed3c6", "#ffd23f", "#ff7eb6"], blobA: 0.16, box: "#1f1e2a", arrow: "#55516e", shadow: "0 30px 70px rgba(0,0,0,.55)" },
}

const mark = (t, size) =>
  `<svg viewBox="${MARK_VIEWBOX}" width="${size}" height="${size}" style="flex-shrink:0">${MARK_PARTS.map((p) => {
    const fill = p.fill === "#5b5bd6" ? t.bowl : t.piece
    return `<path d="${p.d}" fill="${fill}" stroke="${fill}" stroke-width="${MARK_SOFT}" stroke-linejoin="round" transform="${partTransform(p.cx, p.cy)}"/>`
  }).join("")}</svg>`
const lockup = (t, px) =>
  `<div style="display:flex;align-items:center;gap:${px * 0.28}px;font-weight:600;font-size:${px}px;letter-spacing:-.01em;color:${t.ink};line-height:1">${mark(t, px * 1.15)}<span>records<span style="color:${t.accent}">.xyz</span></span></div>`

/** an iPhone 16 Pro, `w` px wide at the screen, showing one of the app's screens */
function phone(name, w, extra = "") {
  const s = w / 390
  const icon = (d, vb, wpx) => `<svg viewBox="${vb}" width="${wpx * s}" height="${12 * s}" fill="#111"><path d="${d}"/></svg>`
  const signal = icon("M0 9h3v3H0zM5 6h3v6H5zM10 3h3v9h-3zM15 0h3v12h-3z", "0 0 18 12", 18)
  const wifi = icon("M8.5 2.2c2.6 0 5 1 6.8 2.7l1.2-1.3C14.4 1.4 11.6.2 8.5.2S2.6 1.4.5 3.6l1.2 1.3C3.5 3.2 5.9 2.2 8.5 2.2zm0 3.7c1.6 0 3.1.6 4.2 1.7l1.2-1.3C12.5 5 10.6 4.2 8.5 4.2S4.5 5 3.1 6.3l1.2 1.3C5.4 6.5 6.9 5.9 8.5 5.9zm0 3.7c.7 0 1.3.3 1.8.7L8.5 12.2 6.7 10.3c.5-.4 1.1-.7 1.8-.7z", "0 0 17 12.5", 17)
  const battery = `<svg width="${27 * s}" height="${13 * s}" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.6" fill="none" stroke="#111" stroke-opacity=".38"/><rect x="2" y="2" width="20" height="9" rx="2.2" fill="#111"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="#111" fill-opacity=".45"/></svg>`
  const edge = 4 * s
  const bezel = 10 * s
  const H = 844 * s
  const R = 55 * s
  return `<div style="position:relative;width:${w + 2 * (edge + bezel)}px;height:${H + 2 * (edge + bezel)}px;border-radius:${R + edge + bezel}px;padding:${edge}px;background:linear-gradient(140deg,#e4e1e9 0%,#9c99a4 22%,#5d5b64 50%,#a3a0aa 78%,#d8d5de 100%);${extra}">
    <i style="position:absolute;left:${-2 * s}px;top:${140 * s}px;width:${3 * s}px;height:${30 * s}px;border-radius:${2 * s}px;background:#8d8a94"></i>
    <i style="position:absolute;left:${-2 * s}px;top:${200 * s}px;width:${3 * s}px;height:${55 * s}px;border-radius:${2 * s}px;background:#8d8a94"></i>
    <i style="position:absolute;left:${-2 * s}px;top:${270 * s}px;width:${3 * s}px;height:${55 * s}px;border-radius:${2 * s}px;background:#8d8a94"></i>
    <i style="position:absolute;right:${-2 * s}px;top:${230 * s}px;width:${3 * s}px;height:${90 * s}px;border-radius:${2 * s}px;background:#8d8a94"></i>
    <div style="width:100%;height:100%;border-radius:${R + bezel}px;padding:${bezel}px;background:#050507">
      <div style="position:relative;width:${w}px;height:${H}px;border-radius:${R}px;overflow:hidden;background:#fff6e8">
        <div style="position:absolute;left:0;top:0;width:100%;height:${54 * s}px;display:flex;align-items:center;justify-content:space-between;padding:${6 * s}px ${34 * s}px 0 ${50 * s}px;box-sizing:border-box;font:600 ${17 * s}px/1 -apple-system,'Helvetica Neue',Arial,sans-serif;color:#111">
          <span>9:41</span><span style="display:flex;align-items:center;gap:${6 * s}px">${signal}${wifi}${battery}</span>
        </div>
        <i style="position:absolute;left:50%;top:${11 * s}px;width:${125 * s}px;height:${37 * s}px;margin-left:${-62.5 * s}px;border-radius:${20 * s}px;background:#000"></i>
        <img src="${shot(name)}" style="position:absolute;left:0;top:${54 * s}px;width:${w}px;height:${790 * s}px">
        <i style="position:absolute;left:50%;bottom:${8 * s}px;width:${139 * s}px;height:${5 * s}px;margin-left:${-69.5 * s}px;border-radius:${3 * s}px;background:#111;opacity:.85"></i>
      </div>
    </div>
  </div>`
}

const page = (t, w, h, body) => `<!doctype html><html><head><style>
@font-face{font-family:Fredoka;src:url(data:font/woff2;base64,${font})}
*{margin:0;box-sizing:border-box} body{background:${t.page};font-family:Fredoka,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{position:relative;width:${w}px;height:${h}px;padding:8px}
</style></head><body><div class="wrap">${body}</div></body></html>`

const blob = (t, i, l, top, size) => `<i style="position:absolute;left:${l}px;top:${top}px;width:${size}px;height:${size}px;border-radius:50%;background:${t.blobs[i]};opacity:${t.blobA}"></i>`

// ---------------------------------------------------------------- banner
const banner = (t) =>
  page(
    t,
    1216,
    520,
    `<div style="position:relative;width:100%;height:100%;border-radius:32px;background:${t.card};border:1.5px solid ${t.line};overflow:hidden">
    ${blob(t, 0, -110, -140, 360)}${blob(t, 1, 980, -60, 300)}${blob(t, 2, 560, 380, 260)}${blob(t, 3, 1100, 360, 200)}
    <div style="position:absolute;left:64px;top:56px">${lockup(t, 30)}</div>
    <div style="position:absolute;left:64px;top:140px;width:560px">
      <div style="font-size:76px;font-weight:600;line-height:.98;letter-spacing:-.02em;color:${t.ink}">Level up your<br>ENS name.</div>
      <div style="margin-top:26px;font-size:23px;font-weight:500;line-height:1.38;color:${t.soft}">Look up any name, dress up your profile, prove your wallets and keep your names, all from your phone.</div>
    </div>
    <div style="position:absolute;left:700px;top:118px;transform:rotate(-7deg);transform-origin:bottom center">${phone("home", 200, `box-shadow:${t.shadow}`)}</div>
    <div style="position:absolute;left:900px;top:64px;transform:rotate(4deg)">${phone("hub", 216, `box-shadow:${t.shadow}`)}</div>
    <img src="${mascot}" style="position:absolute;left:618px;top:350px;height:150px;filter:drop-shadow(0 12px 18px rgba(42,37,80,.18))">
    <img src="${art("2b50")}" style="position:absolute;left:1132px;top:44px;width:46px;transform:rotate(14deg)">
    <img src="${art("2728")}" style="position:absolute;left:668px;top:84px;width:38px">
  </div>`
  )

// ---------------------------------------------------------------- tour
const STEPS = [
  ["hub", "Look up any name", "Its profile, wallets, website and history."],
  ["profile", "Make it yours", "Picture, bio and links, in one transaction."],
  ["renew", "Keep it", "Register or extend, by years or by budget."],
  ["stickers", "Level up", "Quests and stickers along the way."],
]
const tour = (t) =>
  page(
    t,
    1216,
    600,
    `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;height:100%">
    ${STEPS.map(
      ([name, title, line], i) => `<div style="position:relative;border-radius:28px;background:${t.card};border:1.5px solid ${t.line};overflow:hidden">
        ${blob(t, i, 150, -70, 190)}
        <div style="position:absolute;left:50%;top:34px;transform:translateX(-50%)">${phone(name, 196, `box-shadow:${t.shadow}`)}</div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:150px;padding:22px 24px 0;background:${t.card};border-top:1.5px solid ${t.line}">
          <div style="display:flex;align-items:center;gap:12px"><span style="display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:${t.accent};color:${t.card};font-size:19px;font-weight:600">${i + 1}</span><span style="font-size:24px;font-weight:600;color:${t.ink};letter-spacing:-.01em;white-space:nowrap">${title}</span></div>
          <div style="margin-top:12px;font-size:18px;font-weight:500;line-height:1.35;color:${t.soft}">${line}</div>
        </div>
      </div>`
    ).join("")}
  </div>`
  )

// ---------------------------------------------------------------- stack (how it fits together)
const box = (t, x, y, w, h, icon, title, line) =>
  `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;display:flex;align-items:center;gap:18px;padding:0 22px;border-radius:24px;background:${t.box};border:1.5px solid ${t.line}">
    <img src="${art(icon)}" style="width:50px;height:50px;flex-shrink:0">
    <div style="min-width:0"><div style="font-size:24px;font-weight:600;color:${t.ink};letter-spacing:-.01em;white-space:nowrap">${title}</div><div style="margin-top:6px;font-size:18px;font-weight:500;line-height:1.3;color:${t.soft};white-space:nowrap">${line}</div></div>
  </div>`
const stack = (t) => {
  const A = t.arrow
  const line = (d, dashed) => `<path d="${d}" fill="none" stroke="${A}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"${dashed ? ' stroke-dasharray="2 9"' : ""}/>`
  const head = (x, y) => `<path d="M${x - 11} ${y - 9} L${x} ${y} L${x - 11} ${y + 9}" fill="none" stroke="${A}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
  const down = (x, y) => `<path d="M${x - 9} ${y - 11} L${x} ${y} L${x + 9} ${y - 11}" fill="none" stroke="${A}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
  const label = (x, y, text, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="ui-monospace,Menlo,monospace" font-size="16" fill="${t.faint}">${text}</text>`
  // columns: the app 30-320, indexers and wallet 410-745, the chains 815-1172
  return page(
    t,
    1216,
    500,
    `<div style="position:relative;width:100%;height:100%;border-radius:32px;background:${t.card};border:1.5px solid ${t.line};overflow:hidden">
    <svg width="1200" height="484" style="position:absolute;left:0;top:0">
      ${line("M175 190 V62 H993 V102", true)}${down(993, 102)}
      ${label(584, 48, "live reads, through the Universal Resolver")}
      ${line("M320 250 H338 V160 H408")}${head(408, 160)}${label(374, 148, "reads")}
      ${line("M338 250 V352 H408")}${head(408, 352)}${label(374, 340, "writes")}
      ${line("M745 352 H780 V176 H813")}${head(813, 176)}
      ${line("M780 352 V380 H813")}${head(813, 380)}
    </svg>
    ${box(t, 30, 190, 290, 120, "1f4f1", "The app", "In your browser.<br>No server between.")}
    ${box(t, 410, 100, 335, 120, "1f5c2", "Indexers", "BigName, with Goldsky<br>as a backup.")}
    ${box(t, 410, 292, 335, 120, "1f45b", "Your wallet", "Browser or WalletConnect.<br>Signs every change.")}
    ${box(t, 815, 104, 357, 144, "1f310", "Ethereum", "ENSv2 registry, registrar<br>and resolvers.")}
    ${box(t, 815, 308, 357, 144, "1fa90", "Base, OP, Arbitrum", "Primary names on each<br>chain, and Basenames.")}
  </div>`
  )
}

const browser = await chromium.launch()
for (const [name, make, w, h] of [
  ["banner", banner, 1216, 520],
  ["tour", tour, 1216, 600],
  ["stack", stack, 1216, 500],
]) {
  for (const theme of ["light", "dark"]) {
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
    await p.setContent(make(THEMES[theme]))
    await p.waitForTimeout(400)
    await p.screenshot({ path: path.join(OUT, `${name}-${theme}.png`), omitBackground: false })
    await p.close()
  }
}
await browser.close()
console.log(`pictures in ${path.relative(ROOT, OUT)}`)
