import { type Address, type Hex, type PublicClient, bytesToHex, concat, encodeAbiParameters, encodeFunctionData, erc20Abi, getContractAddress, keccak256, stringToHex, zeroAddress } from "viem"
import { addresses } from "ens-budget"
import { REFERRER } from "./referrer"
import { buildPublishCalls, encodeMulticall } from "./write"
import { addressDef, encodeValue } from "@/lib/records"

/**
 * Registering a .eth name on ENSv2, straight against the contracts (no SDK).
 *
 * 1. commit(commitment): commitment = keccak256(abi.encode(label, owner, secret, subregistry,
 *    resolver, duration, referrer)). The duration and resolver are fixed from here; the payment
 *    token is not part of it.
 * 2. wait at least MIN_COMMITMENT_AGE (60 s) of chain time, at most MAX_COMMITMENT_AGE (24 h)
 * 3. register(label, owner, secret, subregistry, resolver, duration, token, referrer), paid in USDC
 *    or DAI through an approval for exactly the quote: a premium only falls while it decays.
 *
 * The name goes on the owner's shared PermissionedResolver, the one the ENS app uses: a proxy the
 * owner deploys from the VerifiableFactory with salt keccak256(abi.encode(keccak256("OwnedResolver"),
 * owner, 0)), so its address is known before the commit (it is part of the commitment). Its first
 * deployment writes the name's records in `initialize`; later names write theirs with `multicall`.
 * Neither needs the name registered yet, so both can go before or during the wait.
 */

export const REGISTER = {
  registrar: addresses[1].ethRegistrar,
  verifiableFactory: "0x77510ba162dfeA3d8989E3f0928a691B345730D2",
  permissionedResolver: "0x565b0F456a04Ac9b48758190e90030623Cff57C5",
} as const satisfies Record<string, Address>

/** every role, the mask the ENS app gives an owner on its shared resolver */
export const ALL_ROLES = 0x1111111111111111111111111111111111111111111111111111111111111111n

/** what a contract returns from onERC1155Received to accept a token: ENSv2 names are ERC-1155 tokens */
const ERC1155_ACCEPTED = "0xf23a6e61"
export const ETH_REGISTRY = "0xf60aba43E1f7F3DAB1186Ff03B561401C9Df85E2"

const registrarAbi = [
  { type: "function", name: "commit", stateMutability: "nonpayable", inputs: [{ name: "commitment", type: "bytes32" }], outputs: [] },
  { type: "function", name: "commitmentAt", stateMutability: "view", inputs: [{ name: "commitment", type: "bytes32" }], outputs: [{ name: "commitTime", type: "uint64" }] },
  { type: "function", name: "isAvailable", stateMutability: "view", inputs: [{ name: "label", type: "string" }], outputs: [{ type: "bool" }] },
  {
    type: "function",
    name: "getRegisterPrice",
    stateMutability: "view",
    inputs: [{ name: "label", type: "string" }, { name: "duration", type: "uint64" }, { name: "paymentToken", type: "address" }],
    outputs: [{ name: "base", type: "uint256" }, { name: "premium", type: "uint256" }],
  },
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [
      { name: "label", type: "string" },
      { name: "owner", type: "address" },
      { name: "secret", type: "bytes32" },
      { name: "subregistry", type: "address" },
      { name: "resolver", type: "address" },
      { name: "duration", type: "uint64" },
      { name: "paymentToken", type: "address" },
      { name: "referrer", type: "bytes32" },
    ],
    outputs: [{ name: "tokenId", type: "uint256" }],
  },
  { type: "function", name: "rentPriceOracle", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "MIN_COMMITMENT_AGE", stateMutability: "view", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "function", name: "MAX_COMMITMENT_AGE", stateMutability: "view", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "function", name: "MIN_REGISTER_DURATION", stateMutability: "view", inputs: [], outputs: [{ type: "uint64" }] },
  { type: "error", name: "CommitmentTooNew", inputs: [{ name: "commitment", type: "bytes32" }, { name: "validFrom", type: "uint64" }, { name: "blockTimestamp", type: "uint64" }] },
  { type: "error", name: "CommitmentTooOld", inputs: [{ name: "commitment", type: "bytes32" }, { name: "validTo", type: "uint64" }, { name: "blockTimestamp", type: "uint64" }] },
  { type: "error", name: "DurationTooShort", inputs: [{ name: "duration", type: "uint64" }, { name: "minDuration", type: "uint64" }] },
  { type: "error", name: "InvalidOwner", inputs: [] },
  { type: "error", name: "NameNotAvailable", inputs: [{ name: "label", type: "string" }] },
  { type: "error", name: "UnexpiredCommitmentExists", inputs: [{ name: "commitment", type: "bytes32" }] },
] as const

const oracleAbi = [{ type: "function", name: "isValid", stateMutability: "view", inputs: [{ name: "label", type: "string" }], outputs: [{ type: "bool" }] }] as const

const factoryAbi = [
  { type: "function", name: "proxyLogic", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  {
    type: "function",
    name: "deployProxy",
    stateMutability: "nonpayable",
    inputs: [{ name: "implementation", type: "address" }, { name: "salt", type: "uint256" }, { name: "data", type: "bytes" }],
    outputs: [{ name: "proxy", type: "address" }],
  },
] as const

const initializeAbi = [
  {
    type: "function",
    name: "initialize",
    stateMutability: "nonpayable",
    inputs: [
      { name: "grants", type: "tuple[]", components: [{ name: "account", type: "address" }, { name: "roleBitmap", type: "uint256" }] },
      { name: "calls", type: "bytes[]" },
    ],
    outputs: [],
  },
] as const

const receiverAbi = [
  {
    type: "function",
    name: "onERC1155Received",
    stateMutability: "nonpayable",
    inputs: [{ name: "operator", type: "address" }, { name: "from", type: "address" }, { name: "id", type: "uint256" }, { name: "value", type: "uint256" }, { name: "data", type: "bytes" }],
    outputs: [{ type: "bytes4" }],
  },
] as const

export type Call = { to: Address; data: Hex }

// ---------------------------------------------------------------------------------- the commitment

/** The options a commitment fixes. Resuming must use exactly these. */
export type Registration = {
  label: string
  owner: Address
  secret: Hex
  resolver: Address
  duration: bigint
}

export const randomSecret = (): Hex => bytesToHex(crypto.getRandomValues(new Uint8Array(32)))

export const makeCommitment = (r: Registration): Hex =>
  keccak256(
    encodeAbiParameters(
      [{ type: "string" }, { type: "address" }, { type: "bytes32" }, { type: "address" }, { type: "address" }, { type: "uint64" }, { type: "bytes32" }],
      [r.label, r.owner, r.secret, zeroAddress, r.resolver, r.duration, REFERRER]
    )
  )

export const commitCall = (commitment: Hex): Call => ({ to: REGISTER.registrar, data: encodeFunctionData({ abi: registrarAbi, functionName: "commit", args: [commitment] }) })

export const registerCall = (r: Registration, token: Address): Call => ({
  to: REGISTER.registrar,
  data: encodeFunctionData({ abi: registrarAbi, functionName: "register", args: [r.label, r.owner, r.secret, zeroAddress, r.resolver, r.duration, token, REFERRER] }),
})

export const approveCall = (token: Address, amount: bigint): Call => ({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [REGISTER.registrar, amount] }) })

// ---------------------------------------------------------------------------------- the shared resolver

/** VerifiableFactory salt of an owner's shared resolver, as the ENS app derives it */
export const ownedResolverSalt = (owner: Address) =>
  BigInt(keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "address" }, { type: "uint256" }], [keccak256(stringToHex("OwnedResolver")), owner, 0n])))

/** The CREATE2 address of a VerifiableFactory proxy: the factory mixes the deployer into the salt. */
export function predictProxyAddress({ factory, proxyLogic, deployer, salt }: { factory: Address; proxyLogic: Address; deployer: Address; salt: bigint }): Address {
  const outerSalt = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [deployer, salt]))
  const bytecode = concat(["0x3d604d80600a3d3981f3363d3d373d3d3d363d73", proxyLogic, "0x5af43d82803e903d91602b57fd5bf3", outerSalt])
  return getContractAddress({ bytecode, from: factory, opcode: "CREATE2", salt: outerSalt })
}

export type SharedResolver = { address: Address; deployed: boolean }

/** The owner's shared resolver: where it is, and whether the owner has deployed it yet. */
export async function sharedResolver(client: PublicClient, owner: Address): Promise<SharedResolver> {
  const proxyLogic = await client.readContract({ address: REGISTER.verifiableFactory, abi: factoryAbi, functionName: "proxyLogic" })
  const address = predictProxyAddress({ factory: REGISTER.verifiableFactory, proxyLogic, deployer: owner, salt: ownedResolverSalt(owner) })
  const code = await client.getCode({ address })
  return { address, deployed: !!code && code !== "0x" }
}

/**
 * The record writes for a name on a PermissionedResolver (name-keyed setters), from stored values
 * by record id ("text:description" → "gm", "addr:60" → address bytes). The eth address record is
 * always the owner.
 */
export function recordWrites(name: string, owner: Address, records: Record<string, string> = {}): Hex[] {
  const eth = addressDef(60)
  const all = { ...records, [eth.id]: encodeValue(eth, owner) }
  const clean = Object.fromEntries(Object.entries(all).filter(([, v]) => v !== "" && v !== "0x"))
  return buildPublishCalls(name, { listings: {}, proofs: [], removals: [], records: clean }, "name")
}

/**
 * The call that puts the name's records in place before it is registered: deploying the owner's
 * shared resolver with them (first name), or a multicall on it (later names). Both are sent by the
 * owner: the deploy because the address depends on its sender, the writes because the owner holds
 * every role.
 */
export function setupCall(owner: Address, resolver: SharedResolver, writes: Hex[]): Call {
  if (resolver.deployed) return { to: resolver.address, data: encodeMulticall(writes) }
  const init = encodeFunctionData({ abi: initializeAbi, functionName: "initialize", args: [[{ account: owner, roleBitmap: ALL_ROLES }], writes] })
  return {
    to: REGISTER.verifiableFactory,
    data: encodeFunctionData({ abi: factoryAbi, functionName: "deployProxy", args: [REGISTER.permissionedResolver, ownedResolverSalt(owner), init] }),
  }
}

// ---------------------------------------------------------------------------------- reads

export type RegisterLimits = { minCommitmentAge: bigint; maxCommitmentAge: bigint; minDuration: bigint }

export async function fetchLimits(client: PublicClient): Promise<RegisterLimits> {
  const [minCommitmentAge, maxCommitmentAge, minDuration] = await Promise.all([
    client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "MIN_COMMITMENT_AGE" }),
    client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "MAX_COMMITMENT_AGE" }),
    client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "MIN_REGISTER_DURATION" }),
  ])
  return { minCommitmentAge: BigInt(minCommitmentAge), maxCommitmentAge: BigInt(maxCommitmentAge), minDuration: BigInt(minDuration) }
}

/** Can this label be registered right now: valid for the oracle (length and characters) and free. */
export async function fetchAvailability(client: PublicClient, label: string): Promise<{ valid: boolean; available: boolean }> {
  const oracle = await client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "rentPriceOracle" })
  const [valid, available] = await Promise.all([
    client.readContract({ address: oracle, abi: oracleAbi, functionName: "isValid", args: [label] }),
    client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "isAvailable", args: [label] }),
  ])
  return { valid, available }
}

export type RegisterQuote = { label: string; duration: bigint; token: Address; base: bigint; premium: bigint; amount: bigint }

/** The price the registrar charges, confirmed by the registrar: the base for the term plus any premium. */
export async function quoteRegistration(client: PublicClient, label: string, duration: bigint, token: Address): Promise<RegisterQuote> {
  const [base, premium] = await client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "getRegisterPrice", args: [label, duration, token] })
  return { label, duration, token, base, premium, amount: base + premium }
}

export type CommitmentStatus = { state: "none" } | { state: "waiting"; readyAt: bigint } | { state: "ready"; expiresAt: bigint } | { state: "expired" }

/** Where a commitment is in its window, by chain time. */
export async function commitmentStatus(client: PublicClient, commitment: Hex, limits: RegisterLimits): Promise<CommitmentStatus> {
  const [at, block] = await Promise.all([
    client.readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "commitmentAt", args: [commitment] }),
    client.getBlock(),
  ])
  return statusAt(BigInt(at), block.timestamp, limits)
}

export function statusAt(committedAt: bigint, now: bigint, limits: RegisterLimits): CommitmentStatus {
  if (committedAt === 0n) return { state: "none" }
  const readyAt = committedAt + limits.minCommitmentAge
  const expiresAt = committedAt + limits.maxCommitmentAge
  if (now >= expiresAt) return { state: "expired" }
  if (now < readyAt) return { state: "waiting", readyAt }
  return { state: "ready", expiresAt }
}

/**
 * Can `owner` hold an ENSv2 name? A plain account can. A contract (a smart account, or an account
 * with EIP-7702 code) must take ERC-1155 tokens, or `register` reverts after the commit was paid for.
 * It is asked exactly what the .eth registry asks on minting: `onERC1155Received`, from the registry.
 * (Many 7702 delegates accept tokens without implementing ERC-165, so `supportsInterface` is no guide.)
 */
export async function canHoldNames(client: PublicClient, owner: Address): Promise<boolean> {
  const code = await client.getCode({ address: owner })
  if (!code || code === "0x") return true
  const data = encodeFunctionData({ abi: receiverAbi, functionName: "onERC1155Received", args: [ETH_REGISTRY, zeroAddress, 1n, 1n, "0x"] })
  const res = await client.call({ account: ETH_REGISTRY, to: owner, data }).catch(() => null)
  return !!res?.data && res.data.slice(0, 10).toLowerCase() === ERC1155_ACCEPTED
}

export { registrarAbi }
