import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { cn } from "cn"
import { Art, Btn, Chip, Note, Sheet } from "@/kit"
import { cheer, sfx } from "@/game"
import type { Draft } from "@/hooks/useDrafts"
import { sameAddr, shortAddr } from "@/lib/format"
import { useName } from "../model"
import { WalletFace, chainLook, niceDate } from "./bits"
import { PROOFS_PARAM, type ProofVerdict, checkProof, decodeProofs } from "./share"

/**
 * Opens when someone follows a proofs link (?proofs=…): shows the wallets that signed, checks
 * every signature against this name, and stages the good ones for the owner to publish.
 */
function InboxSheet() {
  const m = useName()
  const [params, setParams] = useSearchParams()
  const raw = params.get(PROOFS_PARAM)
  const incoming = useMemo(() => decodeProofs(raw), [raw])
  const [verdicts, setVerdicts] = useState<Record<string, ProofVerdict>>({})
  const node = m.data?.node
  const key = (d: Draft) => `${d.chainId}:${d.account.toLowerCase()}`

  useEffect(() => {
    if (!incoming || !node) return
    let live = true
    setVerdicts({})
    for (const d of incoming) {
      checkProof(d, node, m.recordsChainId)
        .catch((): ProofVerdict => ({ ok: false, why: "Couldn't check it right now." }))
        .then((v) => live && setVerdicts((s) => ({ ...s, [key(d)]: v })))
    }
    return () => {
      live = false
    }
  }, [incoming, node, m.recordsChainId])

  const close = () =>
    setParams(
      (p) => {
        p.delete(PROOFS_PARAM)
        return p
      },
      { replace: true }
    )

  if (raw === null) return null
  const staged = (d: Draft) => m.drafts.adds.some((a) => a.chainId === d.chainId && sameAddr(a.account, d.account) && a.expiresAt === d.expiresAt)
  const good = (incoming ?? []).filter((d) => verdicts[key(d)]?.ok && !staged(d))
  const checking = (incoming ?? []).some((d) => !verdicts[key(d)])

  const add = () => {
    for (const d of good) m.drafts.addDraft({ ...d, signedAt: Date.now() })
    cheer()
    close()
  }

  return (
    <Sheet open onOpenChange={(o) => !o && close()} title={incoming && incoming.length > 1 ? "Wallets Want In!" : "A Wallet Wants In!"} art="📬" sub={incoming ? `${incoming.length === 1 ? "It signed" : "They signed"} to say ${incoming.length === 1 ? "it belongs" : "they belong"} to ${m.name}` : undefined}>
      <div className="pb-3">
        {!incoming ? (
          <Note tone="err" art="🧐" title="This link is broken">Ask for a fresh link and try again.</Note>
        ) : (
          <>
            <ul className="divide-y divide-line rounded-[22px] bg-paper">
              {incoming.map((d) => {
                const v = verdicts[key(d)]
                const already = staged(d)
                return (
                  <li key={key(d)} className="flex items-center gap-3 px-3 py-3">
                    <WalletFace account={d.account} status={v ? (v.ok ? "verified" : "invalid") : undefined} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="mono truncate text-[15px] font-semibold">{shortAddr(d.account, 6)}</div>
                      <div className="t-small flex items-center gap-1">
                        <Art e={chainLook(d.chainId).art} size={14} /> {chainLook(d.chainId).title} · until {niceDate(BigInt(d.expiresAt))}
                      </div>
                      {v && !v.ok ? <div className="mt-0.5 text-[13px] font-semibold text-err">{v.why}</div> : null}
                    </div>
                    {!v ? <Chip className={cn("animate-pulse-soft")}>Checking…</Chip> : already ? <Chip tone="info">Added</Chip> : v.ok ? <Chip tone="ok">Checks out</Chip> : <Chip tone="err">Skip</Chip>}
                  </li>
                )
              })}
            </ul>
            <p className="t-small mt-3 px-1">{m.can.accounts.allowed ? "Add them, then publish." : `Only the owner of ${m.name} can publish them.`}</p>
            <div className="mt-4 grid grid-cols-[auto_1fr] gap-3">
              <Btn tone="white" size="lg" onClick={() => { sfx.pop(); close() }}>Not now</Btn>
              <Btn size="lg" tone="green" disabled={good.length === 0} onClick={add}>
                {checking && good.length === 0 ? "Checking…" : good.length === 0 ? "Nothing to add" : `Add ${good.length === 1 ? "it" : `all ${good.length}`}`}
              </Btn>
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}

export { InboxSheet }
