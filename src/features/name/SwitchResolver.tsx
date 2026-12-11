import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getWalletClient } from "wagmi/actions"
import type { Hex } from "viem"
import { Addr, Art, Btn, Facts, Note, Sheet, Skel, TxSteps, type TxPhase } from "@/kit"
import { canBatch, sendBatch } from "@/lib/batch"
import { publicClient } from "@/lib/ens/clients"
import { forgetBigName } from "@/lib/ens/bigname"
import { type SwitchPlan, planSwitch, switchCalls, switched } from "@/lib/ens/switchResolver"
import { asChainId, wagmiConfig } from "@/lib/wagmi"
import { onchainHash, safeWaiting } from "@/lib/safe"
import { useName } from "./model"

const MAINNET = 1
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function plain(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string }
  const msg = err?.shortMessage ?? err?.message?.split("\n")[0] ?? "Something went wrong"
  if (/reject|denied|cancel/i.test(msg)) return "Cancelled in your wallet."
  if (/insufficient funds/i.test(msg)) return "Not enough ETH for the network fee."
  return msg.slice(0, 160)
}

/**
 * "Change resolver" for a name whose resolver can't hold a profile: a button, and the sheet that
 * moves it to one that can (lib/ens/switchResolver). Only shown to the wallet that holds the name.
 */
function SwitchResolver() {
  const m = useName()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<TxPhase>("idle")
  const [hash, setHash] = useState<Hex>()
  const [error, setError] = useState<string>()
  const account = m.address
  const plan = useQuery({
    queryKey: ["switch-resolver", m.name, account],
    queryFn: () => planSwitch(publicClient(MAINNET), m.name, account!),
    enabled: open && !!account,
    staleTime: 15_000,
  })

  async function run(p: SwitchPlan) {
    const calls = switchCalls(p)
    const client = publicClient(MAINNET)
    setError(undefined)
    setHash(undefined)
    try {
      setPhase("sign")
      const w = await getWalletClient(wagmiConfig, { chainId: asChainId(MAINNET) }).catch(() => null)
      if (!w) throw new Error("Connect your wallet first.")
      if ((await w.getChainId()) !== MAINNET) await w.switchChain({ id: MAINNET })
      if (calls.length > 1 && (await canBatch(w, p.holder, MAINNET)) && (await sendBatch(w, p.holder, calls))) {
        setPhase("mining")
        while (!(await switched(client, p).catch(() => false))) await sleep(3000)
      } else {
        for (const call of calls) {
          setPhase("sign")
          const sent = await w.sendTransaction({ account: p.holder, chain: w.chain, to: call.to, data: call.data })
          const h = await onchainHash(wagmiConfig, sent, safeWaiting)
          setHash(h)
          setPhase("mining")
          const receipt = await client.waitForTransactionReceipt({ hash: h })
          if (receipt.status !== "success") throw new Error("The transaction failed.")
        }
      }
      // its resolver, and so everything read through it, changed
      forgetBigName(m.name)
      void qc.invalidateQueries()
      setPhase("done")
    } catch (e) {
      setError(plain(e))
      setPhase("failed")
    }
  }

  const p = plan.data
  const busy = phase === "sign" || phase === "mining"
  return (
    <>
      <Btn size="sm" tone="white" onClick={() => setOpen(true)}>Change resolver</Btn>
      <Sheet open={open} onOpenChange={(o) => !busy && setOpen(o)} title="Change Resolver" art="🔧" sub={m.name}>
        {plan.isLoading ? (
          <div className="grid gap-3"><Skel className="h-24 w-full" /><Skel className="h-12 w-full" /></div>
        ) : !p ? (
          <Note tone="info" art="🔒" title="Only the wallet that holds it can change it" />
        ) : (
          <div className="grid gap-4">
            <Facts
              items={[
                { label: "Now", value: p.from ? <Addr value={p.from} explorer={m.explorer} /> : "None" },
                { label: "New", value: p.on === "v2" ? <span className="inline-flex flex-col items-end"><span>Your resolver</span><Addr value={p.to.address} explorer={m.explorer} className="text-sub text-soft" /></span> : <span className="inline-flex flex-col items-end"><span>ENS Public Resolver</span><Addr value={p.to.address} explorer={m.explorer} className="text-sub text-soft" /></span> },
                { label: "Signatures", value: switchCalls(p).length === 1 ? "1" : "1 or 2" },
              ]}
            />
            <Note tone="wait" art="⚠️" title="Records on the current resolver won't carry over" />
            {phase !== "idle" ? <TxSteps phase={phase} hash={hash} explorer={m.explorer} error={error} /> : null}
            {phase === "done" ? (
              <Btn block size="lg" tone="green" onClick={() => { setOpen(false); setPhase("idle") }}>Done</Btn>
            ) : phase === "mining" ? (
              <p className="t-small py-2 text-center">You can close this</p>
            ) : (
              <Btn block size="lg" disabled={busy} onClick={() => void run(p)}>
                {phase === "sign" ? "Check your wallet…" : <><Art e="🔧" size={24} /> {phase === "failed" ? "Try again" : "Change resolver"}</>}
              </Btn>
            )}
          </div>
        )}
      </Sheet>
    </>
  )
}

export { SwitchResolver }
