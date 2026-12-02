import { describe, expect, it } from "vitest"
import { decodeFunctionData, encodeAbiParameters, keccak256, parseAbi } from "viem"
import { REFERRER } from "./referrer"
import { ALL_ROLES, REGISTER, makeCommitment, ownedResolverSalt, predictProxyAddress, recordWrites, registerCall, setupCall, statusAt } from "./register"

const FACTORY = REGISTER.verifiableFactory
// VerifiableFactory.proxyLogic() on mainnet
const PROXY_LOGIC = "0x8E77da0dAb32EfCc1C75e0Bd0e17680EBe0b1414"
const OWNER = "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6"

describe("registration building blocks", () => {
  it("finds a wallet's shared resolver where the ENS app put it", () => {
    // deployed on mainnet, and the resolver enscodes.eth (registered on ENSv2 by this wallet) uses
    expect(predictProxyAddress({ factory: FACTORY, proxyLogic: PROXY_LOGIC, deployer: OWNER, salt: ownedResolverSalt(OWNER) })).toBe("0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc")
  })

  it("hashes the commitment over label, owner, secret, subregistry, resolver, duration and referrer", () => {
    const r = { label: "alice", owner: OWNER, secret: `0x${"11".repeat(32)}`, resolver: "0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc", duration: 31_536_000n } as const
    const expected = keccak256(
      encodeAbiParameters(
        [{ type: "string" }, { type: "address" }, { type: "bytes32" }, { type: "address" }, { type: "address" }, { type: "uint64" }, { type: "bytes32" }],
        [r.label, r.owner, r.secret, "0x0000000000000000000000000000000000000000", r.resolver, r.duration, REFERRER]
      )
    )
    expect(makeCommitment(r)).toBe(expected)
    // the duration is part of it: a different term is a different commitment
    expect(makeCommitment({ ...r, duration: r.duration * 2n })).not.toBe(expected)
  })

  it("registers with records.xyz as referrer", () => {
    const r = { label: "alice", owner: OWNER, secret: `0x${"11".repeat(32)}`, resolver: "0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc", duration: 31_536_000n } as const
    const call = registerCall(r, "0x6B175474E89094C44Da98b954EedeAC495271d0F")
    const abi = parseAbi(["function register(string,address,bytes32,address,address,uint64,address,bytes32) returns (uint256)"])
    const { args } = decodeFunctionData({ abi, data: call.data })
    expect(args[7].toLowerCase()).toBe(REFERRER.toLowerCase())
    expect(REFERRER.toLowerCase()).toBe("0x000000000000000000000000bc9c9a6fd4db085a653a6bb72c5c4088621c5308")
  })

  it("always points the name at its owner", () => {
    const writes = recordWrites("alice.eth", OWNER, { "text:description": "gm" })
    expect(writes).toHaveLength(2)
    // empty values are left out, not written as clears
    expect(recordWrites("alice.eth", OWNER, { "text:url": "" })).toHaveLength(1)
  })

  it("deploys the shared resolver the first time, with every role for the owner, and writes to it after", () => {
    const writes = recordWrites("alice.eth", OWNER)
    const first = setupCall(OWNER, { address: "0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc", deployed: false }, writes)
    expect(first.to).toBe(FACTORY)
    const { args } = decodeFunctionData({ abi: parseAbi(["function deployProxy(address,uint256,bytes) returns (address)"]), data: first.data })
    expect(args[0]).toBe(REGISTER.permissionedResolver)
    expect(args[1]).toBe(ownedResolverSalt(OWNER))
    const init = decodeFunctionData({ abi: parseAbi(["struct Grant { address account; uint256 roleBitmap; }", "function initialize(Grant[] grants, bytes[] calls)"]), data: args[2] })
    expect(init.args[0].map((g) => ({ account: g.account.toLowerCase(), roleBitmap: g.roleBitmap }))).toEqual([{ account: OWNER.toLowerCase(), roleBitmap: ALL_ROLES }])
    expect(init.args[1].map((c) => c.toLowerCase())).toEqual(writes.map((c) => c.toLowerCase()))

    const later = setupCall(OWNER, { address: "0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc", deployed: true }, writes)
    expect(later.to).toBe("0x5F9BfD363b4f30152492a3733D52e8E7d2AC80cc")
  })

  it("places a commitment in its window by chain time", () => {
    const limits = { minCommitmentAge: 60n, maxCommitmentAge: 86_400n, minDuration: 2_419_200n }
    expect(statusAt(0n, 1000n, limits)).toEqual({ state: "none" })
    expect(statusAt(1000n, 1030n, limits)).toEqual({ state: "waiting", readyAt: 1060n })
    expect(statusAt(1000n, 1060n, limits)).toEqual({ state: "ready", expiresAt: 87_400n })
    expect(statusAt(1000n, 87_400n, limits)).toEqual({ state: "expired" })
  })
})
