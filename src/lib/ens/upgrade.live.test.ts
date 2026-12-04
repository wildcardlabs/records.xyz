import { describe, expect, it } from "vitest"
import { type Address, type Hex, createPublicClient, decodeFunctionResult, encodeFunctionData, hexToBigInt, http, isAddressEqual, keccak256, namehash, stringToHex, toHex } from "viem"
import { packetToBytes } from "viem/ens"
import { mainnet } from "viem/chains"
import { ENS_REGISTRY, profileReadAbi, registryAbi } from "./abis"
import { ETH_REGISTRY } from "./register"
import { UPGRADE, V2_STATUS, checkUpgrade, upgradeCalls } from "./upgrade"
import { defFromId } from "@/lib/records"

/**
 * Upgrades rehearsed on mainnet state with eth_simulateV1, nothing sent: for real v1 names, as their
 * real holders, the planned calls run (shared resolver with the records, then the transfer to the
 * migration controller), and the name is read back. It must be registered on ENSv2, resolve through
 * the resolver the plan chose, and give back every record it had. Only runs with LIVE=1.
 * The names are whatever holds today; if one moves on (upgraded, sold), pick another of its kind.
 */
const UR = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe" as Address
const urAbi = [{ type: "function", name: "resolve", stateMutability: "view", inputs: [{ type: "bytes" }, { type: "bytes" }], outputs: [{ type: "bytes" }, { type: "address" }] }] as const
const stateAbi = [{ type: "function", name: "getState", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "status", type: "uint8" }, { name: "expiry", type: "uint64" }, { name: "latestOwner", type: "address" }, { name: "tokenId", type: "uint256" }, { name: "resource", type: "uint256" }] }] }] as const
const wrapperAbi = [{ type: "function", name: "getData", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }, { type: "uint32" }, { type: "uint64" }] }] as const
const ownerOfAbi = [{ type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] }] as const

/** a record id as the profile read the Universal Resolver answers */
function readCall(name: string, id: string): Hex | null {
  const def = defFromId(id)
  const node = namehash(name)
  if (!def) return null
  if (def.kind === "text") return encodeFunctionData({ abi: profileReadAbi, functionName: "text", args: [node, def.arg as string] })
  if (def.kind === "address") return encodeFunctionData({ abi: profileReadAbi, functionName: "addr", args: [node, BigInt(def.arg as number)] })
  if (def.kind === "contenthash") return encodeFunctionData({ abi: profileReadAbi, functionName: "contenthash", args: [node] })
  return null
}

describe.runIf(process.env.LIVE === "1")("upgrading to ENSv2, simulated on mainnet", () => {
  const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://ethereum-rpc.publicnode.com", { timeout: 60_000 }) })

  async function holderOf(name: string): Promise<Address> {
    const owner = (await client.readContract({ address: ENS_REGISTRY, abi: registryAbi, functionName: "owner", args: [namehash(name)] })) as Address
    if (isAddressEqual(owner, UPGRADE.nameWrapper)) return (await client.readContract({ address: UPGRADE.nameWrapper, abi: wrapperAbi, functionName: "getData", args: [hexToBigInt(namehash(name))] }))[0]
    return client.readContract({ address: UPGRADE.baseRegistrar, abi: ownerOfAbi, functionName: "ownerOf", args: [hexToBigInt(keccak256(stringToHex(name.slice(0, -4))))] })
  }

  // one of each kind: unwrapped with records, wrapped with records, no resolver, a custom resolver,
  // and a holder whose shared resolver already exists
  for (const [name, kind] of [
    ["desert.eth", "unwrapped, public resolver"],
    ["hope.eth", "wrapped, public resolver"],
    ["records.eth", "no resolver"],
    ["coffee.eth", "custom resolver"],
    ["comet.eth", "shared resolver already deployed"],
  ] as const) {
    it(`${name} (${kind}): upgrades, and resolves every record it had`, async () => {
      const holder = await holderOf(name)
      const check = await checkUpgrade(client, name, holder)
      expect(check?.kind).toBe("ready")
      if (check?.kind !== "ready") return
      const { plan } = check
      const calls = upgradeCalls(plan)
      const dns = toHex(packetToBytes(name))
      const reads = Object.keys(plan.records).map((id) => [id, readCall(name, id)] as const).filter((r): r is readonly [string, Hex] => !!r[1])
      const after = [
        { to: ETH_REGISTRY, data: encodeFunctionData({ abi: stateAbi, functionName: "getState", args: [hexToBigInt(keccak256(stringToHex(plan.label)))] }) },
        { to: ENS_REGISTRY, data: encodeFunctionData({ abi: registryAbi, functionName: "owner", args: [namehash(name)] }) },
        ...reads.map(([, data]) => ({ to: UR, data: encodeFunctionData({ abi: urAbi, functionName: "resolve", args: [dns, data] }) })),
      ]
      const res = (await client.request({
        method: "eth_simulateV1" as never,
        params: [{ blockStateCalls: [{ calls: [...calls, ...after].map((c) => ({ from: holder, to: c.to, data: c.data })) }], validation: false }, "latest"] as never,
      })) as { calls: { status: string; returnData: Hex; error?: { message: string } }[] }[]
      const out = res[0].calls
      calls.forEach((_, i) => expect(out[i].status, `call ${i}: ${out[i].error?.message}`).toBe("0x1"))
      const base = calls.length
      // registered on ENSv2, and the v1 entry now belongs to the Graveyard
      const [state] = [decodeFunctionResult({ abi: stateAbi, functionName: "getState", data: out[base].returnData })]
      expect(state.status).toBe(V2_STATUS.registered)
      expect(isAddressEqual(state.latestOwner, holder)).toBe(true)
      // it runs to its reservation: the v1 date plus the 62 days ENSv2 added
      expect(Number(state.expiry)).toBe(plan.expiry)
      expect(plan.expiry - plan.v1Expiry).toBe(62 * 86_400)
      const v1Owner = decodeFunctionResult({ abi: registryAbi, functionName: "owner", data: out[base + 1].returnData }) as Address
      expect(isAddressEqual(v1Owner, UPGRADE.graveyard)).toBe(true)
      // every record, back through the resolver the plan chose
      reads.forEach(([id], i) => {
        const r = out[base + 2 + i]
        expect(r.status, `${id} resolves`).toBe("0x1")
        const [inner, resolver] = decodeFunctionResult({ abi: urAbi, functionName: "resolve", data: r.returnData })
        expect(isAddressEqual(resolver, plan.newResolver), `${id} through ${plan.newResolver}`).toBe(true)
        const def = defFromId(id)!
        const fn = def.kind === "text" ? "text" : def.kind === "address" ? "addr" : "contenthash"
        const got = String(decodeFunctionResult({ abi: profileReadAbi, functionName: fn, data: inner } as never))
        expect(got.toLowerCase(), id).toBe(plan.records[id].toLowerCase())
      })
      console.log(`${name}: ${calls.length} calls, ${reads.length} records back, resolver ${plan.resolverKind} → ${plan.newResolver}`)
    }, 120_000)
  }
})
