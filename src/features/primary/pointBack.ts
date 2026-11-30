import type { Address } from "viem"
import { publicClient } from "@/lib/ens/clients"
import type { PrimaryTarget } from "@/lib/ens/primary"
import { COIN_TYPE_DEFAULT, COIN_TYPE_ETH, coinTypeForChain } from "@/lib/records"
import { sameAddr } from "@/lib/format"
import { look } from "./sky"

/** The addresses a name holds itself, per coin type: no fallbacks applied. */
export type RawAddrs = { eth: Address | null; dflt: Address | null; l2: Record<number, Address | null> }

/** One address record to write so the name points back to the wallet. */
export type PointFix = {
  coinType: number
  /** where the record applies: "Ethereum", "Base", or "Any EVM chain" for the default */
  where: string
  /** the chains this one record makes show the name (the default covers several) */
  covers: string[]
  /** the address it holds now, when it is someone else's: money sent there would come to the wallet instead */
  replaces: Address | null
}

const other = (a: Address | null, wallet: Address) => (a && !sameAddr(a, wallet) ? a : null)

/**
 * The fewest records that make a name point back to `wallet` on every failing target (ENSIP-19):
 * Ethereum needs its own ETH address. The default, and any L2 without an address of its own, need
 * the default EVM address. An L2 that holds someone else's address needs its own record changed,
 * because the default doesn't reach it.
 */
export function planPointBack(raw: RawAddrs, wallet: Address, failing: PrimaryTarget[]): PointFix[] {
  const fixes: PointFix[] = []
  let dflt: PointFix | null = null
  const viaDefault = (label: string) => {
    dflt ??= { coinType: COIN_TYPE_DEFAULT, where: "Any EVM chain", covers: [], replaces: other(raw.dflt, wallet) }
    if (!dflt.covers.includes(label)) dflt.covers.push(label)
  }
  for (const t of failing) {
    if (t.kind === "home") fixes.push({ coinType: COIN_TYPE_ETH, where: "Ethereum", covers: ["Ethereum"], replaces: other(raw.eth, wallet) })
    else if (t.kind === "default") viaDefault("other chains")
    else {
      const own = raw.l2[t.chain.id] ?? null
      const title = look(t).title
      if (own) fixes.push({ coinType: coinTypeForChain(t.chain.id), where: title, covers: [title], replaces: other(own, wallet) })
      else viaDefault(title)
    }
  }
  if (dflt) {
    const d: PointFix = dflt
    // "other chains" reads last: "Base, Optimism and other chains"
    d.covers.sort((a, b) => (a === "other chains" ? 1 : b === "other chains" ? -1 : 0))
    fixes.push(d)
  }
  return fixes
}

/** Reads the name's own addresses for the targets that fail. Network errors throw. */
export async function fetchRawAddrs(name: string, failing: PrimaryTarget[]): Promise<RawAddrs> {
  const client = publicClient(1)
  const read = (coinType: number) => client.getEnsAddress({ name, coinType: BigInt(coinType) })
  const l2s = failing.filter((t) => t.kind === "l2")
  const [eth, dflt, ...own] = await Promise.all([read(COIN_TYPE_ETH), read(COIN_TYPE_DEFAULT), ...l2s.map((t) => read(coinTypeForChain(t.chain.id)))])
  return { eth: eth ?? null, dflt: dflt ?? null, l2: Object.fromEntries(l2s.map((t, i) => [t.chain.id, own[i] ?? null])) }
}
