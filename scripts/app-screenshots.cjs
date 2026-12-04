#!/usr/bin/env node
/**
 * The screenshots in manifest.webmanifest, which Android and desktop Chrome show in their install
 * dialog: three phone screens and one wide one, with no wallet connected, against live mainnet data.
 *
 *   npm run build && npx vite preview --port 4173 &   then   node scripts/app-screenshots.cjs
 *
 * Writes public/screenshots/*.jpg.
 */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const BASE = process.argv[2] || 'http://localhost:4173'
const OUT = path.join(__dirname, '..', 'public', 'screenshots')
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const SHOTS = [
  // name, path, viewport, phone?
  ['home', '/', { width: 390, height: 844 }, true],
  ['name', '/nick.eth', { width: 390, height: 844 }, true],
  ['extend', '/renew/nick.eth', { width: 390, height: 844 }, true],
  ['wide', '/nick.eth', { width: 1280, height: 800 }, false],
]

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  for (const [name, p, viewport, phone] of SHOTS) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, ...(phone ? { userAgent: UA } : {}) })
    await ctx.addInitScript(() => {
      localStorage.setItem('records.xyz:welcomed', '1')
      // a sticker book about half full, as someone a few visits in would have
      const book = Object.fromEntries(['explorer', 'time', 'picture', 'story', 'linked', 'primary', 'extender', 'signpost', 'launch', 'upgraded'].map((id) => [id, 1]))
      localStorage.setItem('records.xyz:stickers:guest', JSON.stringify(book))
    })
    const page = await ctx.newPage()
    const dismiss = async () => {
      for (let i = 0; i < 6; i++) {
        const yay = page.getByRole('button', { name: /Yay/ })
        if (!(await yay.count())) break
        await yay.first().click().catch(() => {})
        await page.waitForTimeout(400)
      }
    }
    // a first pass fills the saved answers and earns the stickers, so the second has no pop-ups
    for (let pass = 0; pass < 2; pass++) {
      await page.goto(BASE + p)
      await page.waitForTimeout(3000)
      await dismiss()
    }
    for (let i = 0; i < 40 && (await page.locator('.skel').count()); i++) await page.waitForTimeout(200)
    await page.waitForTimeout(1200)
    await dismiss()
    await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 })
    console.log(`${name}.jpg ${viewport.width * (phone ? 2 : 1)}x${viewport.height * (phone ? 2 : 1)}`)
    await ctx.close()
  }
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
