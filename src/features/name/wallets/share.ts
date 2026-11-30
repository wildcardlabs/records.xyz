import { type Address, type Hex, getAddress, isAddress, isHex } from "viem"
import type { Draft } from "@/hooks/useDrafts"
import type { AccountKind } from "@/hooks/useRecord"
import { chainById } from "@/lib/ens/chains"
import { publicClient } from "@/lib/ens/clients"
import { MAX_VALIDITY_SECONDS, consentTypedData, validateConsentSignature } from "@/lib/ensip28"

/**
 * Signed consents travel to the name's owner as a link: /<name>/wallets?proofs=<base64url json>.
 * Only what the owner needs to publish goes in it (chain, wallet, kind, expiry, signature). The
 * owner's browser re-checks every signature before staging it, so a link can't sneak anything in.
 */
export const PROOFS_PARAM = "proofs"

type Packed = [chainId: number, account: string, kind: AccountKind, expiresAt: string, signature: string]

const KINDS: AccountKind[] = ["eoa", "contract", "7702"]

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ""
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** The ?proofs= value for some drafts. */
export function encodeProofs(drafts: Pick<Draft, "chainId" | "account" | "kind" | "expiresAt" | "signature">[]): string {
  const packed: Packed[] = drafts.map((d) => [d.chainId, d.account, d.kind, d.expiresAt, d.signature])
  return toBase64Url(JSON.stringify(packed))
}

/** The link that hands these drafts to the owner. */
export function proofsLink(origin: string, name: string, drafts: Parameters<typeof encodeProofs>[0]): string {
  return `${origin}/${name}/wallets?${PROOFS_PARAM}=${encodeProofs(drafts)}`
}

/** Read a ?proofs= value back into drafts. Malformed entries are dropped; null when nothing is readable. */
export function decodeProofs(value: string | null | undefined): Draft[] | null {
  if (!value) return null
  let raw: unknown
  try {
    raw = JSON.parse(fromBase64Url(value))
  } catch {
    return null
  }
  if (!Array.isArray(raw)) return null
  const out: Draft[] = []
  for (const p of raw.slice(0, 20)) {
    if (!Array.isArray(p) || p.length !== 5) continue
    const [chainId, account, kind, expiresAt, signature] = p as unknown[]
    if (typeof chainId !== "number" || !chainById(chainId)) continue
    if (typeof account !== "string" || !isAddress(account, { strict: false })) continue
    if (typeof kind !== "string" || !KINDS.includes(kind as AccountKind)) continue
    if (typeof expiresAt !== "string" || !/^[1-9][0-9]{0,15}$/.test(expiresAt)) continue
    if (typeof signature !== "string" || !isHex(signature) || signature.length < 4) continue
    out.push({ chainId, account: getAddress(account) as Address, kind: kind as AccountKind, expiresAt, signature: signature as Hex, signedAt: 0 })
  }
  return out.length > 0 ? out : null
}

export type ProofVerdict = { ok: true } | { ok: false; why: string }

/** Does this consent really come from its wallet, for this name, and is it still in date? */
export async function checkProof(d: Draft, node: Hex, recordsChainId: number, now = BigInt(Math.floor(Date.now() / 1000))): Promise<ProofVerdict> {
  const expiresAt = BigInt(d.expiresAt)
  if (expiresAt <= now) return { ok: false, why: "It has already ended." }
  if (expiresAt > now + MAX_VALIDITY_SECONDS) return { ok: false, why: "It lasts longer than the 2-year limit." }
  const typed = consentTypedData(recordsChainId, { node, accountChainId: BigInt(d.chainId), account: d.account, expiresAt })
  const ok = await validateConsentSignature(publicClient(d.chainId), d.account, typed, d.signature)
  return ok ? { ok: true } : { ok: false, why: "The signature doesn't check out for this name." }
}
