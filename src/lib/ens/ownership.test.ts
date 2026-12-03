import { describe, expect, it, vi } from "vitest"
import type { PublicClient } from "viem"
import { NAME_WRAPPER } from "./abis"

const WRAPPER = NAME_WRAPPER[1]
const REAL = "0x1953272b8bc52c5e4ecbc795d7e8f470c34881cf"
const bigName = vi.hoisted(() => ({ owner: null as string | null, manager: null as string | null }))
vi.mock("./bigname", () => ({
  hasBigName: () => true,
  fetchBigName: async () => ({ owner: bigName.owner, manager: bigName.manager }),
}))
const { getNameOwner } = await import("./ownership")

// the registry says the wrapper holds the name; the wrapper says who really does
const client = {
  chain: { id: 1 },
  readContract: async ({ functionName }: { functionName: string }) => (functionName === "owner" ? WRAPPER : REAL),
} as unknown as PublicClient

describe("getNameOwner and wrapped v1 names", () => {
  it("never reports the NameWrapper as the owner, even if an indexer does", async () => {
    bigName.owner = WRAPPER
    bigName.manager = WRAPPER
    const o = await getNameOwner(client, "frog.eth")
    expect(o.owner?.toLowerCase()).toBe(REAL)
    expect(o.source).toBe("v1-wrapped")
  })

  it("keeps the indexer's real owner, and never names the wrapper as manager", async () => {
    bigName.owner = REAL
    bigName.manager = WRAPPER
    const o = await getNameOwner(client, "frog.eth")
    expect(o).toMatchObject({ owner: REAL, manager: REAL, source: "bigname" })
  })
})
