import { describe, expect, it } from "vitest"
import { type Address, decodeAbiParameters, decodeFunctionData, getAddress, keccak256, namehash, parseAbi, stringToHex, hexToBigInt } from "viem"
import { REGISTER } from "./register"
import { UPGRADE, type UpgradePlan, encodeMigrationData, upgradeCalls } from "./upgrade"

// checksummed, as decoded addresses come back
const holder: Address = getAddress("0x00000000000000000000000000000000000000a1")
const shared: Address = getAddress("0x00000000000000000000000000000000000000b2")
const custom: Address = getAddress("0x00000000000000000000000000000000000000c3")
const plan = (p: Partial<UpgradePlan>): UpgradePlan => ({
  name: "alice.eth",
  label: "alice",
  holder,
  wrapped: false,
  resolverKind: "public",
  oldResolver: "0x231b0Ee14048e9dCcD1d247744d114a4EB5E8E63",
  newResolver: shared,
  shared: { address: shared, deployed: false },
  records: { "text:description": "gm" },
  dropped: [],
  manager: null,
  v1Expiry: 2_000_000_000 - 62 * 86_400,
  expiry: 2_000_000_000,
  ...p,
})
const transfer721 = parseAbi(["function safeTransferFrom(address from, address to, uint256 tokenId, bytes data)"])
const transfer1155 = parseAbi(["function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes data)"])
const dataTuple = [{ type: "tuple", components: [{ name: "label", type: "string" }, { name: "owner", type: "address" }, { name: "subregistry", type: "address" }, { name: "resolver", type: "address" }] }] as const

describe("upgradeCalls", () => {
  it("a first name on a public resolver: deploy the shared resolver with the records, then send the token to the controller", () => {
    const [setup, move] = upgradeCalls(plan({}))
    expect(setup.to).toBe(REGISTER.verifiableFactory)
    expect(move.to).toBe(UPGRADE.baseRegistrar)
    const { args } = decodeFunctionData({ abi: transfer721, data: move.data })
    expect(args[0]).toBe(holder)
    expect(args[1]).toBe(UPGRADE.unlockedMigrationController)
    expect(args[2]).toBe(hexToBigInt(keccak256(stringToHex("alice"))))
    const [md] = decodeAbiParameters(dataTuple, args[3])
    expect(md).toEqual({ label: "alice", owner: holder, subregistry: "0x0000000000000000000000000000000000000000", resolver: shared })
  })

  it("a wrapped name moves through the NameWrapper, by its namehash", () => {
    const [, move] = upgradeCalls(plan({ wrapped: true }))
    expect(move.to).toBe(UPGRADE.nameWrapper)
    const { args } = decodeFunctionData({ abi: transfer1155, data: move.data })
    expect(args[2]).toBe(hexToBigInt(namehash("alice.eth")))
    expect(args[3]).toBe(1n)
  })

  it("an existing shared resolver gets the records with a multicall on it", () => {
    const [setup] = upgradeCalls(plan({ shared: { address: shared, deployed: true } }))
    expect(setup.to).toBe(shared)
  })

  it("an existing shared resolver and nothing to copy: the transfer alone", () => {
    expect(upgradeCalls(plan({ shared: { address: shared, deployed: true }, records: {}, resolverKind: "none" }))).toHaveLength(1)
  })

  it("a custom resolver is kept: the transfer alone, pointing at it", () => {
    const calls = upgradeCalls(plan({ resolverKind: "custom", shared: null, newResolver: custom, oldResolver: custom, records: {} }))
    expect(calls).toHaveLength(1)
    const { args } = decodeFunctionData({ abi: transfer721, data: calls[0].data })
    expect(decodeAbiParameters(dataTuple, args[3])[0].resolver).toBe(custom)
  })

  it("encodes the controller's data as abi.encode(Data)", () => {
    expect(decodeAbiParameters(dataTuple, encodeMigrationData("bob", holder, shared))[0]).toEqual({ label: "bob", owner: holder, subregistry: "0x0000000000000000000000000000000000000000", resolver: shared })
  })
})
