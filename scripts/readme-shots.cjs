#!/usr/bin/env node
/**
 * Phone screenshots of the app for the README (scripts/readme-images.mjs puts them in iPhones).
 * Taken at the screen size an iPhone gives a web app under its status bar, connected as nick.eth's
 * wallet (read-only: a stand-in wallet that signs nothing), against live mainnet data.
 *
 *   npm run build && npx vite preview --port 4173 &
 *   node scripts/readme-shots.cjs [out-dir]        (default: node_modules/.cache/readme-shots)
 */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const { installWallet } = require('./pw-wallet.cjs')

const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = path.resolve(process.argv[2] || 'node_modules/.cache/readme-shots')
const WALLET = '0xb8c2C29ee19D8307cb7255e1Cd9CbDE883A267d5' // nick.eth
// screen 390 x 844, less the 54 px status bar the frame draws
const VIEW = { width: 390, height: 790 }
const PAGES = [
  ['home', '/'],
  ['hub', '/nick.eth'],
  ['profile', '/nick.eth/profile'],
  ['renew', '/renew/nick.eth'],
  ['register', '/register/levelupyourname.eth'],
  ['primary', '/primary'],
  ['history', '/nick.eth/history'],
  ['stickers', '/stickers'],
]

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const ctx = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })
  await ctx.addInitScript(() => {
    localStorage.setItem('records.xyz:welcomed', '1')
    localStorage.setItem('records.xyz:onboarded', '1')
  })
  const page = await ctx.newPage()
  await installWallet(page, WALLET)
  const dismiss = async () => {
    for (let i = 0; i < 6; i++) {
      const yay = page.getByRole('button', { name: /Yay/ })
      if (!(await yay.count())) break
      await yay.first().click().catch(() => {})
      await page.waitForTimeout(400)
    }
  }
  // a first pass earns the stickers (and their pop-ups) and fills the saved answers
  for (const [, p] of PAGES) {
    await page.goto(BASE + p)
    await page.waitForTimeout(3500)
    await dismiss()
  }
  for (const [name, p] of PAGES) {
    await page.goto(BASE + p)
    await page.waitForTimeout(2500)
    await dismiss()
    for (let i = 0; i < 40 && (await page.locator('.skel').count()); i++) await page.waitForTimeout(200)
    await page.waitForTimeout(1200)
    await dismiss()
    await page.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await browser.close()
  console.log(`shots in ${OUT}`)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
