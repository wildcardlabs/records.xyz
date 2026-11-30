import { getAddress, isAddress } from "viem"
import { normalize } from "viem/ens"

/**
 * Turn what someone typed into somewhere to go: an address opens its account, a name opens its
 * record. A bare word gets ".eth". Returns null for things that can't be either.
 */
export function lookupPath(input: string): { path: string; label: string } | null {
  const raw = input.trim().replace(/^https?:\/\/[^/]+\//, "").replace(/\/$/, "")
  if (!raw) return null
  if (isAddress(raw, { strict: false })) {
    const a = getAddress(raw)
    return { path: `/${a}`, label: a }
  }
  const withTld = raw.includes(".") ? raw : `${raw}.eth`
  try {
    const n = normalize(withTld)
    if (!/^[^.]+(\.[^.]+)+$/.test(n)) return null
    return { path: `/${n}`, label: n }
  } catch {
    return null
  }
}
