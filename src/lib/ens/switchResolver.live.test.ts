import { describe, expect, it } from "vitest"
import { type Address, type Hex, createPublicClient, decodeFunctionResult, encodeFunctionData, http, isAddressEqual, namehash, toHex } from "viem"
import { packetToBytes } from "viem/ens"
import { mainnet } from "viem/chains"
import { profileReadAbi } from "./abis"
import { recordWrites } from "./register"
import { encodeMulticall } from "./write"
import { planSwitch, switchCalls } from "./switchResolver"

/**
 * Changing resolver, rehearsed on mainnet state with eth_simulateV1, nothing sent: as the real
 * holder, the planned calls run, then a record is written on the new resolver and read back through
 * the Universal Resolver. Only runs with LIVE=1.
 */
const UR = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe" as Address
const urAbi = [{ type: "function", name: "resolve", stateMutability: "view", inputs: [{ type: "bytes" }, { type: "bytes" }], outputs: [{ type: "bytes" }, { type: "address" }] }] as const

describe.runIf(process.env.LIVE === "1")("changing resolver, simulated on mainnet", () => {
  const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://ethereum-rpc.publicnode.com", { timeout: 60_000 }) })

  // an ENSv2 name on a custom wildcard resolver that holds no records
  it("hostcaster.eth (ENSv2, custom resolver): moves to the holder's resolver, and then holds a bio", async () => {
    const name = "hostcaster.eth"
    const holder = "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6" as Address
    const plan = await planSwitch(client, name, holder)
    expect(plan?.on).toBe("v2")
    if (!plan) return
    const calls = switchCalls(plan)
    const write = { to: plan.to.address, data: encodeMulticall(recordWrites(name, holder, { "text:description": "gm from the new resolver" })) }
    const read = { to: UR, data: encodeFunctionData({ abi: urAbi, functionName: "resolve", args: [toHex(packetToBytes(name)), encodeFunctionData({ abi: profileReadAbi, functionName: "text", args: [namehash(name), "description"] })] }) }
    const res = (await client.request({
      method: "eth_simulateV1" as never,
      params: [{ blockStateCalls: [{ calls: [...calls, write, read].map((c) => ({ from: holder, to: c.to, data: c.data })) }], validation: false }, "latest"] as never,
    })) as { calls: { status: string; returnData: Hex; error?: { message: string } }[] }[]
    const out = res[0].calls
    out.forEach((c, i) => expect(c.status, `call ${i}: ${c.error?.message}`).toBe("0x1"))
    const [inner, resolver] = decodeFunctionResult({ abi: urAbi, functionName: "resolve", data: out[out.length - 1].returnData })
    expect(isAddressEqual(resolver, plan.to.address)).toBe(true)
    expect(decodeFunctionResult({ abi: profileReadAbi, functionName: "text", data: inner })).toBe("gm from the new resolver")
  }, 120_000)

  it("someone else's name: no plan", async () => {
    expect(await planSwitch(client, "hostcaster.eth", "0x000000000000000000000000000000000000dEaD")).toBeNull()
  }, 60_000)
})
