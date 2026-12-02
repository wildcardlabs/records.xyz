import { useCallback, useEffect, useRef, useState } from "react"
import type { Hex } from "viem"
import { useWaitForTransactionReceipt } from "wagmi"
import type { TxPhase } from "@/kit"
import { sfx } from "@/game"
import { asChainId, wagmiConfig } from "@/lib/wagmi"
import { onchainHash, safeWaiting } from "@/lib/safe"

type Job = { phase: TxPhase; chainId: number; hash?: Hex; error?: string }

/** A wallet or RPC error as one short, friendly line. */
export function txError(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; code?: number } | undefined
  const msg = err?.shortMessage ?? err?.message ?? ""
  if (err?.code === 4001 || /reject|denied|cancel/i.test(msg)) return "You said no in your wallet. Nothing was sent."
  return msg.split("\n")[0].slice(0, 140) || "Something went wrong. Nothing was sent."
}

/**
 * One transaction from tap to mined: sign → onchain → done (or failed), for TxSteps.
 * `run(chainId, send)` asks the wallet; `onDone` runs once when the receipt says it worked.
 */
export function useTx(onDone?: (hash: Hex) => void) {
  const [job, setJob] = useState<Job | null>(null)
  const receipt = useWaitForTransactionReceipt({
    hash: job?.hash,
    chainId: job ? asChainId(job.chainId) : undefined,
    query: { enabled: !!job?.hash },
  })
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })

  let phase: TxPhase = job?.phase ?? "idle"
  let error = job?.error
  if (job?.phase === "mining") {
    if (receipt.data) {
      phase = receipt.data.status === "success" ? "done" : "failed"
      if (phase === "failed") error = "The transaction failed. Nothing changed."
    } else if (receipt.isError) {
      phase = "failed"
      error = "Couldn't confirm it. Check the transaction link."
    }
  }

  const seen = useRef<Hex | null>(null)
  useEffect(() => {
    if (!job?.hash || seen.current === job.hash) return
    if (phase === "done") {
      seen.current = job.hash
      doneRef.current?.(job.hash)
    } else if (phase === "failed") {
      seen.current = job.hash
      sfx.oops()
    }
  }, [phase, job?.hash])

  const run = useCallback(async (chainId: number, send: () => Promise<Hex>) => {
    setJob({ phase: "sign", chainId })
    try {
      const hash = await onchainHash(wagmiConfig, await send(), safeWaiting)
      setJob({ phase: "mining", chainId, hash })
      return hash
    } catch (e) {
      sfx.oops()
      setJob({ phase: "failed", chainId, error: txError(e) })
      return null
    }
  }, [])
  const reset = useCallback(() => setJob(null), [])

  return { phase, hash: job?.hash, chainId: job?.chainId, error, run, reset, busy: phase === "sign" || phase === "mining" }
}
