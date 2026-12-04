import type { Address } from "viem"

/**
 * BigName: ENS Labs' indexer for ENS, ENSv2 and Basenames.
 * Uses the documented product read `GET /v1/names/{name}` (source=indexed, the default); the response is
 * ETag-cacheable and the browser handles revalidation. Arbitrary data records (ENSIP-24) are outside the
 * indexer's grammar, so owned accounts are never read from here. Docs: https://bigname.sh/docs/
 */
export const BIGNAME_BASE: Record<number, string> = {
  1: "https://api.bigname.sh/v1",
}

/**
 * The indexers per chain, in order. Goldsky's ENS API serves BigName's wire shapes under the same
 * /v1 paths, so it backs BigName up when BigName is down: same profiles where both index a name,
 * slower, and it misses DNS names and some v1 subnames. https://ens-api.goldsky.com/docs
 */
export const INDEXERS: Record<number, { id: string; base: string; timeoutMs: number }[]> = {
  1: [
    { id: "bigname", base: BIGNAME_BASE[1], timeoutMs: 5000 },
    { id: "goldsky", base: "https://ens-api.goldsky.com/v1", timeoutMs: 15000 },
  ],
}

type FallbackListener = (from: string, to: string) => void
const fallbackListeners = new Set<FallbackListener>()
/** Hear when a read had to use the backup indexer (the shell tells the person once). */
export function onIndexerFallback(f: FallbackListener) {
  fallbackListeners.add(f)
  return () => void fallbackListeners.delete(f)
}

/** a paging cursor remembers which indexer issued it: cursors only work where they came from */
export const pinCursor = (source: string, cursor: string | null | undefined) => (cursor ? `${source}|${cursor}` : null)
export function unpinCursor(cursor: string | null | undefined): { source?: string; cursor: string | null } {
  if (!cursor) return { cursor: null }
  const i = cursor.indexOf("|")
  return i > 0 ? { source: cursor.slice(0, i), cursor: cursor.slice(i + 1) } : { cursor }
}

/**
 * Names the main indexer can't serve (it answers 409: Basenames, for one) go straight to the next
 * one, rather than paying a round trip to hear "can't" on every read. Basenames are known up front;
 * any other name is learnt from its first 409.
 */
const notOnMain = new Set<string>()
const BASENAME = /\.base\.eth$/i
const pathName = (path: string) => {
  const m = /^\/names\/([^/?]+)/.exec(path)
  if (!m) return null
  try {
    return decodeURIComponent(m[1]).toLowerCase()
  } catch {
    return null
  }
}

/**
 * GET `path` (starting with "/", e.g. "/names/alice.eth") from the chain's indexers in order: the next
 * one is tried after a network error, a server error, a rate limit or a timeout (an outage), or a 409
 * (BigName can't serve that one name, e.g. Basenames). A 404 is an answer. Listeners hear only about
 * outages: a name the main indexer can't serve isn't news.
 * `pin` keeps a paged read on the indexer that started it. Throws when none answers.
 */
export async function indexerGet(chainId: number, path: string, pin?: string): Promise<{ res: Response; source: string }> {
  const all = (INDEXERS[chainId] ?? []).filter((x) => !pin || x.id === pin)
  const name = pathName(path)
  const skip = !pin && all.length > 1 && name !== null && (notOnMain.has(name) || BASENAME.test(name))
  const list = skip ? all.slice(1) : all
  let last: unknown = new Error("no indexer for this chain")
  let outage = false
  for (let i = 0; i < list.length; i++) {
    const ix = list[i]
    const final = i === list.length - 1
    try {
      const res = await fetch(`${ix.base}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(ix.timeoutMs) })
      const answered = res.ok || res.status === 404 || (res.status >= 400 && res.status < 500 && res.status !== 429 && (res.status !== 409 || final))
      if (answered) {
        if (i > 0 && outage) fallbackListeners.forEach((f) => f(list[0].id, ix.id))
        return { res, source: ix.id }
      }
      if (res.status === 409 && i === 0 && !skip && name) notOnMain.add(name)
      if (res.status !== 409) outage = true
      last = new Error(`${ix.id} ${res.status}`)
    } catch (e) {
      outage = true
      last = e
    }
  }
  throw last
}

export type BigNameRecord = {
  name: string
  owner: Address | null
  manager: Address | null
  resolver: Address | null
  status: string | null
  authority: string | null
  expiresAt: number | null
  texts: Record<string, string>
  addresses: Record<string, string>
  primaryAddress: Address | null
  asOfBlock: number | null
  source: string | null
  /** which indexer answered: "bigname", or "goldsky" when it stood in */
  indexer: string
}

type Raw = {
  data?: {
    read_status?: string
    name?: string
    owner?: string
    manager?: string
    status?: string
    authority?: string
    expires_at?: string | number
    resolver?: { chain_id?: number; address?: string } | null
    records?: {
      texts?: Record<string, string>
      addresses?: Record<string, string>
    }
    primary_address?: string
    resolution_unsupported_reason?: string
  }
  meta?: { as_of?: Record<string, { block_number?: number }>; source?: string }
}

export const hasBigName = (chainId: number) => chainId in BIGNAME_BASE

/** Returns null when the indexer does not know the name (404). Throws on network failure. */
/**
 * A name's page asks for the same name from several places at once (its records, its owner, its
 * keys); they share one request, and its answer for a few seconds after. forgetBigName drops it
 * when the name has just changed.
 */
const recent = new Map<string, { at: number; p: Promise<BigNameRecord | null> }>()
const SHARE_MS = 10_000

export function fetchBigName(chainId: number, name: string): Promise<BigNameRecord | null> {
  const key = `${chainId}:${name.toLowerCase()}`
  const hit = recent.get(key)
  if (hit && Date.now() - hit.at < SHARE_MS) return hit.p
  const p = readBigName(chainId, name)
  recent.set(key, { at: Date.now(), p })
  p.catch(() => recent.delete(key))
  return p
}

/** after a change to a name (or to everything, with no name): the next read asks the indexer again */
export function forgetBigName(name?: string) {
  if (!name) return recent.clear()
  for (const k of recent.keys()) if (k.endsWith(`:${name.toLowerCase()}`)) recent.delete(k)
}

async function readBigName(chainId: number, name: string): Promise<BigNameRecord | null> {
  if (!BIGNAME_BASE[chainId]) return null
  const { res, source: indexer } = await indexerGet(chainId, `/names/${encodeURIComponent(name)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`bigname ${res.status}`)
  const raw = (await res.json()) as Raw
  const d = raw.data ?? {}
  // the docs define read_status as the read outcome; anything but "ok" means the indexer could not serve this name
  if (d.read_status && d.read_status !== "ok") return null
  const addr = (v?: string | null): Address | null => (v && /^0x[0-9a-fA-F]{40}$/.test(v) && !/^0x0{40}$/.test(v) ? (v as Address) : null)
  const asOf = raw.meta?.as_of?.[String(chainId)]?.block_number ?? null
  return {
    name: d.name ?? name,
    owner: addr(d.owner),
    manager: addr(d.manager),
    resolver: addr(d.resolver?.address),
    status: d.status ?? null,
    authority: d.authority ?? null,
    expiresAt: d.expires_at != null ? Number(d.expires_at) : null,
    // an indexer that can't read this name's resolver (offchain or custom) says so; its records are then unknown, not empty
    texts: d.resolution_unsupported_reason ? {} : d.records?.texts ?? {},
    addresses: d.resolution_unsupported_reason ? {} : d.records?.addresses ?? {},
    primaryAddress: addr(d.primary_address),
    asOfBlock: asOf,
    source: raw.meta?.source ?? null,
    indexer,
  }
}

export type BigNameRoleRow = {
  address: Address
  resource: string
  powers: string[]
  /** a key for one record: which one (a text key, or a coin type) */
  record?: { kind: string; key?: string; coinType?: number }
}

/** `GET /v1/resolvers/{chainId}/{resolver}/roles`: who holds which roles on a resolver, per resource ("0" = root). */
export async function fetchResolverRoles(chainId: number, resolver: Address): Promise<BigNameRoleRow[] | null> {
  if (!BIGNAME_BASE[chainId]) return null
  const { res } = await indexerGet(chainId, `/resolvers/${chainId}/${resolver.toLowerCase()}/roles?page_size=200`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`bigname ${res.status}`)
  const raw = (await res.json()) as { data?: { address?: string; eac_resource?: string; powers?: string[]; record_resource?: { kind?: string; key?: string; coin_type?: number } | null }[] }
  return (raw.data ?? [])
    .filter((r) => r.address && /^0x[0-9a-fA-F]{40}$/.test(r.address))
    .map((r) => ({
      address: r.address as Address,
      resource: r.eac_resource ?? "0",
      powers: r.powers ?? [],
      record: r.record_resource?.kind ? { kind: r.record_resource.kind, key: r.record_resource.key, coinType: r.record_resource.coin_type } : undefined,
    }))
}

/**
 * Wait until the indexer has read `block` (where a transaction just landed), so a refetch shows it.
 * Polls its status every 2 s; gives up after `maxMs` (the refetch then still runs). Resolves at once
 * where the chain has no BigName.
 */
export async function waitForIndexer(chainId: number, block: bigint, maxMs = 90_000): Promise<void> {
  const base = BIGNAME_BASE[chainId]
  if (!base) return
  const until = Date.now() + maxMs
  while (Date.now() < until) {
    try {
      const res = await fetch(`${base}/status`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) })
      const body = (await res.json()) as { data?: { chains?: Record<string, { indexed_block?: number }> } }
      const indexed = body.data?.chains?.[String(chainId)]?.indexed_block
      if (typeof indexed === "number" && BigInt(indexed) >= block) return
    } catch {
      /* try again */
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
}
