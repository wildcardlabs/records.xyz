import { describe, expect, it } from "vitest"
import { type Address, type Hex, createPublicClient, decodeFunctionResult, encodeFunctionData, http, pad, parseAbi, toHex } from "viem"
import { mainnet } from "viem/chains"
import { HOME, safeAbi, safeExecArgs, setNameData } from "./calls"

/**
 * Naming a Safe itself, rehearsed on mainnet with eth_simulateV1, nothing sent: a real Safe (ENS's
 * 4-of-7 root multisig) with its threshold overridden to 1 for the rehearsal. First the Safe sends
 * setName itself (as from inside it as a Safe App), then one of its signers sends it through
 * execTransaction; each time the name is read back from the Safe's reverse record. LIVE=1 only.
 */
const SAFE = "0xCF60916b6CB4753f58533808fA610FcbD4098Ec0" as Address
const reverseAbi = parseAbi(["function node(address addr) pure returns (bytes32)", "function defaultResolver() view returns (address)"])
const nameAbi = parseAbi(["function name(bytes32 node) view returns (string)"])

describe.runIf(process.env.LIVE === "1")("naming a Safe itself, simulated on mainnet", () => {
  const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://ethereum-rpc.publicnode.com", { timeout: 60_000 }) })

  async function run(from: Address, to: Address, data: Hex, name: string) {
    const node = await client.readContract({ address: HOME.registrar, abi: reverseAbi, functionName: "node", args: [SAFE] })
    const resolver = await client.readContract({ address: HOME.registrar, abi: reverseAbi, functionName: "defaultResolver" })
    const res = (await client.request({
      method: "eth_simulateV1" as never,
      params: [{
        blockStateCalls: [{
          // threshold (slot 4) = 1, for the rehearsal only
          stateOverrides: { [SAFE]: { stateDiff: { [pad(toHex(4), { size: 32 })]: pad(toHex(1), { size: 32 }) } } },
          calls: [{ from, to, data }, { from, to: resolver, data: encodeFunctionData({ abi: nameAbi, functionName: "name", args: [node] }) }],
        }],
        validation: false,
      }, "latest"] as never,
    })) as { calls: { status: string; returnData: Hex; error?: { message: string } }[] }[]
    const [call, read] = res[0].calls
    expect(call.status, call.error?.message).toBe("0x1")
    expect(decodeFunctionResult({ abi: nameAbi, functionName: "name", data: read.returnData })).toBe(name)
  }

  it("from inside the Safe: setName as the Safe", async () => {
    await run(SAFE, HOME.registrar, setNameData("root.ens.eth"), "root.ens.eth")
  }, 120_000)

  it("a signer of a 1-of-N Safe: execTransaction with a pre-approved signature", async () => {
    const [signer] = await client.readContract({ address: SAFE, abi: safeAbi, functionName: "getOwners" })
    const data = encodeFunctionData({ abi: safeAbi, functionName: "execTransaction", args: safeExecArgs(setNameData("root.ens.eth"), signer) })
    await run(signer, SAFE, data, "root.ens.eth")
  }, 120_000)
})
