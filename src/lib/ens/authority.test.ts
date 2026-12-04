import { describe, expect, it } from "vitest"
import type { PublicClient } from "viem"
import { getPublishAuthority } from "./ownership"
import { coinResource, keyResource } from "./roles"

// a PermissionedResolver where the wallet holds keys only for the `name` text record and the ETH address
const held = new Set([keyResource("name").toString(), coinResource(60).toString()])
const client = {
  readContract: async ({ functionName, args }: { functionName: string; args: unknown[] }) => {
    if (functionName === "hasRootRoles") return false
    if (functionName === "hasRoles") return held.has(String(args[0]))
    throw new Error(functionName)
  },
} as unknown as PublicClient
const caps = { roles: true } as never
const who = "0x00000000000000000000000000000000000000a1" as const
const auth = (needs: Parameters<typeof getPublishAuthority>[7]) => getPublishAuthority(client, "seg.eth", "0x00000000000000000000000000000000000000b2", caps, who, null, null, needs)

describe("publishing with keys for single records", () => {
  it("may write the records it holds keys for", async () => {
    expect((await auth({ text: true, textKeys: ["name"] })).canPublish).toBe(true)
    expect((await auth({ addr: true, coins: [60] })).canPublish).toBe(true)
    expect((await auth({ text: true, addr: true, textKeys: ["name"], coins: [60] })).canPublish).toBe(true)
  })
  it("may not write any other record", async () => {
    expect((await auth({ text: true, textKeys: ["name", "description"] })).canPublish).toBe(false)
    expect((await auth({ addr: true, coins: [0] })).canPublish).toBe(false)
  })
  it("isn't counted as a key for all text when no record is named", async () => {
    expect((await auth({ text: true })).canPublish).toBe(false)
  })
})
