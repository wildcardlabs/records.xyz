#!/usr/bin/env node
/**
 * The app and site icons: the R (api/_lib/brand.ts) in white with its sun-yellow bowl, on the dark
 * stage the opening film and the phone launch images start on, so tapping the icon flows into them.
 *
 *   npm run icons
 *
 * Writes public/icons/* (192, 512, maskable 512, apple-touch 180, favicon 64) and public/favicon.svg.
 * Then `npm run launch-images` if the stage changed. Needs Playwright.
 */
import { createRequire } from "node:module"
import { writeFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { MARK_PARTS, MARK_SOFT, partTransform } from "../api/_lib/brand.ts"

// Playwright as the other scripts load it (it may be installed globally rather than in the project)
const { chromium } = createRequire(import.meta.url)("playwright")

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const FILL = ["#ffffff", "#ffd23f", "#ffffff", "#ffffff"]
// the stage: the same gradient as .film-stage in src/index.css
const STOPS = [["0%", "#3a3474"], ["48%", "#221d4d"], ["100%", "#15122f"]]

/**
 * One icon as SVG, on a 100-unit square. `mark` is the R's width as a share of the side; `radius` rounds
 * the tile (0 for a full square, which the phone masks itself).
 */
function iconSvg({ mark, radius }) {
  const side = 100
  const m = side * mark
  // the mark's grid is 32 units wide; its pieces reach a little past it (soft corners), so centre on 16
  const scale = m / 32
  const at = (side - m) / 2
  const stops = STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")
  const parts = MARK_PARTS.map(
    (p, i) => `<path d="${p.d}" fill="${FILL[i]}" stroke="${FILL[i]}" stroke-width="${MARK_SOFT}" stroke-linejoin="round" transform="${partTransform(p.cx, p.cy)}"/>`
  ).join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}">
  <title>records.xyz</title>
  <defs><radialGradient id="stage" cx="50%" cy="42%" r="75%">${stops}</radialGradient></defs>
  <rect width="${side}" height="${side}" rx="${side * radius}" fill="url(#stage)"/>
  <g transform="translate(${at} ${at}) scale(${scale})">${parts}</g>
</svg>`
}

const ICONS = [
  // purpose "any": a rounded tile, as browsers and launchers show it
  { file: "icons/icon-512.png", size: 512, mark: 0.54, radius: 0.23 },
  { file: "icons/icon-192.png", size: 192, mark: 0.54, radius: 0.23 },
  // maskable: full bleed, the R inside the middle 80% circle Android may crop to
  { file: "icons/maskable-512.png", size: 512, mark: 0.42, radius: 0 },
  // iOS rounds the square itself and doesn't do transparency
  { file: "icons/apple-touch-icon.png", size: 180, mark: 0.52, radius: 0 },
  // the browser tab: a bigger R, so it reads at 16-32px
  { file: "icons/favicon-64.png", size: 64, mark: 0.66, radius: 0.22 },
]

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
mkdirSync(join(ROOT, "public", "icons"), { recursive: true })
for (const { file, size, mark, radius } of ICONS) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${iconSvg({ mark, radius })}`)
  await page.locator("svg").screenshot({ path: join(ROOT, "public", file), omitBackground: radius > 0 })
}
await browser.close()
// the tab icon as SVG too: sharp at any size
writeFileSync(join(ROOT, "public", "favicon.svg"), iconSvg({ mark: 0.66, radius: 0.22 }) + "\n")
console.log(`drew ${ICONS.length} icons and favicon.svg`)
