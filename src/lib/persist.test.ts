import { QueryClient } from "@tanstack/react-query"
import { base } from "viem/chains"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { keepAnswers } from "./persist"

describe("keepAnswers", () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("brings back a name page's answers, bigints and chains included, and nothing it doesn't keep", async () => {
    const a = new QueryClient()
    keepAnswers(a)
    await a.fetchQuery({ queryKey: ["renew-info", "nick.eth"], queryFn: async () => ({ expiry: 2051983306n, status: "registered" }) })
    await a.fetchQuery({ queryKey: ["primary-names", 1, "0xabc"], queryFn: async () => [{ target: { kind: "l2", chain: base }, name: "nick.eth" }] })
    await a.fetchQuery({ queryKey: ["history", 1, "name", "nick.eth"], queryFn: async () => ({ rows: [1, 2, 3] }) })
    vi.advanceTimersByTime(1000)

    const b = new QueryClient()
    keepAnswers(b)
    expect(b.getQueryData(["renew-info", "nick.eth"])).toEqual({ expiry: 2051983306n, status: "registered" })
    const rows = b.getQueryData<{ target: { chain: typeof base } }[]>(["primary-names", 1, "0xabc"])!
    expect(rows[0].target.chain).toBe(base) // the real chain object, functions and all
    expect(b.getQueryData(["history", 1, "name", "nick.eth"])).toBeUndefined()
  })

  it("starts empty from an unreadable store", () => {
    localStorage.setItem("records.xyz:cache:v1", "{nope")
    const q = new QueryClient()
    keepAnswers(q)
    expect(q.getQueryCache().getAll()).toHaveLength(0)
    expect(localStorage.getItem("records.xyz:cache:v1")).toBeNull()
  })
})
