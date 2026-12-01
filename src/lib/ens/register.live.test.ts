import { describe, expect, it } from "vitest"
import { type Address, type Hex, createPublicClient, decodeFunctionResult, encodeAbiParameters, encodeFunctionData, erc20Abi, http, keccak256, labelhash, namehash, parseAbi, parseUnits, toBytes, toHex } from "viem"
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts"
import { packetToBytes } from "viem/ens"
import { mainnet } from "viem/chains"
import { addresses } from "ens-budget"
import { REGISTER, approveCall, commitCall, makeCommitment, randomSecret, recordWrites, registerCall, setupCall, sharedResolver, fetchLimits, fetchAvailability, quoteRegistration } from "./register"

/**
 * A whole registration rehearsed on mainnet state with eth_simulateV1, nothing sent: a fresh wallet
 * holding DAI commits (with the approval and its shared resolver, records written at deploy) in one
 * block, registers in a block 61 s later, then the name is read back through the Universal Resolver.
 * Only runs with LIVE=1. RPC: LIVE_RPC, else a public endpoint that serves eth_simulateV1.
 */
describe.runIf(process.env.LIVE === "1")("registration, simulated on mainnet", () => {
  it("commits, waits a minute of chain time and registers onto the shared resolver", async () => {
    const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://eth.drpc.org", { timeout: 60_000 }) })
    const owner = privateKeyToAccount(generatePrivateKey()).address
    const label = `recordsxyz-sim-${Math.random().toString(36).slice(2, 10)}`
    const name = `${label}.eth`
    const dai = addresses[1].dai as Address

    const limits = await fetchLimits(client)
    expect(limits.minCommitmentAge).toBe(60n)
    expect(await fetchAvailability(client, label)).toEqual({ valid: true, available: true })
    const duration = 365n * 86_400n
    const quote = await quoteRegistration(client, label, duration, dai)
    expect(quote.premium).toBe(0n)

    const resolver = await sharedResolver(client, owner)
    expect(resolver.deployed).toBe(false)
    const reg = { label, owner, secret: randomSecret(), resolver: resolver.address, duration }
    const writes = recordWrites(name, owner, { "text:description": "simulated by records.xyz" })

    // DAI keeps balances in slot 2; give the fresh wallet exactly the quote
    const daiSlot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [owner, 2n]))
    const block = await client.getBlock()
    const calls = (list: { to: Address; data: Hex }[]) => list.map((c) => ({ account: owner, to: c.to, data: c.data }))

    const ur = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe" as Address
    const urAbi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes, address)"])
    const dns = toHex(packetToBytes(name))
    const ask = (data: Hex) => ({ to: ur, data: encodeFunctionData({ abi: urAbi, functionName: "resolve", args: [dns, data] }) })
    const addrAsk = encodeFunctionData({ abi: parseAbi(["function addr(bytes32) view returns (address)"]), functionName: "addr", args: [namehash(name)] })
    const textAsk = encodeFunctionData({ abi: parseAbi(["function text(bytes32, string) view returns (string)"]), functionName: "text", args: [namehash(name), "description"] })
    const stateAbi = parseAbi(["function getState(uint256) view returns ((uint8 status, uint64 expiry, address latestOwner, uint256 tokenId, uint256 resource))"])
    const ethRegistry = "0xf60aba43E1f7F3DAB1186Ff03B561401C9Df85E2" as Address

    const [first, second] = await client.simulateBlocks({
      blocks: [
        {
          blockOverrides: { time: block.timestamp + 60n },
          stateOverrides: [{ address: owner, balance: parseUnits("1", 18) }, { address: dai, stateDiff: [{ slot: daiSlot, value: toHex(quote.amount, { size: 32 }) }] }],
          // what one batch sends before the wait: approve, commit, the shared resolver with the records
          calls: calls([approveCall(dai, quote.amount), commitCall(makeCommitment(reg)), setupCall(owner, resolver, writes)]),
        },
        {
          blockOverrides: { time: block.timestamp + 60n + limits.minCommitmentAge + 1n },
          calls: [
            ...calls([registerCall(reg, dai)]),
            { account: owner, ...ask(addrAsk) },
            { account: owner, ...ask(textAsk) },
            { account: owner, to: dai, data: encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [owner] }) },
            { account: owner, to: ethRegistry, data: encodeFunctionData({ abi: stateAbi, functionName: "getState", args: [BigInt(keccak256(toBytes(label)))] }) },
          ],
        },
      ],
    })

    for (const [i, r] of first.calls.entries()) expect(r.status, `before the wait, call ${i}: ${JSON.stringify(r.error ?? "")}`).toBe("success")
    for (const [i, r] of second.calls.entries()) expect(r.status, `after the wait, call ${i}: ${JSON.stringify(r.error ?? "")}`).toBe("success")

    const unwrap = (data: Hex) => decodeFunctionResult({ abi: urAbi, functionName: "resolve", data })
    const [addrBytes, servedBy] = unwrap(second.calls[1].data)
    expect(servedBy.toLowerCase()).toBe(resolver.address.toLowerCase())
    expect(decodeFunctionResult({ abi: parseAbi(["function addr(bytes32) view returns (address)"]), functionName: "addr", data: addrBytes }).toLowerCase()).toBe(owner.toLowerCase())
    const [textBytes] = unwrap(second.calls[2].data)
    expect(decodeFunctionResult({ abi: parseAbi(["function text(bytes32, string) view returns (string)"]), functionName: "text", data: textBytes })).toBe("simulated by records.xyz")
    // charged exactly the quote: nothing left
    expect(BigInt(second.calls[3].data)).toBe(0n)
    const state = decodeFunctionResult({ abi: stateAbi, functionName: "getState", data: second.calls[4].data })
    expect(state.status).toBe(2)
    expect(state.latestOwner.toLowerCase()).toBe(owner.toLowerCase())
    console.log({ name, owner, resolver: resolver.address, paid: quote.amount.toString(), expiry: state.expiry.toString(), labelhash: labelhash(label) })
    expect(REGISTER.registrar).toBe(addresses[1].ethRegistrar)
  }, 120_000)

  it("writes records on an existing shared resolver during the wait (no batching)", async () => {
    const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://eth.drpc.org", { timeout: 60_000 }) })
    // a wallet whose shared resolver is already deployed (it holds enscodes.eth)
    const owner = "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6" as Address
    const label = `recordsxyz-sim-${Math.random().toString(36).slice(2, 10)}`
    const name = `${label}.eth`
    const dai = addresses[1].dai as Address
    const duration = 365n * 86_400n
    const quote = await quoteRegistration(client, label, duration, dai)
    const resolver = await sharedResolver(client, owner)
    expect(resolver.deployed).toBe(true)
    const reg = { label, owner, secret: randomSecret(), resolver: resolver.address, duration }
    const setup = setupCall(owner, resolver, recordWrites(name, owner, { "text:url": "https://records.xyz" }))
    expect(setup.to.toLowerCase()).toBe(resolver.address.toLowerCase())

    const daiSlot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [owner, 2n]))
    const block = await client.getBlock()
    const t0 = block.timestamp + 60n
    const one = (c: { to: Address; data: Hex }) => ({ account: owner, to: c.to, data: c.data })
    const ur = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe" as Address
    const urAbi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes, address)"])
    const textAsk = encodeFunctionData({ abi: parseAbi(["function text(bytes32, string) view returns (string)"]), functionName: "text", args: [namehash(name), "url"] })

    const blocks = await client.simulateBlocks({
      blocks: [
        { blockOverrides: { time: t0 }, stateOverrides: [{ address: dai, stateDiff: [{ slot: daiSlot, value: toHex(quote.amount, { size: 32 }) }] }], calls: [one(approveCall(dai, quote.amount))] },
        { blockOverrides: { time: t0 + 12n }, calls: [one(commitCall(makeCommitment(reg)))] },
        // during the wait
        { blockOverrides: { time: t0 + 24n }, calls: [one(setup)] },
        { blockOverrides: { time: t0 + 12n + 61n }, calls: [one(registerCall(reg, dai)), { account: owner, to: ur, data: encodeFunctionData({ abi: urAbi, functionName: "resolve", args: [toHex(packetToBytes(name)), textAsk] }) }] },
      ],
    })
    for (const [b, blk] of blocks.entries()) for (const [i, r] of blk.calls.entries()) expect(r.status, `block ${b} call ${i}: ${JSON.stringify(r.error ?? "")}`).toBe("success")
    const [textBytes] = decodeFunctionResult({ abi: urAbi, functionName: "resolve", data: blocks[3].calls[1].data })
    expect(decodeFunctionResult({ abi: parseAbi(["function text(bytes32, string) view returns (string)"]), functionName: "text", data: textBytes })).toBe("https://records.xyz")
  }, 120_000)

  it("refuses to register before the commitment is a minute old", async () => {
    const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://eth.drpc.org", { timeout: 60_000 }) })
    const owner = privateKeyToAccount(generatePrivateKey()).address
    const label = `recordsxyz-sim-${Math.random().toString(36).slice(2, 10)}`
    const dai = addresses[1].dai as Address
    const duration = 365n * 86_400n
    const quote = await quoteRegistration(client, label, duration, dai)
    const resolver = await sharedResolver(client, owner)
    const reg = { label, owner, secret: randomSecret(), resolver: resolver.address, duration }
    const daiSlot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [owner, 2n]))
    const t0 = (await client.getBlock()).timestamp + 60n
    const one = (c: { to: Address; data: Hex }) => ({ account: owner, to: c.to, data: c.data })
    const blocks = await client.simulateBlocks({
      blocks: [
        { blockOverrides: { time: t0 }, stateOverrides: [{ address: dai, stateDiff: [{ slot: daiSlot, value: toHex(quote.amount, { size: 32 }) }] }], calls: [one(approveCall(dai, quote.amount)), one(commitCall(makeCommitment(reg))), one(setupCall(owner, resolver, recordWrites(`${label}.eth`, owner)))] },
        { blockOverrides: { time: t0 + 30n }, calls: [one(registerCall(reg, dai))] },
      ],
    })
    expect(blocks[1].calls[0].status).toBe("failure")
  }, 120_000)
})

describe.runIf(process.env.LIVE === "1")("who can hold an ENSv2 name", () => {
  it("accepts EIP-7702 wallets that take ERC-1155 tokens without ERC-165, and plain accounts", async () => {
    const { canHoldNames } = await import("./register")
    const client = createPublicClient({ chain: mainnet, transport: http(process.env.LIVE_RPC ?? "https://ethereum-rpc.publicnode.com") })
    expect(await canHoldNames(client, "0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6")).toBe(true)
    expect(await canHoldNames(client, privateKeyToAccount(generatePrivateKey()).address)).toBe(true)
    // the USDC token contract doesn't take ERC-1155 tokens
    expect(await canHoldNames(client, "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48")).toBe(false)
  }, 60_000)
})
