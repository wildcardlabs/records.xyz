/**
 * Layout regression check between two builds: loads every screen in each, as the owner wallet and
 * disconnected, on a phone and a small phone, and compares how many cards, tiles, rows and heroes
 * each screen has. Also reports anything wider than the screen and page errors.
 *
 *   node scripts/ui-check.cjs --old http://localhost:4192 --new http://localhost:4191
 *   node scripts/ui-check.cjs --new http://localhost:4191           (overflow and errors only)
 *
 * A changed count isn't always a bug (a deleted repeat line is fine), but every one must be explained.
 */
const { chromium, devices } = require('playwright')
const { installWallet } = require('./pw-wallet.cjs')

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const OLD = arg('--old', null)
const NEW = arg('--new', 'http://localhost:4173')
const WALLET = '0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6'
const ROUTES = ['/', '/account', '/stickers', '/seg.eth', '/seg.eth/profile', '/seg.eth/wallets', '/seg.eth/access', '/seg.eth/shared', '/seg.eth/history', '/seg.eth/redirect', '/safari.eth', '/vitalik.eth', '/vitalik.eth/wallets', '/vitalik.eth/redirect', '/renew', '/renew/seg.eth', '/renew/safari.eth', '/primary', '/contract-names', '/not-a-page/x']
const DEVICES = [['390', devices['iPhone 13']], ['320', devices['iPhone SE']]]
const STATES = ['owner', 'off']
const PARTS = { card: '.card', tile: '.tile', row: '.row', hero: '.hero' }

async function measure(base) {
  const b = await chromium.launch()
  const out = {}
  for (const [w, dev] of DEVICES) {
    for (const state of STATES) {
      const ctx = await b.newContext({ ...dev })
      const p = await ctx.newPage()
      if (state === 'owner') await installWallet(p, WALLET)
      await p.addInitScript(() => { try { localStorage.setItem('records.xyz:welcomed', '1') } catch {} })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
      for (const r of ROUTES) {
        errors.length = 0
        await p.goto(base + r)
        await p.waitForTimeout(9000)
        await p.evaluate(() => document.querySelectorAll('button').forEach((x) => { if (x.textContent?.trim() === 'Yay!') x.click() }))
        await p.waitForTimeout(600)
        const m = await p.evaluate((parts) => {
          const vw = window.innerWidth
          const counts = Object.fromEntries(Object.entries(parts).map(([k, sel]) => [k, document.querySelectorAll(sel).length]))
          // anything visible sticking out past the right edge (ignoring side-scroll rows, which scroll on purpose)
          const wide = [...document.querySelectorAll('main *')].filter((e) => {
            const b = e.getBoundingClientRect()
            if (b.width === 0 || b.right <= vw + 1) return false
            // decorative shapes (empty, absolutely placed) are clipped on purpose
            if (!e.textContent?.trim() && getComputedStyle(e).position === 'absolute') return false
            for (let a = e.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return false }
            return true
          }).slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 2).join('.')} "${(e.textContent || '').trim().slice(0, 30)}"`)
          return { counts, wide, scroll: document.documentElement.scrollWidth > vw + 1 }
        }, PARTS)
        out[`${w} ${state} ${r}`] = { ...m, errors: [...errors] }
      }
      await ctx.close()
    }
  }
  await b.close()
  return out
}

;(async () => {
  const [a, n] = await Promise.all([OLD ? measure(OLD) : Promise.resolve(null), measure(NEW)])
  let flags = 0
  for (const [k, v] of Object.entries(n)) {
    const notes = []
    if (v.scroll) notes.push('page scrolls sideways')
    if (v.wide.length) notes.push(`too wide: ${v.wide.join(', ')}`)
    if (v.errors.length) notes.push(`errors: ${v.errors.join(' | ')}`)
    if (a?.[k]) for (const part of Object.keys(v.counts)) if (a[k].counts[part] !== v.counts[part]) notes.push(`${part} ${a[k].counts[part]} → ${v.counts[part]}`)
    if (notes.length) { flags++; console.log(`${k}: ${notes.join('; ')}`) }
  }
  console.log(flags ? `${flags} screens to look at` : 'no layout changes, overflow or errors')
})().catch((e) => { console.error(e); process.exit(1) })
