import { type Address, type Hex, type PublicClient, encodeFunctionData, hexToBigInt, isAddressEqual, keccak256, namehash, parseAbi, stringToHex, zeroAddress } from "viem"
import { ENS_REGISTRY } from "./abis"
import { ETH_REGISTRY, type Call, type SharedResolver, setupCall, sharedResolver } from "./register"
import { UPGRADE } from "./upgrade"

/**
 * Moving a name off a resolver that can't hold a profile, onto one that can: on ENSv2 the owner's
 * own resolver (deployed first if this is their first), on ENSv1 the ENS Public Resolver. Only the
 * wallet holding the name can; anything else (subnames, DNS names, locked names) returns null.
 * Whatever the old resolver answered stops: nothing is copied from a resolver that has no records to
 * read.
 */

/** ENS's current public resolver (ens-contracts v1.7.0) */
export const PUBLIC_RESOLVER: Address = "0xF29100983E058B709F3D539b0c765937B804AC15"

export type SwitchPlan =
  | { on: "v2"; name: string; holder: Address; tokenId: bigint; from: Address | null; to: SharedResolver }
  | { on: "v1" | "v1-wrapped"; name: string; holder: Address; from: Address | null; to: { address: Address } }

const stateAbi = [{ type: "function", name: "getState", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "status", type: "uint8" }, { name: "expiry", type: "uint64" }, { name: "latestOwner", type: "address" }, { name: "tokenId", type: "uint256" }, { name: "resource", type: "uint256" }] }] }] as const
const v2Abi = parseAbi(["function setResolver(uint256 anyId, address resolver)", "function getResolver(string label) view returns (address)"])
const v1Abi = parseAbi(["function owner(bytes32 node) view returns (address)", "function resolver(bytes32 node) view returns (address)", "function setResolver(bytes32 node, address resolver)"])
const wrapperAbi = parseAbi(["function ownerOf(uint256 id) view returns (address)", "function setResolver(bytes32 node, address resolver)"])
const REGISTERED = 2

export async function planSwitch(client: PublicClient, name: string, account: Address): Promise<SwitchPlan | null> {
  const parts = name.toLowerCase().split(".")
  if (parts.length !== 2 || parts[1] !== "eth") return null
  const label = parts[0]
  const node = namehash(name)

  // on ENSv2: the registry's own setResolver, by the holder
  const state = await client.readContract({ address: ETH_REGISTRY, abi: stateAbi, functionName: "getState", args: [hexToBigInt(keccak256(stringToHex(label)))] }).catch(() => null)
  if (state && state.status === REGISTERED) {
    if (!isAddressEqual(state.latestOwner, account)) return null
    const [from, to] = await Promise.all([
      client.readContract({ address: ETH_REGISTRY, abi: v2Abi, functionName: "getResolver", args: [label] }).catch(() => null),
      sharedResolver(client, account),
    ])
    return { on: "v2", name, holder: account, tokenId: state.tokenId, from, to }
  }

  // on ENSv1: the registry, or the NameWrapper for a wrapped name
  const [owner, from] = await Promise.all([
    client.readContract({ address: ENS_REGISTRY, abi: v1Abi, functionName: "owner", args: [node] }),
    client.readContract({ address: ENS_REGISTRY, abi: v1Abi, functionName: "resolver", args: [node] }).catch(() => null),
  ])
  if (isAddressEqual(owner, UPGRADE.nameWrapper)) {
    const holder = await client.readContract({ address: UPGRADE.nameWrapper, abi: wrapperAbi, functionName: "ownerOf", args: [hexToBigInt(node)] })
    if (!isAddressEqual(holder, account)) return null
    return { on: "v1-wrapped", name, holder: account, from, to: { address: PUBLIC_RESOLVER } }
  }
  if (isAddressEqual(owner, zeroAddress) || !isAddressEqual(owner, account)) return null
  return { on: "v1", name, holder: account, from, to: { address: PUBLIC_RESOLVER } }
}

/** The calls, in order: the owner's resolver first if it isn't deployed yet, then pointing the name at it. */
export function switchCalls(plan: SwitchPlan): Call[] {
  const node = namehash(plan.name)
  if (plan.on === "v2") {
    const point: Call = { to: ETH_REGISTRY, data: encodeFunctionData({ abi: v2Abi, functionName: "setResolver", args: [plan.tokenId, plan.to.address] }) }
    return plan.to.deployed ? [point] : [setupCall(plan.holder, plan.to, []), point]
  }
  const data: Hex = encodeFunctionData({ abi: v1Abi, functionName: "setResolver", args: [node, plan.to.address] })
  return [{ to: plan.on === "v1-wrapped" ? UPGRADE.nameWrapper : ENS_REGISTRY, data }]
}

/** Has the name moved to the planned resolver yet? */
export async function switched(client: PublicClient, plan: SwitchPlan): Promise<boolean> {
  const now =
    plan.on === "v2"
      ? await client.readContract({ address: ETH_REGISTRY, abi: v2Abi, functionName: "getResolver", args: [plan.name.split(".")[0]] })
      : await client.readContract({ address: ENS_REGISTRY, abi: v1Abi, functionName: "resolver", args: [namehash(plan.name)] })
  return isAddressEqual(now, plan.to.address)
}
