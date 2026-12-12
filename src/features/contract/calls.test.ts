import { describe, expect, it } from "vitest"
import { decodeFunctionData, encodeFunctionData } from "viem"
import { HOME, homeRegistrarAbi, preApprovedSignature, safeAbi, safeExecArgs, setNameData, setNameForAddrData } from "./calls"

const contract = "0x61cC5a4aa6748E55b89E8a6d49366DA96598a804"
const safe = "0xbc9c0000000000000000000000000000000c5308"
const signer = "0x00000000000000000000000000000000000A11cE"
const resolver = "0x231b0Ee14048e9dCcD1d247744d114a4EB5E8E63"

describe("contract names calls", () => {
  it("encodes setNameForAddr(addr, owner, resolver, name)", () => {
    const data = setNameForAddrData(contract, safe, resolver, "enscodes.eth")
    expect(data.slice(0, 10)).toBe("0x7a806d6b")
    const d = decodeFunctionData({ abi: homeRegistrarAbi, data })
    expect(d.functionName).toBe("setNameForAddr")
    expect(d.args.map((a) => a.toLowerCase())).toEqual([contract, safe, resolver, "enscodes.eth"].map((a) => a.toLowerCase()))
  })

  it("encodes setName(name), the call a Safe makes to name itself", () => {
    const data = setNameData("wallet.ensdao.eth")
    expect(data.slice(0, 10)).toBe("0xc47f0027")
    const d = decodeFunctionData({ abi: homeRegistrarAbi, data })
    expect(d.functionName).toBe("setName")
    expect(d.args).toEqual(["wallet.ensdao.eth"])
  })

  it("pre-approves with r = sender, s = 0, v = 1", () => {
    const sig = preApprovedSignature(signer)
    expect(sig.toLowerCase()).toBe(`0x000000000000000000000000${signer.slice(2).toLowerCase()}${"0".repeat(64)}01`)
    expect((sig.length - 2) / 2).toBe(65)
  })

  it("routes the registrar call through the Safe with no value, gas refund or delegatecall", () => {
    const inner = setNameForAddrData(contract, safe, resolver, "enscodes.eth")
    const data = encodeFunctionData({ abi: safeAbi, functionName: "execTransaction", args: safeExecArgs(inner, signer) })
    const d = decodeFunctionData({ abi: safeAbi, data })
    expect(d.functionName).toBe("execTransaction")
    const [to, value, innerData, op, safeTxGas, baseGas, gasPrice, gasToken, refund] = d.args!
    expect(to).toBe(HOME.registrar)
    expect([value, op, safeTxGas, baseGas, gasPrice]).toEqual([0n, 0, 0n, 0n, 0n])
    expect(innerData).toBe(inner)
    expect(gasToken).toBe("0x0000000000000000000000000000000000000000")
    expect(refund).toBe("0x0000000000000000000000000000000000000000")
  })
})
