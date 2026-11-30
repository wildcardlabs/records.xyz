import { describe, expect, it } from "vitest"
import { namehash } from "viem"
import { privateKeyToAccount } from "viem/accounts"
import { consentTypedData } from "@/lib/ensip28"
import { checkProof, decodeProofs, encodeProofs, proofsLink } from "./share"

const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d")
const node = namehash("alice.eth")

describe("proof links", () => {
  it("round-trips drafts and checksums addresses", () => {
    const d = { chainId: 8453, account: account.address.toLowerCase() as `0x${string}`, kind: "eoa" as const, expiresAt: "1900000000", signature: "0x1234" as const }
    const back = decodeProofs(encodeProofs([d]))
    expect(back).toEqual([{ ...d, account: account.address, signedAt: 0 }])
    expect(proofsLink("https://records.xyz", "alice.eth", [d])).toMatch(/^https:\/\/records\.xyz\/alice\.eth\/wallets\?proofs=[A-Za-z0-9_-]+$/)
  })

  it("drops anything malformed", () => {
    expect(decodeProofs(null)).toBeNull()
    expect(decodeProofs("not base64 json")).toBeNull()
    const bad = encodeProofs([{ chainId: 999, account: account.address, kind: "eoa", expiresAt: "1900000000", signature: "0x12" }])
    expect(decodeProofs(bad)).toBeNull()
  })

  it("rejects ended or too-long consents before asking the chain", async () => {
    const now = BigInt(Math.floor(Date.now() / 1000))
    const expiresAt = now + 86400n * 30n
    const typed = consentTypedData(1, { node, accountChainId: 1n, account: account.address, expiresAt })
    const signature = await account.signTypedData(typed)
    const d = { chainId: 1, account: account.address, kind: "eoa" as const, expiresAt: expiresAt.toString(), signature, signedAt: 0 }
    expect(await checkProof({ ...d, expiresAt: (now - 1n).toString() }, node, 1, now)).toEqual({ ok: false, why: "It has already ended." })
    expect(await checkProof({ ...d, expiresAt: (now + 86400n * 800n).toString() }, node, 1, now)).toMatchObject({ ok: false })
  })
})
