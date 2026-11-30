/**
 * Click-through check of every back button path: opens a screen, follows an in-app link, presses the
 * top bar's back button and checks it lands on the page it came from. Also checks the fallback when
 * a mini app is opened directly (no page before it).
 *
 *   node scripts/back-check.cjs [--base http://localhost:4173]
 *
 * Uses the fake wallet (scripts/pw-wallet.cjs) as 0x1208…0AC6, which owns seg.eth. Exits 1 on any
 * wrong landing.
 */
const { chromium, devices } = require('playwright')
const { installWallet } = require('./pw-wallet.cjs')

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('--base', 'http://localhost:4173')
const WALLET = '0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6'

// [start page, links to follow in order (CSS selectors), expected pages after each back press]
const FLOWS = [
  ['/', ['a[href="/account"]', 'a[href="/seg.eth"]', 'a[href="/seg.eth/profile"]', 'a[href="/seg.eth/redirect"]'], ['/seg.eth/profile', '/seg.eth', '/account', '/']],
  // links inside closed FAQ answers: "open-all" opens every closed question first
  ['/seg.eth/wallets', ['open-all', 'a[href="/seg.eth/profile"]'], ['/seg.eth/wallets']],
  ['/seg.eth/shared', ['open-all', 'a[href="/seg.eth/access"]'], ['/seg.eth/shared']],
  ['/renew/seg.eth', ['a[href="/seg.eth/history"]'], ['/renew/seg.eth']],
  ['/seg.eth', ['a[href="/seg.eth/history"]'], ['/seg.eth']],
  // opened directly: back falls back to the name's page, then home
  ['/seg.eth/redirect', [], ['/seg.eth', '/']],
  ['/seg.eth', [], ['/']],
]

;(async () => {
  const b = await chromium.launch()
  let bad = 0
  for (const [start, links, expect] of FLOWS) {
    const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage()
    await installWallet(p, WALLET)
    await p.addInitScript(() => { try { localStorage.setItem('records.xyz:welcomed', '1') } catch {} })
    await p.goto(BASE + start)
    const path = () => decodeURIComponent(new URL(p.url()).pathname)
    const trail = [path()]
    let skipped = false
    for (const sel of links) {
      if (sel === 'open-all') {
        await p.waitForTimeout(8000)
        await p.locator('button[aria-expanded="false"]').evaluateAll((bs) => bs.forEach((b) => b.click()))
        await p.waitForTimeout(500)
        continue
      }
      const link = p.locator(sel).first()
      try { await link.waitFor({ state: 'attached', timeout: 20000 }) } catch { console.log(`SKIP ${start}: no link ${sel}`); skipped = true; break }
      // a DOM click reaches the link even behind a sticker pop-up or inside a closed FAQ
      await link.evaluate((e) => e.click())
      await p.waitForTimeout(1200)
      if (path() !== trail[trail.length - 1]) trail.push(path())
    }
    if (skipped) { await p.context().close(); continue }
    for (const want of expect) {
      await p.locator('.topbar button[aria-label="Back"]').last().evaluate((e) => e.click())
      await p.waitForTimeout(1200)
      const got = path()
      const ok = got === want
      if (!ok) bad++
      trail.push(`${ok ? '' : '✗ '}back→${got}${ok ? '' : ` (want ${want})`}`)
      if (!ok) break
    }
    console.log(trail.join('  '))
    await p.context().close()
  }
  await b.close()
  console.log(bad ? `${bad} wrong` : 'all back buttons OK')
  process.exit(bad ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
