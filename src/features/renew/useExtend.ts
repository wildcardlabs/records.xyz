import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { Address, Hex } from "viem"
import { useSendTransaction, useSwitchChain } from "wagmi"
import { renewInfoKey } from "@/hooks/useRenew"
import { publicClient } from "@/lib/ens/clients"
import { type PayToken, type Quote, renewCalls } from "@/lib/ens/renew"
import { shortAddr } from "@/lib/format"
import { asChainId, wagmiConfig } from "@/lib/wagmi"
import { onchainHash, safeWaiting } from "@/lib/safe"
import { MAINNET, REFERRER } from "./logic"

export type Done = { hash: Hex; seconds: bigint; name: string; amount: bigint; token: PayToken; from: bigint | null; at: number }
/** where the extension is: which transaction (approve or renew) and how far along it is */
export type Step = { kind: "approve" | "renew"; stage: "sign" | "mining"; hash?: Hex; index: number; total: number }

/**
 * Extend a name with a contract-confirmed quote: switch to mainnet, then the calls ens-budget
 * prepares (an approval for exactly the quoted amount when the allowance is short, then the
 * renewal, with records.xyz as referrer). Each call is sent by the wallet and waited for; gas is
 * left to the wallet. On success the renew info, the wallet's names and the name's history are
 * refreshed.
 */
export function useExtend({ onApproved, onDone }: { onApproved?: () => void; onDone?: (d: Done) => void }) {
  const { switchChainAsync } = useSwitchChain()
  const { sendTransactionAsync } = useSendTransaction()
  const qc = useQueryClient()
  const [step, setStep] = useState<Step | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function extend({ quote, name, address, token, walletChainId, from }: { quote: Quote; name: string; address: Address; token: PayToken; walletChainId: number | undefined; from: bigint | null }) {
    if (quote.amount <= 0n || quote.duration <= 0n) return
    setError(null)
    setStep({ kind: "renew", stage: "sign", index: 0, total: 1 })
    try {
      if (walletChainId !== MAINNET) await switchChainAsync({ chainId: asChainId(MAINNET) })
      const calls = await renewCalls(publicClient(MAINNET), quote, address, REFERRER)
      let hash: Hex = "0x"
      for (const [i, call] of calls.entries()) {
        const isApproval = calls.length === 2 && i === 0
        const kind = isApproval ? "approve" : "renew"
        setStep({ kind, stage: "sign", index: i, total: calls.length })
        hash = await onchainHash(wagmiConfig, await sendTransactionAsync({ to: call.to, data: call.data, chainId: asChainId(MAINNET) }), safeWaiting)
        setStep({ kind, stage: "mining", hash, index: i, total: calls.length })
        const receipt = await publicClient(MAINNET).waitForTransactionReceipt({ hash })
        if (receipt.status !== "success") throw new Error(`Transaction ${shortAddr(hash, 6)} failed`)
        if (isApproval) onApproved?.()
      }
      qc.invalidateQueries({ queryKey: renewInfoKey(name) })
      qc.invalidateQueries({ queryKey: ["history", MAINNET, "name", name] })
      qc.invalidateQueries({ queryKey: ["my-names"] })
      setStep(null)
      onDone?.({ hash, seconds: quote.duration, name, amount: quote.amount, token, from, at: Math.floor(Date.now() / 1000) })
    } catch (e) {
      const msg = (e as { shortMessage?: string }).shortMessage ?? (e as Error).message?.split("\n")[0] ?? "Something went wrong"
      setError(msg.slice(0, 160))
      toast.error("Couldn't extend", { description: msg.slice(0, 140) })
    }
  }

  return { extend, step, error, busy: !!step && !error, reset: () => (setStep(null), setError(null)) }
}
