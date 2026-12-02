import { createConnector } from "wagmi"
import { safe } from "wagmi/connectors"
import { getConnection } from "wagmi/actions"
import type { Config } from "wagmi"
import type { Hex } from "viem"
import { toast } from "sonner"

/**
 * records.xyz as a Safe App: opened from Safe{Wallet}, inside its frame, the Safe is the wallet.
 *
 * Sending through a Safe differs from a plain wallet in two ways that matter here:
 *  - a transaction comes back as the Safe's own id for it (the safeTxHash), not an onchain hash, and
 *    only goes onchain once enough owners have signed; `onchainHash` waits for that and returns the
 *    real hash, so every receipt wait downstream works unchanged;
 *  - a Safe lives on one chain and can't switch, so a step on another chain says where to go instead.
 */

const SAFE_ORIGIN = /^https:\/\/app\.safe\.global$/

/** Inside Safe{Wallet}'s frame (decided once, at load). */
export const inSafe = ((): boolean => {
  if (typeof window === "undefined" || window.parent === window) return false
  // the parent's origin: Chrome and Safari list it, Firefox leaves the referrer to go by
  const parent = window.location.ancestorOrigins?.[0] ?? (document.referrer ? new URL(document.referrer).origin : "")
  return SAFE_ORIGIN.test(parent)
})()

const CHAIN_NAMES: Record<number, string> = { 1: "Ethereum", 8453: "Base", 10: "Optimism", 42161: "Arbitrum" }
const chainName = (id: number) => CHAIN_NAMES[id] ?? `chain ${id}`

/** The step needs `want` but the Safe is on `have`. */
export const wrongChain = (have: number, want: number) =>
  new Error(`This Safe is on ${chainName(have)}. This step happens on ${chainName(want)}: open records.xyz from a Safe on ${chainName(want)}.`)

/** The Safe connector, answering only Safe{Wallet}, with a plain reason when asked to switch chains. */
export function safeApp() {
  // the Safe answers in a few ms; the 10 ms default can miss it while the page is still busy loading
  const base = safe({ allowedDomains: [SAFE_ORIGIN], unstable_getInfoTimeout: 2000 })
  return createConnector((config) => {
    const c = base(config)
    return {
      ...c,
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
