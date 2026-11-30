import { type Address, type PublicClient, namehash, zeroAddress } from "viem"
import { base } from "viem/chains"
import { publicClientFor } from "./clients"

/**
 * Basenames (*.base.eth) keep their records on Base: the Base registry names each one's owner and
 * resolver (Base's L2 resolver, with setText/setAddr/setContenthash/multicall), and ENS on L1 reads
 * them through CCIP. So editing a Basename means a transaction on Base to that resolver, by its
 * owner there or an operator the owner approved.
 */
export const BASE_REGISTRY: Address = "0xb94704422c2a1e396835a571837aa5ae53285a95"
export const BASE_CHAIN = base

export const isBasename = (name: string) => name.endsWith(".base.eth") && name.split(".").length >= 3

const registryAbi = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "address" }] },
  { type: "function", name: "resolver", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "address" }] },
  { type: "function", name: "isApprovedForAll", stateMutability: "view", inputs: [{ type: "address" }, { type: "address" }], outputs: [{ type: "bool" }] },
] as const

export type BasenameTarget = { owner: Address | null; resolver: Address | null; /** the connected wallet may write (owner or approved operator) */ canWrite: boolean }

export const baseClient = (): PublicClient => publicClientFor(base)

export async function fetchBasenameTarget(name: string, account: Address | undefined): Promise<BasenameTarget> {
  const client = baseClient()
  const node = namehash(name)
  const [owner, resolver] = await Promise.all([
    client.readContract({ address: BASE_REGISTRY, abi: registryAbi, functionName: "owner", args: [node] }),
    client.readContract({ address: BASE_REGISTRY, abi: registryAbi, functionName: "resolver", args: [node] }),
  ])
  const o = owner === zeroAddress ? null : owner
  const r = resolver === zeroAddress ? null : resolver
  let canWrite = false
  if (account && o) {
    canWrite = o.toLowerCase() === account.toLowerCase()
    if (!canWrite) canWrite = await client.readContract({ address: BASE_REGISTRY, abi: registryAbi, functionName: "isApprovedForAll", args: [o, account] }).catch(() => false)
  }
  return { owner: o, resolver: r, canWrite }
}
