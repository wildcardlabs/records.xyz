import { type Address, type Hex, type PublicClient, encodeAbiParameters, encodeFunctionData, hexToBigInt, isAddressEqual, keccak256, namehash, stringToHex, zeroAddress } from "viem"
import { ENS_REGISTRY, NAME_WRAPPER, registryAbi } from "./abis"
import { ETH_REGISTRY, type Call, type SharedResolver, canHoldNames, setupCall, sharedResolver } from "./register"
import { indexerGet } from "./bigname"
import { fetchRecordSet } from "./recordset"
import { buildPublishCalls } from "./write"
import { defFromId } from "@/lib/records"

/**
 * Upgrading a .eth name from ENSv1 to ENSv2 (mainnet), straight against the contracts.
 *
 * At ENSv2's launch every v1 .eth name was reserved in the ENSv2 registry. Upgrading claims that
 * reservation: the holder sends the name's v1 token to ENS's UnlockedMigrationController with
 * `safeTransferFrom`, and the data carries `abi.encode(LibMigration.Data(label, owner, subregistry,
 * resolver))`. The controller puts the v1 token in the Graveyard, clears the v1 resolver, and
 * registers the name in ENSv2 to `owner` with the reserved expiry. No approval, no fee.
 *
 * The migration copies no records. A name on one of ENS's public resolvers gets the holder's shared
 * PermissionedResolver (the one the ENS app uses, and registration here) with its records written
 * in first: deployed with them if the holder has never had one, else written with a multicall. Its
 * setters check the resolver's own roles, not the registry, so this goes before the transfer, and in
 * one approval with it where the wallet batches. A name on a custom resolver keeps it, as the ENS
 * app does.
 *
 * Not here, as with the ENS app's own cautions: locked wrapped names (their own controller and
 * registry), names with subnames (they'd be dropped), names in their grace period (extend first).
 * Contracts and sources: github.com/ensdomains/contracts-v2 (deployments/mainnet/addresses.md).
 */
export const UPGRADE = {
  baseRegistrar: "0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85",
  nameWrapper: NAME_WRAPPER[1],
  unlockedMigrationController: "0xaB821Ca676CF2e0790Fa273526a165CFa86aEB64",
  graveyard: "0xDa021A2C1C2F99574D861Ef8c6fA745851BEB7F6",
  /** ENSv2's own list of ENS public resolvers (PermissionedAddressSet) */
  publicResolverSet: "0xfFCedA021CBDF20f1a66ebbef32E49d208cAbf62",
} as const satisfies Record<string, Address>

/** ENS's past public resolvers (ens-contracts v1.7.0); the on-chain set lists only the newest */
const PAST_PUBLIC_RESOLVERS: Address[] = [
  "0x231b0Ee14048e9dCcD1d247744d114a4EB5E8E63",
  "0x4976fb03C32e5B8cfe2b6cCB31c09Ba78EBaBa41",
  "0xDaaF96c344f63131acadD0Ea35170E7892d3dfBA",
  "0x226159d592E2b063810a10Ebf6dcbADA94Ed68b8",
  "0x1da022710dF5002339274AaDEe8D58218e9D6AB5",
  "0x5FfC014343cd971B7eb70732021E26C35B744cc4",
  "0xF29100983E058B709F3D539b0c765937B804AC15",
]

const GRACE = 90n * 86_400n
const CANNOT_UNWRAP = 1
const CANNOT_TRANSFER = 4

const baseRegistrarAbi = [
  { type: "function", name: "nameExpires", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "address" }] },
  {
    type: "function",
    name: "safeTransferFrom",
    stateMutability: "nonpayable",
    inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "tokenId", type: "uint256" }, { name: "data", type: "bytes" }],
    outputs: [],
  },
] as const
const wrapperAbi = [
  { type: "function", name: "getData", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "owner", type: "address" }, { name: "fuses", type: "uint32" }, { name: "expiry", type: "uint64" }] },
  {
    type: "function",
    name: "safeTransferFrom",
    stateMutability: "nonpayable",
    inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "id", type: "uint256" }, { name: "amount", type: "uint256" }, { name: "data", type: "bytes" }],
    outputs: [],
  },
] as const
const resolverOfAbi = [{ type: "function", name: "resolver", stateMutability: "view", inputs: [{ name: "node", type: "bytes32" }], outputs: [{ type: "address" }] }] as const
const stateAbi = [
  {
    type: "function",
    name: "getState",
    stateMutability: "view",
    inputs: [{ name: "anyId", type: "uint256" }],
    outputs: [{ type: "tuple", components: [{ name: "status", type: "uint8" }, { name: "expiry", type: "uint64" }, { name: "latestOwner", type: "address" }, { name: "tokenId", type: "uint256" }, { name: "resource", type: "uint256" }] }],
  },
] as const
const addressSetAbi = [{ type: "function", name: "includes", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "bool" }] }] as const
const oldRecordsAbi = [
  { type: "function", name: "pubkey", stateMutability: "view", inputs: [{ name: "node", type: "bytes32" }], outputs: [{ name: "x", type: "bytes32" }, { name: "y", type: "bytes32" }] },
  { type: "function", name: "ABI", stateMutability: "view", inputs: [{ name: "node", type: "bytes32" }, { name: "contentTypes", type: "uint256" }], outputs: [{ type: "uint256" }, { type: "bytes" }] },
] as const

/** `LibMigration.Data` */
const migrationData = { type: "tuple", components: [{ name: "label", type: "string" }, { name: "owner", type: "address" }, { name: "subregistry", type: "address" }, { name: "resolver", type: "address" }] } as const

/** ENSv2 registry status: 0 available, 1 reserved (still on v1), 2 registered (upgraded or new on v2) */
export const V2_STATUS = { available: 0, reserved: 1, registered: 2 } as const

export type UpgradeBlock =
  | { why: "not-reserved" }
  | { why: "expired" }
  | { why: "grace"; graceEnds: number }
  | { why: "not-holder"; holder: Address }
  | { why: "locked" }
  | { why: "cannot-transfer" }
  | { why: "subnames"; count: number }
  | { why: "subnames-unknown" }
  | { why: "cannot-receive" }

export type UpgradePlan = {
  name: string
  label: string
  holder: Address
  wrapped: boolean
  /** where its records are now, and what that means */
  resolverKind: "public" | "custom" | "none"
  oldResolver: Address
  /** the resolver it gets: the holder's shared resolver, or the custom one it keeps */
  newResolver: Address
  shared: SharedResolver | null
  /** records copied to the shared resolver, stored form by record id */
  records: Record<string, string>
  /** records the old resolver holds that can't be carried */
  dropped: string[]
  /** the v1 manager, when it isn't the holder: it loses access */
  manager: Address | null
  /** when the name runs out now, on ENSv1 */
  v1Expiry: number
  /** when it runs out once upgraded: its ENSv2 reservation, which added 62 days to the v1 date */
  expiry: number
}

export type UpgradeCheck =
  | { kind: "upgraded" }
  | { kind: "blocked"; block: UpgradeBlock }
  | { kind: "ready"; plan: UpgradePlan }

const isEth2ld = (name: string) => name.endsWith(".eth") && name.split(".").length === 2

/** Whether a resolver is one of ENS's public resolvers, whose records are copied rather than kept. */
export async function isPublicResolver(client: PublicClient, resolver: Address): Promise<boolean> {
  if (PAST_PUBLIC_RESOLVERS.some((r) => isAddressEqual(r, resolver))) return true
  return client.readContract({ address: UPGRADE.publicResolverSet, abi: addressSetAbi, functionName: "includes", args: [resolver] }).catch(() => false)
}

/** How many subnames the name has on ENSv1 (any would be dropped), or null when it couldn't be checked. */
async function subnameCount(name: string): Promise<number | null> {
  try {
    const { res } = await indexerGet(1, `/names/${name}/subnames`)
    if (!res.ok) return null
    const body = (await res.json()) as { data?: unknown[]; page?: { total_count?: number } }
    return body.page?.total_count ?? body.data?.length ?? null
  } catch {
    return null
  }
}

/**
 * Can `account` upgrade `name` to ENSv2 now, and if so exactly what will happen. Reads the ENSv2
 * reservation, the v1 token (wrapped or not, its fuses and expiry), the resolver, the subnames and
 * the records to carry. `account` is the connected wallet; it must hold the name's token.
 */
export async function checkUpgrade(client: PublicClient, name: string, account: Address): Promise<UpgradeCheck | null> {
  if (!isEth2ld(name)) return null
  const label = name.slice(0, -4)
  const labelhash = keccak256(stringToHex(label))
  const node = namehash(name)
  const id = hexToBigInt(labelhash)

  const [state, registryOwner, oldResolver, expires] = await Promise.all([
    client.readContract({ address: ETH_REGISTRY, abi: stateAbi, functionName: "getState", args: [id] }),
    client.readContract({ address: ENS_REGISTRY, abi: registryAbi, functionName: "owner", args: [node] }) as Promise<Address>,
    client.readContract({ address: ENS_REGISTRY, abi: resolverOfAbi, functionName: "resolver", args: [node] }),
    client.readContract({ address: UPGRADE.baseRegistrar, abi: baseRegistrarAbi, functionName: "nameExpires", args: [id] }),
  ])
  if (state.status === V2_STATUS.registered) return { kind: "upgraded" }
  if (state.status !== V2_STATUS.reserved) return { kind: "blocked", block: { why: "not-reserved" } }

  const now = BigInt(Math.floor(Date.now() / 1000))
  if (expires + GRACE <= now) return { kind: "blocked", block: { why: "expired" } }
  if (expires <= now) return { kind: "blocked", block: { why: "grace", graceEnds: Number(expires + GRACE) } }

  // who holds the token, wrapped or not
  const wrapped = isAddressEqual(registryOwner, UPGRADE.nameWrapper)
  let holder: Address
  if (wrapped) {
    const [owner, fuses] = await client.readContract({ address: UPGRADE.nameWrapper, abi: wrapperAbi, functionName: "getData", args: [hexToBigInt(node)] })
    holder = owner
    if (fuses & CANNOT_UNWRAP) return { kind: "blocked", block: { why: "locked" } }
    if (fuses & CANNOT_TRANSFER) return { kind: "blocked", block: { why: "cannot-transfer" } }
  } else {
    holder = await client.readContract({ address: UPGRADE.baseRegistrar, abi: baseRegistrarAbi, functionName: "ownerOf", args: [id] })
  }
  if (!isAddressEqual(holder, account)) return { kind: "blocked", block: { why: "not-holder", holder } }

  const [subnames, receives] = await Promise.all([subnameCount(name), canHoldNames(client, holder)])
  if (subnames === null) return { kind: "blocked", block: { why: "subnames-unknown" } }
  if (subnames > 0) return { kind: "blocked", block: { why: "subnames", count: subnames } }
  if (!receives) return { kind: "blocked", block: { why: "cannot-receive" } }

  const resolverKind: UpgradePlan["resolverKind"] = isAddressEqual(oldResolver, zeroAddress) ? "none" : (await isPublicResolver(client, oldResolver)) ? "public" : "custom"
  const shared = resolverKind === "custom" ? null : await sharedResolver(client, holder)
  const records: Record<string, string> = {}
  const dropped: string[] = []
  if (resolverKind === "public") {
    // what the profile shows, read live from the chain (the indexer only says which keys exist)
    const set = await fetchRecordSet(client, name, 1, [], { chainFirst: true })
    for (const [k, v] of Object.entries(set.values)) if (v && v !== "0x" && defFromId(k)) records[k] = v
    const [pubkey, abi] = await Promise.all([
      client.readContract({ address: oldResolver, abi: oldRecordsAbi, functionName: "pubkey", args: [node] }).catch(() => null),
      client.readContract({ address: oldResolver, abi: oldRecordsAbi, functionName: "ABI", args: [node, 0xffn] }).catch(() => null),
    ])
    if (pubkey && (BigInt(pubkey[0]) !== 0n || BigInt(pubkey[1]) !== 0n)) dropped.push("Public key")
    if (abi && abi[0] !== 0n) dropped.push("Contract ABI")
  }
  return {
    kind: "ready",
    plan: {
      name,
      label,
      holder,
      wrapped,
      resolverKind,
      oldResolver,
      newResolver: shared ? shared.address : oldResolver,
      shared,
      records,
      dropped,
      // an unwrapped name's registry owner is its manager; wrapped names have none apart from the holder
      manager: !wrapped && !isAddressEqual(registryOwner, holder) && !isAddressEqual(registryOwner, zeroAddress) ? registryOwner : null,
      v1Expiry: Number(expires),
      expiry: Number(state.expiry),
    },
  }
}

/** The data the controller reads: the name, its ENSv2 owner (the holder), no subregistry, its resolver. */
export const encodeMigrationData = (label: string, owner: Address, resolver: Address): Hex =>
  encodeAbiParameters([migrationData], [{ label, owner, subregistry: zeroAddress, resolver }])

/**
 * The calls, in order: the shared resolver with the records (deploy, or write), when it needs any,
 * then the transfer that upgrades the name. Each is sent by the holder.
 */
export function upgradeCalls(plan: UpgradePlan): Call[] {
  const calls: Call[] = []
  if (plan.shared) {
    const writes = buildPublishCalls(plan.name, { listings: {}, proofs: [], removals: [], records: plan.records }, "name")
    if (!plan.shared.deployed || writes.length) calls.push(setupCall(plan.holder, plan.shared, writes))
  }
  const data = encodeMigrationData(plan.label, plan.holder, plan.newResolver)
  calls.push(
    plan.wrapped
      ? {
          to: UPGRADE.nameWrapper,
          data: encodeFunctionData({ abi: wrapperAbi, functionName: "safeTransferFrom", args: [plan.holder, UPGRADE.unlockedMigrationController, hexToBigInt(namehash(plan.name)), 1n, data] }),
        }
      : {
          to: UPGRADE.baseRegistrar,
          data: encodeFunctionData({ abi: baseRegistrarAbi, functionName: "safeTransferFrom", args: [plan.holder, UPGRADE.unlockedMigrationController, hexToBigInt(keccak256(stringToHex(plan.label))), data] }),
        },
  )
  return calls
}

/** Is the name now registered on ENSv2 (the upgrade landed)? */
export async function isUpgraded(client: PublicClient, label: string): Promise<boolean> {
  const state = await client.readContract({ address: ETH_REGISTRY, abi: stateAbi, functionName: "getState", args: [hexToBigInt(keccak256(stringToHex(label)))] })
  return state.status === V2_STATUS.registered
}
