// The X (Twitter) avatar and cover: public/brand/x-avatar.png (800x800), x-cover.png (1500x500) and x-cover@2x.png.
// Needs a large transparent mascot (render /?mascot-art=wave at 4x, as scripts/mascot.cjs does):
//   node --experimental-strip-types scripts/x-brand.mjs path/to/mascot-hi.png
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { MARK_PARTS, MARK_SOFT, MARK_VIEWBOX, partTransform } from '/home/user/records.xyz/api/_lib/brand.ts'
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')
const OUT = '/home/user/records.xyz/public/brand/'
const INK_ON_BLACK = '#ffffff', BOWL_ON_BLACK = '#7c6cf0'
// the mark in white with its purple bowl, for black
const mark = (w) => `<svg viewBox="${MARK_VIEWBOX}" width="${w}" height="${w}" xmlns="http://www.w3.org/2000/svg">${MARK_PARTS.map((p) => { const fill = p.fill === '#5b5bd6' ? BOWL_ON_BLACK : INK_ON_BLACK; return `<path d="${p.d}" fill="${fill}" stroke="${fill}" stroke-width="${MARK_SOFT}" stroke-linejoin="round" transform="${partTransform(p.cx, p.cy)}"/>` }).join('')}</svg>`
const font = fs.readFileSync('/home/user/records.xyz/public/fonts/fredoka.woff2').toString('base64')
const mascot = fs.readFileSync(process.argv[2] ?? 'mascot-hi.png').toString('base64')
const base = `<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})} *{margin:0;box-sizing:border-box} body{background:#000;font-family:F}</style>`

// avatar: X crops to a circle, so the mark sits well inside it
const avatar = `${base}<div style="width:400px;height:400px;background:#000;display:grid;place-items:center">${mark(224)}</div>`

// cover, 1500 x 500: X lays the profile picture over the lower left and phones trim the top and
// bottom, so the words sit in the middle band and the mascot on the right
const blob = (l, t, s, c, o) => `<i style="position:absolute;left:${l}px;top:${t}px;width:${s}px;height:${s}px;border-radius:50%;background:${c};opacity:${o}"></i>`
const cover = `${base}<div style="position:relative;width:1500px;height:500px;background:#000;overflow:hidden">
  ${blob(1060, -170, 520, '#7c6cf0', 0.28)}${blob(1270, 300, 360, '#ffd23f', 0.22)}${blob(-160, 330, 380, '#2ed3c6', 0.16)}${blob(560, -260, 380, '#ff7eb6', 0.12)}
  <div style="position:absolute;left:330px;top:0;height:500px;display:flex;flex-direction:column;justify-content:center;gap:22px">
    <div style="display:flex;align-items:center;gap:26px;color:#fff;font-weight:600;font-size:96px;letter-spacing:-1px;line-height:1">${mark(110)}<span>records<span style="color:${BOWL_ON_BLACK}">.xyz</span></span></div>
    <div style="color:#c9c5e3;font-size:44px;font-weight:500;padding-left:4px">Level up your ENS name.</div>
  </div>
  <img src="data:image/png;base64,${mascot}" style="position:absolute;right:170px;top:105px;height:290px">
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
