/**
 * What each page says about itself to search engines and to link previews (X, iMessage, Slack,
 * Discord, Telegram…). The app is a single page, so the server puts these into index.html's head
 * for each address (api/page.ts), and the app sets the same title as you move around (src/shell).
 *
 * No imports: the app and the server functions both use this file.
 */

export const SITE = "https://records.xyz"
export const SITE_NAME = "records.xyz"
export const TAGLINE = "Level up your ENS name."
export const HOME_DESCRIPTION =
  "Look up any ENS name, edit your profile, prove your wallets, set your primary name, and register or extend names."

export type Meta = {
  title: string
  description: string
  /** the share image, as a path on this site (made absolute by the caller) */
  image: string
  /** the page's own address; undefined for pages that shouldn't be indexed */
  canonical?: string
  /** keep out of search results (wallet-specific pages, not-found pages) */
  noindex?: boolean
}

const og = (q: Record<string, string>) => `/api/og?${new URLSearchParams(q)}`

/** a name in the address, as people type it: has a dot, no spaces, not too long */
const looksLikeName = (s: string) => /^[^\s/?#]{1,255}\.[^\s/?#.]+$/u.test(s) && !s.startsWith(".")
const isAddress = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s)
const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

const titled = (t: string) => `${t} · ${SITE_NAME}`

/** the fixed pages: what each is called and what it does */
const PAGES: Record<string, { title: string; description: string; noindex?: boolean }> = {
  register: { title: "Register an ENS name", description: "Search for an available ENS name and register it." },
  renew: { title: "Extend your ENS names", description: "Extend one or more ENS names, by budget or by length of time." },
  primary: { title: "Set your primary name", description: "Choose the name apps show for your wallet, on every chain." },
  "contract-names": { title: "Name your contracts", description: "Give your smart contracts ENS names." },
  stickers: { title: "Sticker book", description: "Earn stickers as you use records.xyz." },
  account: { title: "Your names", description: "The ENS names your wallet holds.", noindex: true },
  names: { title: "Your names", description: "The ENS names your wallet holds.", noindex: true },
}

/** the name's own pages, and what each is about */
const NAME_PAGES: Record<string, (n: string) => { title: string; description: string }> = {
  "": (n) => ({ title: n, description: `The profile, wallets, website and history of ${n}.` }),
  profile: (n) => ({ title: `${n} profile`, description: `The picture, bio and links on ${n}.` }),
  wallets: (n) => ({ title: `${n} wallets`, description: `The wallet addresses ${n} uses on each chain.` }),
  history: (n) => ({ title: `${n} history`, description: `Everything that has happened to ${n} since it was registered.` }),
  access: (n) => ({ title: `${n} access`, description: `Who can manage ${n}.` }),
  shared: (n) => ({ title: `${n} shared profile`, description: `The names that show the same profile as ${n}.` }),
  redirect: (n) => ({ title: `${n} redirect`, description: `The web address ${n} redirects to.` }),
  upgrade: (n) => ({ title: `Upgrade ${n} to ENSv2`, description: `Move ${n} to ENSv2.` }),
}

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * `search` carries what a share link adds to a name's page: `?share=registered`, or
 * `?share=extended&until=<unix seconds>` (see shareLink). The page is the same; its card celebrates.
 */
export function metaFor(pathname: string, search = ""): Meta {
  const parts = pathname.split("/").filter(Boolean).map(safeDecode)
  const home: Meta = {
    title: `${SITE_NAME} · ${TAGLINE}`,
    description: HOME_DESCRIPTION,
    image: og({ page: "home" }),
    canonical: `${SITE}/`,
  }
  if (parts.length === 0) return home
  const [first, second, ...rest] = parts
  const lower = first.toLowerCase()

  const fixed = PAGES[lower]
  if (fixed) {
    // register/alice.eth and renew/alice.eth are about one name
    if ((lower === "register" || lower === "renew") && second && /^[^\s/?#]{1,255}$/u.test(second) && rest.length === 0) {
      const n = (second.includes(".") ? second : `${second}.eth`).toLowerCase()
      const title = lower === "register" ? `Register ${n}` : `Extend ${n}`
      const description = lower === "register" ? `Register ${n} on ${SITE_NAME}.` : `Extend ${n} on ${SITE_NAME}.`
      return { title: titled(title), description, image: og({ name: n, kind: lower }), canonical: `${SITE}/${lower}/${encodeURIComponent(n)}` }
    }
    if (second) return notFound()
    return {
      title: titled(fixed.title),
      description: fixed.description,
      image: og({ page: lower }),
      canonical: fixed.noindex ? undefined : `${SITE}/${lower}`,
      noindex: fixed.noindex,
    }
  }

  if (isAddress(first) && !second) {
    return { title: titled(`${shortAddr(first)}'s names`), description: `The ENS names held by ${shortAddr(first)}.`, image: og({ page: "home" }), noindex: true }
  }

  if (looksLikeName(first) && rest.length === 0) {
    const page = NAME_PAGES[(second ?? "").toLowerCase()]
    if (!page) return notFound()
    const n = first.toLowerCase()
    const { title, description } = page(n)
    const path = second ? `/${encodeURIComponent(n)}/${second.toLowerCase()}` : `/${encodeURIComponent(n)}`
    const q = new URLSearchParams(search)
    const shared = !second ? q.get("share") : null
    const until = q.get("until")
    if (shared === "registered")
      return { title: titled(`${n} · Just registered`), description: `${n} was just registered on ${SITE_NAME}.`, image: og({ name: n, kind: "registered" }), canonical: `${SITE}${path}` }
    if (shared === "extended")
      return {
        title: titled(`${n} · Extended`),
        description: `${n} was just extended on ${SITE_NAME}.`,
        image: og(until && /^\d{1,12}$/.test(until) ? { name: n, kind: "extended", until } : { name: n, kind: "extended" }),
        canonical: `${SITE}${path}`,
      }
    return { title: titled(title), description, image: og({ name: n }), canonical: `${SITE}${path}` }
  }

  return notFound()

  function notFound(): Meta {
    return { title: titled("Page not found"), description: HOME_DESCRIPTION, image: og({ page: "home" }), noindex: true }
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** the head tags for a page; `origin` makes the image address absolute */
export function headTags(meta: Meta, origin: string): string {
  const image = `${origin}${meta.image}`
  const url = meta.canonical ?? `${origin}/`
  return [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    meta.noindex ? `<meta name="robots" content="noindex" />` : "",
    meta.canonical ? `<link rel="canonical" href="${esc(meta.canonical)}" />` : "",
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(meta.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ]
    .filter(Boolean)
    .join("\n    ")
}

const START = "<!-- page-meta -->"
const END = "<!-- /page-meta -->"

/** swap the block between the page-meta markers in index.html for this page's tags */
export function inject(html: string, meta: Meta, origin: string): string {
  const a = html.indexOf(START)
  const b = html.indexOf(END)
  if (a < 0 || b < a) return html
  return `${html.slice(0, a + START.length)}\n    ${headTags(meta, origin)}\n    ${html.slice(b)}`
}

/** the link to share after registering or extending a name: its page, with a celebration card */
export function shareLink(origin: string, name: string, what: { registered: true } | { extended: true; until: number | null }): string {
  const q = new URLSearchParams("registered" in what ? { share: "registered" } : what.until ? { share: "extended", until: String(what.until) } : { share: "extended" })
  return `${origin}/${encodeURIComponent(name)}?${q}`
}
