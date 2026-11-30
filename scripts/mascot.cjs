#!/usr/bin/env node
/**
 * Renders the mascot (src/kit/Mascot.tsx) to a transparent PNG and draws the app icons around it.
 *   npm run build && npx vite preview --port 4173 &   then   npm run icons
 */
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const os = require('node:os')
const path = require('node:path')

;(async () => {
  const base = process.argv[2] || 'http://localhost:4173'
  const out = path.join(os.tmpdir(), 'records-mascot.png')
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 })
  await page.goto(`${base}/?mascot-art=idle`, { waitUntil: 'networkidle' })
  await page.locator('#mascot-art svg').screenshot({ path: out, omitBackground: true })
  await browser.close()
  execFileSync('python3', [path.join(__dirname, 'icons.py'), out], { stdio: 'inherit' })
})().catch((e) => { console.error(e); process.exit(1) })
