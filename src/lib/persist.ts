import { type QueryClient, dehydrate, hydrate } from "@tanstack/react-query"
import type { Chain } from "viem"
import { arbitrum, base, mainnet, optimism } from "viem/chains"

/**
 * The answers screens open with are kept on this device, so a reload or a return visit shows them
 * at once, as they were, while each is checked again in the background. Usually nothing has
 * changed and nothing moves; when something has, it updates in place.
 *
 * Kept: the home screen's (your primary name, its picture, your names) and a name page's (its
 * records, profile, owner, expiry, Basename target, shared-profile links, keys, the primary names
 * of its wallets, and whether you can edit it). The most recent answers only (about the last 15
 * names visited), each for a week at most.
 */
const STORE = "records.xyz:cache:v1"
const KEEP = new Set([
  // home
  "ensName",
  "ensAvatar",
  "my-names",
  // a name's pages
  "record",
  "profile",
  "owner",
  "renew-info",
  "basename-target",
  "resolver-links",
  "resolver-roles",
  "primary-names",
  "publish-authority",
])
const MAX_AGE = 7 * 86_400_000
const MAX_QUERIES = 150
const MAX_BYTES = 1_500_000

/** the chains answers can carry (viem chain objects hold functions, so they're kept by id) */
const CHAINS = new Map<number, Chain>([mainnet, base, optimism, arbitrum].map((c) => [c.id, c]))
const isChain = (v: object): v is Chain => "id" in v && "rpcUrls" in v && "nativeCurrency" in v

// JSON can't carry bigints or chain objects as they are
const replace = (_k: string, v: unknown) => {
  if (typeof v === "bigint") return { $bigint: v.toString() }
  if (v && typeof v === "object" && isChain(v)) return { $chain: v.id }
  return v
}
const revive = (_k: string, v: unknown) => {
  if (!v || typeof v !== "object") return v
  if ("$bigint" in v && typeof v.$bigint === "string") return BigInt(v.$bigint)
  if ("$chain" in v && typeof v.$chain === "number") {
    const chain = CHAINS.get(v.$chain)
    if (!chain) throw new Error(`unknown chain ${v.$chain}`)
    return chain
  }
  return v
}

const kept = (key: readonly unknown[]) => KEEP.has(String(key[0]))

export function keepAnswers(qc: QueryClient) {
  try {
    const raw = localStorage.getItem(STORE)
    if (raw) {
      const { at, state } = JSON.parse(raw, revive) as { at: number; state: Parameters<typeof hydrate>[1] }
      if (Date.now() - at < MAX_AGE) hydrate(qc, state)
      else localStorage.removeItem(STORE)
    }
  } catch {
    /* unreadable, from another version, or blocked: start empty */
    try {
      localStorage.removeItem(STORE)
    } catch {
      /* blocked */
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    try {
      // the newest answers, up to a limit
      const fresh = qc
        .getQueryCache()
        .getAll()
        .filter((q) => q.state.status === "success" && kept(q.queryKey) && Date.now() - q.state.dataUpdatedAt < MAX_AGE)
        .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
      let take = Math.min(fresh.length, MAX_QUERIES)
      for (;;) {
        const chosen = new Set(fresh.slice(0, take).map((q) => q.queryHash))
        const json = JSON.stringify({ at: Date.now(), state: dehydrate(qc, { shouldDehydrateQuery: (q) => chosen.has(q.queryHash) }) }, replace)
        if (json.length <= MAX_BYTES || take <= 10) {
          localStorage.setItem(STORE, json)
          return
        }
        take = Math.floor(take / 2)
      }
    } catch {
      /* full or blocked: the next visit just loads as usual */
    }
  }
  qc.getQueryCache().subscribe((e) => {
    if (e.type !== "updated" || e.action.type !== "success" || !kept(e.query.queryKey)) return
    clearTimeout(timer)
    timer = setTimeout(save, 600)
  })
}
