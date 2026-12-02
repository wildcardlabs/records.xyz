import { createConnector } from "wagmi"
import { safe } from "wagmi/connectors"
import { getConnection } from "wagmi/actions"
import type { Config } from "wagmi"
import type { Hex } from "viem"
import { toast } from "sonner"

/**
 * records.xyz as a Safe App: opened inside a wallet that hosts Safe Apps (Safe{Wallet}, or another
 * Safe-based wallet with its own app list), the Safe is the wallet.
 *
 * Any parent page that answers the Safe Apps messages counts, whatever its domain: hosts other than
 * app.safe.global speak the same protocol, and records.xyz never holds anything a host could take.
 *
 * Sending through a Safe differs from a plain wallet in two ways that matter here:
 *  - a transaction comes back as the Safe's own id for it (the safeTxHash), not an onchain hash, and
 *    only goes onchain once enough owners have signed; `onchainHash` waits for that and returns the
 *    real hash, so every receipt wait downstream works unchanged;
 *  - a Safe lives on one chain and can't switch, so a step on another chain says where to go instead.
 */

/** Opened inside another page's frame: maybe a Safe host (decided once, at load). */
export const framed = typeof window !== "undefined" && window.parent !== window

let hostAnswered = false
/** The page around this one answered as a Safe. */
export const inSafeHost = () => hostAnswered

const CHAIN_NAMES: Record<number, string> = { 1: "Ethereum", 8453: "Base", 10: "Optimism", 42161: "Arbitrum", 100: "Gnosis" }
const chainName = (id: number) => CHAIN_NAMES[id] ?? `chain ${id}`

/** The step needs `want` but the Safe is on `have`. */
export const wrongChain = (have: number, want: number) =>
  new Error(`Your Safe is open on ${chainName(have)}. This step happens on ${chainName(want)}: open records.xyz again with ${chainName(want)} picked.`)

/** The Safe connector, for any Safe host, with a plain reason when asked to switch chains. */
export function safeApp() {
  // hosts answer in a few ms; the 10 ms default can miss it while the page is still busy loading
  const base = safe({ unstable_getInfoTimeout: 1000 })
  return createConnector((config) => {
    const c = base(config)
    return {
      ...c,
      async getProvider() {
        const provider = await c.getProvider()
        if (provider) hostAnswered = true
        return provider
      },
      async switchChain({ chainId }) {
        throw wrongChain(await c.getChainId(), chainId)
      },
    }
  })
}

type SafeSdk = {
  txs: { getBySafeTxHash(hash: string): Promise<{ txStatus: string; txHash?: string | null }> }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * The onchain hash for what the wallet returned. Any other wallet: `hash` as is. A Safe: waits until
 * enough owners have signed and it's been executed, calling `onWaiting` once if that isn't straight away.
 */
export async function onchainHash(config: Config, hash: Hex, onWaiting?: () => void): Promise<Hex> {
  const { connector } = getConnection(config)
  if (connector?.id !== "safe") return hash
  const provider = (await connector.getProvider()) as { sdk?: SafeSdk } | undefined
  if (!provider?.sdk) return hash
  let told = false
  for (let i = 0; ; i++) {
    // the Safe's service may not know the transaction for a moment after it's proposed
    const tx = await provider.sdk.txs.getBySafeTxHash(hash).catch(() => null)
    if (tx?.txHash) return tx.txHash as Hex
    if (tx?.txStatus === "CANCELLED") throw new Error("The Safe transaction was cancelled. Nothing changed.")
    if (tx?.txStatus === "FAILED") throw new Error("The Safe transaction failed. Nothing changed.")
    if (!told && (tx || i > 2)) {
      told = true
      onWaiting?.()
    }
    await sleep(i < 10 ? 2000 : 5000)
  }
}

/** What a Safe owner sees while the others sign: the step stays where it is until then. */
export const safeWaiting = () => toast("Sent to your Safe", { description: "It goes onchain once enough owners have signed. Keep this open to follow it." })

/**
 * A Safe signs off-chain once enough owners have; until then it hands back "0x". Say so rather than
 * pass on a signature that isn't one.
 */
export function signedOrThrow(signature: Hex): Hex {
  if (signature === "0x" || signature.length < 4) throw new Error("Your Safe hasn't signed yet: more of its owners need to sign. Nothing was saved.")
  return signature
}
