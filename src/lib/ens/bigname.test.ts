import { afterEach, describe, expect, it, vi } from "vitest"
import { fetchBigName, forgetBigName, indexerGet, onIndexerFallback, pinCursor, unpinCursor, waitForIndexer } from "./bigname"

const json = (status: number) => new Response(JSON.stringify({ data: {} }), { status, headers: { "content-type": "application/json" } })

describe("indexer fallback", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("uses BigName when it answers", async () => {
    const f = vi.fn(async () => json(200))
    vi.stubGlobal("fetch", f)
    const { source } = await indexerGet(1, "/names/alice.eth")
    expect(source).toBe("bigname")
    expect(f).toHaveBeenCalledTimes(1)
  })

  it("falls back to Goldsky on a server error, and says so", async () => {
    const f = vi.fn(async (url: string) => (url.includes("bigname") ? json(503) : json(200)))
    vi.stubGlobal("fetch", f)
    const heard: string[] = []
    const off = onIndexerFallback((from, to) => heard.push(`${from}->${to}`))
    const { source } = await indexerGet(1, "/names/alice.eth")
    off()
    expect(source).toBe("goldsky")
    expect(heard).toEqual(["bigname->goldsky"])
  })

  it("falls back on a network error or timeout", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { if (url.includes("bigname")) throw new TypeError("network down"); return json(200) }))
    expect((await indexerGet(1, "/names/alice.eth")).source).toBe("goldsky")
  })

  it("treats a 404 as an answer, not a failure", async () => {
    const f = vi.fn(async () => json(404))
    vi.stubGlobal("fetch", f)
    const { res, source } = await indexerGet(1, "/names/nobody.eth")
    expect(source).toBe("bigname")
    expect(res.status).toBe(404)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it("keeps a paged read on the indexer that started it", async () => {
    const f = vi.fn(async () => json(200))
    vi.stubGlobal("fetch", f)
    const { source } = await indexerGet(1, "/names/alice.eth/history?cursor=x", "goldsky")
    expect(source).toBe("goldsky")
    expect(String(f.mock.calls[0][0])).toContain("goldsky")
  })

  it("asks Goldsky when BigName can't serve a name (409), without calling it an outage", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("bigname") ? json(409) : json(200))))
    const heard: string[] = []
    const off = onIndexerFallback((from, to) => heard.push(`${from}->${to}`))
    const { source } = await indexerGet(1, "/names/jesse.base.eth")
    off()
    expect(source).toBe("goldsky")
    expect(heard).toEqual([])
  })

  it("goes straight to Goldsky for Basenames, and for a name BigName said it can't serve", async () => {
    const f = vi.fn(async (url: string) => (url.includes("bigname") ? json(409) : json(200)))
    vi.stubGlobal("fetch", f)
    await indexerGet(1, "/names/someone.base.eth")
    expect(f.mock.calls.map(([u]) => u)).toEqual(["https://ens-api.goldsky.com/v1/names/someone.base.eth"])
    f.mockClear()
    await indexerGet(1, "/names/odd.eth")
    await indexerGet(1, "/names/odd.eth/history")
    expect(f.mock.calls.map(([u]) => String(u).split("/v1")[0])).toEqual(["https://api.bigname.sh", "https://ens-api.goldsky.com", "https://ens-api.goldsky.com"])
  })

  it("shares one read of a name between callers until it's forgotten", async () => {
    forgetBigName()
    const f = vi.fn(async () => json(200))
    vi.stubGlobal("fetch", f)
    await Promise.all([fetchBigName(1, "share.eth"), fetchBigName(1, "Share.eth")])
    await fetchBigName(1, "share.eth")
    expect(f).toHaveBeenCalledTimes(1)
    forgetBigName("share.eth")
    await fetchBigName(1, "share.eth")
    expect(f).toHaveBeenCalledTimes(2)
  })

  it("throws when no indexer answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(500)))
    await expect(indexerGet(1, "/names/alice.eth")).rejects.toThrow()
  })

  it("pins cursors to their indexer", () => {
    expect(pinCursor("goldsky", "abc")).toBe("goldsky|abc")
    expect(unpinCursor("goldsky|abc")).toEqual({ source: "goldsky", cursor: "abc" })
    expect(unpinCursor(null)).toEqual({ cursor: null })
    expect(pinCursor("bigname", null)).toBeNull()
  })
})

describe("waitForIndexer", () => {
  const status = (indexed: number) => new Response(JSON.stringify({ data: { chains: { "1": { indexed_block: indexed } } } }), { status: 200 })

  it("returns once the indexer has read the block", async () => {
    vi.useFakeTimers()
    const heights = [100, 101, 103]
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async () => status(heights.shift() ?? 103))
    const done = waitForIndexer(1, 103n)
    await vi.advanceTimersByTimeAsync(5000)
    await done
    expect(f).toHaveBeenCalledTimes(3)
    f.mockRestore()
    vi.useRealTimers()
  })

  it("gives up after its time, so the refresh still happens", async () => {
    vi.useFakeTimers()
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async () => status(1))
    const done = waitForIndexer(1, 999n, 6000)
    await vi.advanceTimersByTimeAsync(8000)
    await expect(done).resolves.toBeUndefined()
    f.mockRestore()
    vi.useRealTimers()
  })

  it("doesn't wait where the chain has no indexer", async () => {
    await expect(waitForIndexer(8453, 1n)).resolves.toBeUndefined()
  })
})
