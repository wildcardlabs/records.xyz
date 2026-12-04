import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { getWalletClient } from "wagmi/actions"
import type { Hex } from "viem"
import { canBatch, sendBatch } from "@/lib/batch"
import { publicClient } from "@/lib/ens/clients"
import { forgetBigName } from "@/lib/ens/bigname"
import { type UpgradePlan, isUpgraded, upgradeCalls } from "@/lib/ens/upgrade"
import { asChainId, wagmiConfig } from "@/lib/wagmi"
import { onchainHash, safeWaiting } from "@/lib/safe"

export type UpgradeStep = { what: "resolver" | "upgrade" | "both"; state: "sign" | "mining"; hash?: Hex; index: number; total: number }
export type UpgradeFlow = { kind: "idle" } | { kind: "sending"; step: UpgradeStep } | { kind: "done"; hash?: Hex } | { kind: "failed"; error: string; step?: UpgradeStep }

const MAINNET = 1
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function plain(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string }
  const msg = err?.shortMessage ?? err?.message?.split("\n")[0] ?? "Something went wrong"
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled in your wallet. Nothing changed."
  if (/NameIsLocked/.test(msg)) return "This name is locked, so it upgrades in the ENS app."
  if (/InvalidOwner|UnauthorizedCaller|caller is not/i.test(msg)) return "This wallet can't move the name. Use the wallet that holds it."
  if (/insufficient funds/i.test(msg)) return "Not enough ETH for the network fee."
  return msg.slice(0, 160)
}

/**
 * Upgrading one name: the shared resolver with its records, then the transfer that moves it to
 * ENSv2. One approval where the wallet batches; otherwise two transactions, resolver first (a
 * resolver set up for nothing is harmless, so stopping between them loses nothing). Done once the
 * ENSv2 registry shows the name registered.
 */
export function useUpgrade(name: string) {
  const qc = useQueryClient()
  const [flow, setFlow] = useState<UpgradeFlow>({ kind: "idle" })

  async function upgrade(plan: UpgradePlan) {
    const calls = upgradeCalls(plan)
    const client = publicClient(MAINNET)
    let step: UpgradeStep | undefined
    const report = (s: UpgradeStep) => {
      step = s
      setFlow({ kind: "sending", step: s })
    }
    try {
      const w = await getWalletClient(wagmiConfig, { chainId: asChainId(MAINNET) }).catch(() => null)
      if (!w) throw new Error("Connect your wallet first.")
      if ((await w.getChainId()) !== MAINNET) await w.switchChain({ id: MAINNET })
      let last: Hex | undefined

      if (calls.length > 1 && (await canBatch(w, plan.holder, MAINNET))) {
        report({ what: "both", state: "sign", index: 0, total: 1 })
        const id = await sendBatch(w, plan.holder, calls)
        if (id) {
          report({ what: "both", state: "mining", index: 0, total: 1 })
          // all or nothing: once the name is registered on ENSv2, the resolver went with it
          while (!(await isUpgraded(client, plan.label).catch(() => false))) await sleep(3000)
          return finish()
        }
      }
      for (const [i, call] of calls.entries()) {
        const what = i === calls.length - 1 ? "upgrade" : "resolver"
        report({ what, state: "sign", index: i, total: calls.length })
        const sent = await w.sendTransaction({ account: plan.holder, chain: w.chain, to: call.to, data: call.data })
        const hash = await onchainHash(wagmiConfig, sent, safeWaiting)
        report({ what, state: "mining", hash, index: i, total: calls.length })
        const receipt = await client.waitForTransactionReceipt({ hash })
        if (receipt.status !== "success") throw new Error("The transaction failed. Nothing changed.")
        last = hash
      }
      if (!(await isUpgraded(client, plan.label))) throw new Error("The upgrade went through, but ENSv2 doesn't show the name yet. Check again in a minute.")
      return finish(last)
    } catch (e) {
      setFlow({ kind: "failed", error: plain(e), step })
    }

    function finish(hash?: Hex) {
      // everything about this name changed: where it lives, its resolver, its expiry, its history
      forgetBigName(name)
      void qc.invalidateQueries()
      setFlow({ kind: "done", hash })
    }
  }

  return { flow, upgrade, reset: () => setFlow({ kind: "idle" }) }
}
