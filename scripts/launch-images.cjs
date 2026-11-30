#!/usr/bin/env node
/**
 * iOS launch images (apple-touch-startup-image): the app's own splash, still, captured at every
 * iPhone and iPad size, so opening the installed app shows the same welcome the app then draws.
 * Android builds its launch screen from manifest.webmanifest instead.
 *
 *   npm run build && npx vite preview --port 4173 &   then   node scripts/launch-images.cjs
 *
 * Writes public/splash/*.png and prints the <link> tags for index.html.
 */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

// CSS width × height, device pixel ratio
const DEVICES = [
  [440, 956, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3],
  [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2], [320, 568, 2],
  [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2], [768, 1024, 2], [744, 1133, 2],
]
const base = process.argv[2] || 'http://localhost:4173'
const out = path.join(__dirname, '..', 'public', 'splash')

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch()
  const links = []
  for (const [w, h, dpr] of DEVICES) {
    // phones have no scrollbar gutter; emulate one so the capture is edge to edge
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    await page.goto(`${base}/?launch-image`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const file = `launch-${w * dpr}x${h * dpr}.png`
    await page.screenshot({ path: path.join(out, file) })
    await ctx.close()
    links.push(`<link rel="apple-touch-startup-image" href="/splash/${file}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`)
  }
  await browser.close()
  console.log(links.join('\n'))
})().catch((e) => { console.error(e); process.exit(1) })
