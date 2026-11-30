#!/usr/bin/env node
/**
 * Screenshot a page of the running app (vite preview or dev) with Playwright, optionally with a
 * connected fake wallet. Prints page errors and the visible text so a check can be read, not just seen.
 *
 *   node scripts/shot.cjs /vitalik.eth out.png [--wallet 0x…] [--w 390] [--h 844] [--full]
 *                         [--wait 4000] [--base http://localhost:4173] [--scale 1] [--click "text=profile"]...
 *
 * --click can repeat; each is a Playwright selector clicked in order (with a short wait after each).
 */
const { chromium } = require('playwright')
const { installWallet } = require('./pw-wallet.cjs')

const args = process.argv.slice(2)
const path = args[0] || '/'
const out = args[1] || 'shot.png'
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d }
const flag = (k) => args.includes(`--${k}`)
const clicks = args.flatMap((a, i) => (a === '--click' ? [args[i + 1]] : []))

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: +opt('w', 390), height: +opt('h', 844) }, deviceScaleFactor: +opt('scale', 1), isMobile: +opt('w', 390) < 700, hasTouch: +opt('w', 390) < 700 })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|404/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 200)) })
  if (opt('wallet')) await installWallet(page, opt('wallet'))
  await page.goto(opt('base', 'http://localhost:4173') + path, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(+opt('wait', 4000))
  for (const c of clicks) {
    await page.locator(c).first().click({ timeout: 8000 }).catch((e) => console.log('CLICK FAILED', c, e.message.split('\n')[0]))
    await page.waitForTimeout(1500)
  }
  await page.screenshot({ path: out, fullPage: flag('full') })
  const text = (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 1500)
  console.log('TEXT:', text)
  const sent = await page.evaluate(() => window.__sent || [])
  if (sent.length) console.log('WALLET:', JSON.stringify(sent).slice(0, 1200))
  await browser.close()
})().catch((e) => { console.error(e); process.exit(1) })
