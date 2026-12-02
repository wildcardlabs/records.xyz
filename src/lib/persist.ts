import { type QueryClient, dehydrate, hydrate } from "@tanstack/react-query"

/**
 * The answers the home screen opens with (your primary name, its picture, your names) are kept on
 * this device, so a reload or a return visit shows them at once, as they were, while each is
 * checked again in the background. Usually nothing has changed and nothing moves; when something
 * has, it updates in place. Only these few answers are kept, for a week at most.
 */
const STORE = "records.xyz:cache:v1"
const KEEP = new Set(["ensName", "ensAvatar", "my-names"])
const MAX_AGE = 7 * 86_400_000

// answers may hold bigints, which JSON can't carry as they are
const replace = (_k: string, v: unknown) => (typeof v === "bigint" ? { $bigint: v.toString() } : v)
const revive = (_k: string, v: unknown) => (v && typeof v === "object" && "$bigint" in v && typeof (v as { $bigint: unknown }).$bigint === "string" ? BigInt((v as { $bigint: string }).$bigint) : v)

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
    /* unreadable or blocked: start empty */
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const save = () => {
    try {
      const state = dehydrate(qc, { shouldDehydrateQuery: (q) => q.state.status === "success" && kept(q.queryKey) })
      localStorage.setItem(STORE, JSON.stringify({ at: Date.now(), state }, replace))
    } catch {
      /* full or blocked: the next visit just loads as usual */
    }
  }
  qc.getQueryCache().subscribe((e) => {
    if (e.type !== "updated" || e.action.type !== "success" || !kept(e.query.queryKey)) return
    clearTimeout(timer)
    timer = setTimeout(save, 400)
  })
}
