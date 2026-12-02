// The X (Twitter) avatar and cover: public/brand/x-avatar.png (800x800), x-cover.png (1500x500) and x-cover@2x.png.
// Needs a large transparent mascot (render /?mascot-art=wave at 4x, as scripts/mascot.cjs does):
//   node --experimental-strip-types scripts/x-brand.mjs path/to/mascot-hi.png
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { MARK_PARTS, MARK_SOFT, MARK_VIEWBOX, partTransform } from '../api/_lib/brand.ts'
const ROOT = path.resolve(import.meta.dirname, '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const OUT = path.join(ROOT, 'public/brand') + '/'
const INK_ON_BLACK = '#ffffff', BOWL_ON_BLACK = '#7c6cf0'
// the mark in white with its purple bowl, for black
const mark = (w) => `<svg viewBox="${MARK_VIEWBOX}" width="${w}" height="${w}" xmlns="http://www.w3.org/2000/svg">${MARK_PARTS.map((p) => { const fill = p.fill === '#5b5bd6' ? BOWL_ON_BLACK : INK_ON_BLACK; return `<path d="${p.d}" fill="${fill}" stroke="${fill}" stroke-width="${MARK_SOFT}" stroke-linejoin="round" transform="${partTransform(p.cx, p.cy)}"/>` }).join('')}</svg>`
const font = fs.readFileSync(path.join(ROOT, 'public/fonts/fredoka.woff2')).toString('base64')
const mascot = fs.readFileSync(process.argv[2] ?? 'mascot-hi.png').toString('base64')
const base = `<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})} *{margin:0;box-sizing:border-box} body{background:#000;font-family:F}</style>`

// avatar: X crops to a circle, so the mark sits well inside it
const avatar = `${base}<div style="width:400px;height:400px;background:#000;display:grid;place-items:center">${mark(224)}</div>`

// cover, 1500 x 500: the avatar already shows the mark and X shows the name, so the cover doesn't
// repeat them. The mark's own pieces (quarter circles, triangles, the bowl) make a quilt on the
// right, dark with a few bright pieces, fading out before the words; the tagline sits top left, clear
// of the profile picture X lays over the lower left; the mascot peeks up out of the quilt.
// the mark's four pieces, as tiles: a quarter circle, a triangle, a half disc (the bowl), turned any way
const C = 125
const shapes = {
  quarter: (r) => [`M0 0H1V1A1 1 0 0 1 0 0Z`, r], // corner at top-right... rotated per r
  tri: (r) => [`M0 0H1L0 1Z`, r],
  bowl: (r) => [`M0 0H0.5A0.5 0.5 0 0 1 0.5 1H0Z`, r],
  dot: (r) => [`M0.5 0.08A0.42 0.42 0 1 1 0.5 0.92A0.42 0.42 0 1 1 0.5 0.08Z`, r],
}
// a seeded random, so the quilt is the same every time
let s = 7
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
const DARK = ['#17161f', '#1c1b28', '#22213a', '#141320']
const ACCENT = { purple: '#7c6cf0', white: '#f4f2ff', butter: '#ffd23f', mint: '#2ed3c6', rose: '#ff7eb6' }
// where the bright pieces go (col,row): placed by hand, so they balance
const accents = { '6,0': ['bowl', 1, 'purple'], '9,1': ['quarter', 2, 'white'], '11,0': ['tri', 0, 'rose'], '7,2': ['tri', 3, 'butter'], '10,3': ['bowl', 3, 'mint'], '5,3': ['quarter', 1, 'purple'], '11,2': ['dot', 0, 'butter'], '8,1': ['dot', 0, 'purple'] }
let tiles = ''
for (let row = 0; row < 4; row++) for (let col = 3; col < 12; col++) {
  const x = col * C, y = row * C
  const a = accents[`${col},${row}`]
  const kind = a ? a[0] : ['quarter', 'tri', 'bowl', 'quarter', 'tri', 'dot', 'none'][Math.floor(rnd() * 7)]
  const rot = a ? a[1] : Math.floor(rnd() * 4)
  const fill = a ? ACCENT[a[2]] : DARK[Math.floor(rnd() * DARK.length)]
  if (kind === 'none') continue
  const [d] = shapes[kind](rot)
  // inset each tile a little, like the gaps in the mark
  tiles += `<g transform="translate(${x + C / 2} ${y + C / 2}) rotate(${rot * 90}) translate(${-C / 2 + 6} ${-C / 2 + 6}) scale(${C - 12})"><path d="${d}" fill="${fill}"/></g>`
}

const cover = `<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})} *{margin:0} body{background:#0b0a10}</style>
<div style="position:relative;width:1500px;height:500px;overflow:hidden;background:radial-gradient(120% 140% at 85% 20%, #1a1830 0%, #0b0a10 55%);font-family:F">
  <svg width="1500" height="500" style="position:absolute;inset:0;-webkit-mask-image:linear-gradient(90deg,transparent 470px,#000 880px);mask-image:linear-gradient(90deg,transparent 470px,#000 880px)">${tiles}</svg>
  <img src="data:image/png;base64,${mascot}" style="position:absolute;left:1010px;top:318px;height:250px;filter:drop-shadow(0 -6px 30px rgba(124,108,240,.35))">
  <div style="position:absolute;left:96px;top:92px;width:640px">
    <div style="color:#f4f2ff;font-weight:600;font-size:78px;line-height:1.02;letter-spacing:-1.2px">Level up<br>your <span style="color:#a99dff">ENS</span> name.</div>
    <div style="margin-top:22px;color:#8f8aae;font-size:27px;font-weight:500;letter-spacing:.1px">Profile · wallets · primary name · renewals</div>
  </div>
</div>`
const b = await chromium.launch()
for (const [file, html, w, h, scale] of [['x-avatar.png', avatar, 400, 400, 2], ['x-cover.png', cover, 1500, 500, 1], ['x-cover@2x.png', cover, 1500, 500, 2]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale })
  await p.setContent(html); await p.waitForTimeout(300)
  await p.screenshot({ path: OUT + file, clip: { x: 0, y: 0, width: w, height: h } })
  await p.close()
}
await b.close()
console.log('ok')
