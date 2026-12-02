#!/usr/bin/env node
/**
 * Phone screenshots of the app for the README (scripts/readme-images.mjs puts them in iPhones).
 * Taken at the screen size an iPhone gives a web app under its status bar, with no wallet connected:
 * what anyone sees looking up a public name, against live mainnet data.
 *
 *   npm run build && npx vite preview --port 4173 &
 *   node scripts/readme-shots.cjs [out-dir]        (default: node_modules/.cache/readme-shots)
 */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const BASE = process.env.BASE || 'http://localhost:4173'
const OUT = path.resolve(process.argv[2] || 'node_modules/.cache/readme-shots')
// screen 390 x 844, less the 54 px status bar the frame draws
const VIEW = { width: 390, height: 790 }
const PAGES = [
  ['home', '/'],
  ['hub', '/nick.eth'],
  ['profile', '/nick.eth/profile'],
  ['renew', '/renew/nick.eth'],
  ['register', '/register/levelupyourname.eth'],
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
    // a sticker book about half full, so the Level up phone shows what collecting looks like
    const book = Object.fromEntries(['explorer', 'time', 'picture', 'story', 'linked', 'primary', 'extender', 'signpost', 'launch', 'upgraded'].map((id) => [id, 1]))
    if (!localStorage.getItem('records.xyz:stickers:guest')) localStorage.setItem('records.xyz:stickers:guest', JSON.stringify(book))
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
    // the history shot leads with the ENSv2 upgrade: say so if a newer moment has taken its place
    if (name === 'history') {
      const first = await page.locator('main').innerText()
      const at = (t) => first.indexOf(t)
      if (at('Upgraded to ENSv2') < 0 || ['Reserved on ENSv2', 'Updated', 'Renewed', 'Extended'].some((t) => at(t) >= 0 && at(t) < at('Upgraded to ENSv2')))
        throw new Error('history: "Upgraded to ENSv2" is no longer the top moment; pick a name where it is')
    }
    await page.screenshot({ path: path.join(OUT, `${name}.png`) })
  }
  await browser.close()
  console.log(`shots in ${OUT}`)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
