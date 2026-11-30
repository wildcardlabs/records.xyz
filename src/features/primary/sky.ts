import type { Address } from "viem"
import { normalize } from "viem/ens"
import { publicClient } from "@/lib/ens/clients"
import { type PrimaryRow, type PrimaryTarget, primaryTargets } from "@/lib/ens/primary"
import { COIN_TYPE_DEFAULT, COIN_TYPE_ETH, coinTypeForChain } from "@/lib/records"

/**
 * Where a primary name lives: Ethereum, Base, Optimism and Arbitrum each have their own setting, and
 * the default covers every other chain (and these four, when they have none of their own).
 */
export const TARGETS: PrimaryTarget[] = primaryTargets(1)
export const DEFAULT_TARGET = TARGETS.find((t) => t.kind === "default")!
export const PLANETS = TARGETS.filter((t) => t.kind !== "default")

export const targetKey = (t: PrimaryTarget) => `${t.kind}:${t.chain.id}`

export type Look = { title: string; hue: string; ring: boolean; registrar: string }
const LOOKS: Record<string, Look> = {
  "default:1": { title: "Default", hue: "var(--sun)", ring: false, registrar: "Default reverse registrar" },
  "home:1": { title: "Ethereum", hue: "var(--purple)", ring: true, registrar: "Reverse registrar" },
  "l2:8453": { title: "Base", hue: "var(--sky)", ring: false, registrar: "L2 reverse registrar" },
  "l2:10": { title: "Optimism", hue: "var(--red)", ring: true, registrar: "L2 reverse registrar" },
  "l2:42161": { title: "Arbitrum", hue: "var(--teal)", ring: false, registrar: "L2 reverse registrar" },
}
export const look = (t: PrimaryTarget): Look => LOOKS[targetKey(t)] ?? { title: t.label, hue: "var(--pink)", ring: true, registrar: "Reverse registrar" }

/** A typed or linked name, normalized; null when it isn't a name ENS can use. */
export function cleanName(raw: string | null | undefined): string | null {
  const s = raw?.trim()
  if (!s || !s.includes(".") || s.startsWith(".") || s.endsWith(".")) return null
  try {
    return normalize(s)
  } catch {
    return null
  }
}

/** The coin type a name must resolve on for a target's primary name to count (ENSIP-19). */
const coinTypeFor = (t: PrimaryTarget) => (t.kind === "default" ? COIN_TYPE_DEFAULT : t.kind === "home" ? COIN_TYPE_ETH : coinTypeForChain(t.chain.id))

/**
 * Where a name points, per target: the address apps on that chain get when they look the name up.
 * An L2 without its own address falls back to the name's default EVM address, as ENSIP-19 resolves.
 * Network errors throw (so the screen can say "couldn't check" instead of a wrong warning).
 */
export async function fetchPointsTo(name: string): Promise<Record<string, Address | null>> {
  const client = publicClient(1)
  const read = (coinType: number) => client.getEnsAddress({ name, coinType: BigInt(coinType) })
  const dflt = await read(COIN_TYPE_DEFAULT)
  const out: Record<string, Address | null> = {}
  await Promise.all(
    TARGETS.map(async (t) => {
      out[targetKey(t)] = t.kind === "default" ? dflt : t.kind === "home" ? await read(coinTypeFor(t)) : ((await read(coinTypeFor(t))) ?? dflt)
    })
  )
  return out
}

/** The rows with transactions that just landed applied, so the sky lights up before the next read. */
export function withLanded(rows: PrimaryRow[], landed: Record<string, string>): PrimaryRow[] {
  const sun = landed[targetKey(DEFAULT_TARGET)]
  return rows.map((r) => {
    const own = landed[targetKey(r.target)]
    if (own) return { ...r, name: own, viaDefault: false }
    if (sun && r.target.kind !== "default" && (r.viaDefault || !r.name)) return { ...r, name: sun, viaDefault: true }
    return r
  })
}

/** "Base", "Base and Optimism", "Base, Optimism and Arbitrum" */
export const listJoin = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`)
