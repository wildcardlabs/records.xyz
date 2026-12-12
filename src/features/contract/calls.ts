import { type Address, type Hex, concat, encodeFunctionData, pad, zeroAddress } from "viem"
import { mainnet } from "viem/chains"
import { normalize } from "viem/ens"
import { publicClient } from "@/lib/ens/clients"
import { primaryTargets } from "@/lib/ens/primary"

/**
 * Naming a contract (its ethereum primary name). The v1 ReverseRegistrar lets an Ownable
 * contract's owner name it (it calls `owner()` on the contract and compares it to the sender), so
 * no signature from the contract is needed: `setNameForAddr(addr, owner, resolver, name)` claims
 * `<addr>.addr.reverse` for `owner`, points it at `resolver` and writes the name there.
 * (The DefaultReverseRegistrar's `setNameForAddr` is controller-only, so there is no default here.)
 * When the owner is a Safe, a signer sends it through the Safe's `execTransaction` with a
 * pre-approved signature (v = 1, r = the sender), which is enough when the threshold is 1.
 * A Safe itself has no owner: it names itself, calling the registrar's `setName(name)` as the Safe
 * (from inside it as a Safe App, or by a signer of a 1-of-N Safe through `execTransaction`).
 */
export const ownableAbi = [{ type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }] as const
export const homeRegistrarAbi = [
  { type: "function", name: "defaultResolver", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "setName", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }], outputs: [{ type: "bytes32" }] },
  {
    type: "function",
    name: "setNameForAddr",
    stateMutability: "nonpayable",
    inputs: [
      { name: "addr", type: "address" },
      { name: "owner", type: "address" },
      { name: "resolver", type: "address" },
      { name: "name", type: "string" },
    ],
    outputs: [{ type: "bytes32" }],
  },
] as const
export const safeAbi = [
  { type: "function", name: "getOwners", stateMutability: "view", inputs: [], outputs: [{ type: "address[]" }] },
  { type: "function", name: "getThreshold", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function",
    name: "execTransaction",
    stateMutability: "payable",
    inputs: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "data", type: "bytes" },
      { name: "operation", type: "uint8" },
      { name: "safeTxGas", type: "uint256" },
      { name: "baseGas", type: "uint256" },
      { name: "gasPrice", type: "uint256" },
      { name: "gasToken", type: "address" },
      { name: "refundReceiver", type: "address" },
      { name: "signatures", type: "bytes" },
    ],
    outputs: [{ type: "bool" }],
  },
] as const

/** The v1 reverse registrar on Ethereum: the only one that takes names for contracts. */
export const HOME = primaryTargets(mainnet.id).find((t) => t.kind === "home")!

export type Checks = {
  owner: Address | null
  forward: Address | null
  resolver: Address
  safe: { signers: Address[]; threshold: bigint } | null
  /** the contract is itself a Safe: who signs for it */
  self: { signers: Address[]; threshold: bigint } | null
}

/** A Safe's signers and threshold, or null when the address isn't a Safe. */
async function safeOf(client: ReturnType<typeof publicClient>, at: Address): Promise<Checks["safe"]> {
  const [signers, threshold] = await Promise.all([
    client.readContract({ address: at, abi: safeAbi, functionName: "getOwners" }).catch(() => null),
    client.readContract({ address: at, abi: safeAbi, functionName: "getThreshold" }).catch(() => null),
  ])
  return signers && threshold !== null ? { signers: [...signers], threshold } : null
}

/** Who owns the contract (and, for a Safe, who signs for it), where the name points, and the registrar's default resolver. */
export async function fetchChecks(contract: Address, name: string): Promise<Checks> {
  const client = publicClient(mainnet.id)
  let normalized: string | null = null
  try {
    normalized = name ? normalize(name) : null
  } catch {
    normalized = null
  }
  const [owner, forward, resolver] = await Promise.all([
    client.readContract({ address: contract, abi: ownableAbi, functionName: "owner" }).catch(() => null),
    normalized ? client.getEnsAddress({ name: normalized }).catch(() => null) : Promise.resolve(null),
    client.readContract({ address: HOME.registrar, abi: homeRegistrarAbi, functionName: "defaultResolver" }),
  ])
  // an owner that is itself a Safe: who may sign for it; no owner at all: maybe the contract is a Safe
  const [safe, self] = await Promise.all([owner ? safeOf(client, owner) : null, owner ? null : safeOf(client, contract)])
  return { owner, forward, resolver, safe, self }
}

/** The registrar call: name `contract`, owned by `owner`, through `resolver`. */
export const setNameForAddrData = (contract: Address, owner: Address, resolver: Address, name: string) =>
  encodeFunctionData({ abi: homeRegistrarAbi, functionName: "setNameForAddr", args: [contract, owner, resolver, name] })

/** The registrar call a contract makes to name itself (msg.sender is the contract). */
export const setNameData = (name: string) => encodeFunctionData({ abi: homeRegistrarAbi, functionName: "setName", args: [name] })

/** A Safe signature that says "the sender approves": r = sender, s = 0, v = 1. Valid when the sender is an owner and sends the tx itself. */
export const preApprovedSignature = (sender: Address): Hex => concat([pad(sender, { size: 32 }), pad("0x0", { size: 32 }), "0x01"])

/** The Safe's execTransaction args that call the registrar from the Safe, pre-approved by `sender`. */
export const safeExecArgs = (data: Hex, sender: Address) =>
  [HOME.registrar, 0n, data, 0, 0n, 0n, 0n, zeroAddress, zeroAddress, preApprovedSignature(sender)] as const
