#!/usr/bin/env node
/**
 * Tile pictures in their tile's own hue: public/art/hue/<tint>/<code>.webp, made from the 3D pictures
 * in public/art (run `npm run art` first). Each picture keeps its shading but is recoloured in one
 * hue, a deep shade of the tile's tint, so it sits in its tile instead of fighting it.
 *
 *   node scripts/art-hue.mjs
 *
 * It finds every picture-and-tint pair a <Tile> uses (and the Dress Up steps), makes the ones
 * missing, and removes ones no tile uses any more. <Tile> falls back to the plain picture when one
 * is missing, so a new tile works straight away and looks right once this has run.
 */
import { readFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const ART = join(ROOT, "public", "art")
const OUT = join(ART, "hue")

/** the deep shade of each tile tint the picture is recoloured in (see TINTS in src/kit/Tile.tsx) */
const DEEP = { lilac: "#6a5ef0", butter: "#e09a00", mint: "#2f9e55", rose: "#e04f86", peach: "#f07b2c", ice: "#3b82f6", aqua: "#14a89c", sand: "#a8865a" }

const code = (e) => [...e.replace(/️/g, "")].map((c) => c.codePointAt(0).toString(16)).join("-")

function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
  })
}

// every art + tint pair: <Tile … art="🔍" … tint="lilac" …>, art={x ? "🗂️" : "✏️"} … tint="sand", and the { art, tint } step lists
const pairs = new Set()
for (const f of files(join(ROOT, "src"))) {
  const src = readFileSync(f, "utf8")
  for (const [tag] of src.matchAll(/<Tile\b[\s\S]*?\/>/g)) {
    const tint = tag.match(/tint="([a-z]+)"/)?.[1]
    const art = tag.match(/art=(?:"([^"]+)"|\{([^}]*)\})/)
    if (!tint || !art) continue
    const arts = art[1] ? [art[1]] : [...art[2].matchAll(/"([^"]+)"/g)].map((m) => m[1])
    arts.forEach((a) => pairs.add(`${tint} ${a}`))
  }
  for (const m of src.matchAll(/art: "([^"]+)"[^}]*?tint: "([a-z]+)"/g)) pairs.add(`${m[2]} ${m[1]}`)
}

/** the picture's shading, remapped from a dark shade of the hue (shadows) up to near white (highlights) */
async function recolour(file, hex) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const mix = (c, t) => (t < 0.55 ? c * (0.55 + t * 0.82) : c + (255 - c) * ((t - 0.55) / 0.45) * 0.85)
  for (let i = 0; i < data.length; i += 4) {
    const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255
    const t = Math.min(1, Math.max(0, (l - 0.15) / 0.8))
    data[i] = Math.min(255, mix(r, t))
    data[i + 1] = Math.min(255, mix(g, t))
    data[i + 2] = Math.min(255, mix(b, t))
  }
  return sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 100 })
}

const want = new Set()
let made = 0
for (const p of [...pairs].sort()) {
  const [tint, art] = p.split(" ")
  const from = join(ART, `${code(art)}.webp`)
  if (!DEEP[tint] || !existsSync(from)) { console.warn(`skipped ${tint} ${art}: no ${DEEP[tint] ? "picture" : "hue"}`); continue }
  const to = join(OUT, tint, `${code(art)}.webp`)
  want.add(to)
  if (existsSync(to)) continue
  mkdirSync(dirname(to), { recursive: true })
  await (await recolour(from, DEEP[tint])).toFile(to)
  made++
}
let removed = 0
if (existsSync(OUT)) for (const tint of readdirSync(OUT)) for (const f of readdirSync(join(OUT, tint))) {
  const p = join(OUT, tint, f)
  if (!want.has(p)) { rmSync(p); removed++ }
}
console.log(`${want.size} tile pictures · made ${made} · removed ${removed}`)
