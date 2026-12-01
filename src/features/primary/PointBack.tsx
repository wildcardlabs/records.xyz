import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { Address } from "viem"
import { Addr, Art, Btn, Danger, Note, Row, Rows, Sheet, Skel, TxSteps } from "@/kit"
import { award, cheer } from "@/game"
import type { PrimaryTarget } from "@/lib/ens/primary"
import { addressDef } from "@/lib/records"
import { shortAddr } from "@/lib/format"
import { unstageRecords } from "@/hooks/useDrafts"
import { NameProvider, useName } from "@/features/name/model"
import { EditNote } from "@/features/name/EditNote"
import { ChainMark } from "./ChainMark"
import { fetchRawAddrs, planPointBack } from "./pointBack"
import { TARGETS, listJoin, targetKey } from "./sky"

/**
 * One tap to make a name point back to the wallet where its primary name isn't shown: stages the
 * fewest address records (see planPointBack) on the name and publishes them in one transaction,
 * through the same publisher, permission checks and Basename routing as the name's Profile.
 */
function PointBack({ name, wallet, failing, open, onOpenChange, here }: { name: string; wallet: Address; failing: PrimaryTarget[]; open: boolean; onOpenChange: (o: boolean) => void; here?: boolean }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={here ? "Point It Here" : "Point It Back"} art="🔁" sub={name}>
      {open ? (
        <NameProvider name={name}>
          <Body wallet={wallet} failing={failing} onClose={() => onOpenChange(false)} here={here} />
        </NameProvider>
      ) : null}
    </Sheet>
  )
}

function Body({ wallet, failing, onClose, here }: { wallet: Address; failing: PrimaryTarget[]; onClose: () => void; here?: boolean }) {
  const m = useName()
  const qc = useQueryClient()
  const raw = useQuery({ queryKey: ["point-back", m.name, failing.map(targetKey)], queryFn: () => fetchRawAddrs(m.name, failing), staleTime: 30_000, retry: 1 })
  const fixes = useMemo(() => (raw.data ? planPointBack(raw.data, wallet, failing) : []), [raw.data, wallet, failing])

  // stage the records while the sheet is open; take them back out if it closes unpublished
  const staged = useRef<string[]>([])
  const published = useRef(false)
  const { setRecord } = m.drafts
  // drafts the owner staged before opening this sheet stay put when it closes
  const before = useRef(m.drafts.records)
  useEffect(() => {
    for (const f of fixes) {
      const id = addressDef(f.coinType).id
      if (!(id in before.current) && !staged.current.includes(id)) staged.current.push(id)
      setRecord(id, wallet)
    }
  }, [fixes, wallet, setRecord])
  // runs after the sheet unmounts, when this name's useDrafts can no longer write: edit storage directly
  const { name, recordsChainId } = m
  useEffect(() => () => {
    if (!published.current) unstageRecords(name, recordsChainId, staged.current)
  }, [name, recordsChainId])

  const state = m.stateFor("records")
  const can = m.can.records
  const [done, setDone] = useState(false)
  const seen = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (state.mined && state.txHash && seen.current !== state.txHash) {
      seen.current = state.txHash
      published.current = true
      setDone(true)
      cheer()
      award("launch")
      qc.invalidateQueries({ queryKey: ["primary-points-to", m.name] })
    }
  }, [state.mined, state.txHash, m.name, qc])

  if (raw.isLoading) return <div className="space-y-2"><Skel className="h-16" /><Skel className="h-16" /></div>
  if (raw.isError) return <Note tone="info" art="🔭" title={`Couldn't load ${m.name}'s addresses`} action={<Btn size="sm" tone="white" onClick={() => raw.refetch()}>Try again</Btn>} />
  if (!fixes.length) return <Note tone="ok" art="✅" title={`${m.name} already points to your wallet`} />

  const phase = state.sending ? "sign" : state.mining ? "mining" : done ? "done" : "idle"
  const others = m.pending.records.length - fixes.length
  const reason = !can.capable
    ? can.incapable ?? "This name can't be changed here."
    : can.checking || !can.allowed
      ? null // EditNote says why
      : state.blocked
        ? "Wait for the other transaction to finish."
        : null
  const chain = (where: string) => TARGETS.find((t) => (where === "Default" ? t.kind === "default" : where === "Ethereum" ? t.kind === "home" : t.kind === "l2" && t.label.toLowerCase().includes(where.toLowerCase())))

  return (
    <div className="space-y-3">
      <p className="t-body px-1">
        Sets {fixes.length === 1 ? "this address" : "these addresses"} on {m.name} to your wallet, <span className="mono text-[0.9em] text-ink">{shortAddr(wallet)}</span>.
      </p>
      <Rows>
        {fixes.map((f) => {
          const t = chain(f.where)
          return (
            <Row
              key={f.coinType}
              lead={t ? <ChainMark target={t} size={40} /> : <Art e="🌐" size={40} />}
              title={f.where}
              sub={f.covers.length > 1 || f.covers[0] !== f.where ? `Shows your name on ${listJoin(f.covers)}` : "Shows your name there"}
            />
          )
        })}
      </Rows>
      {fixes.filter((f) => f.replaces).map((f) => (
        <Danger key={f.coinType} title={`Money sent to ${m.name} will come to your wallet`}>
          On {f.where === "Default" ? "chains with no address of their own" : f.where}, it goes to <Addr value={f.replaces!} chars={4} className="!text-white" /> now.
        </Danger>
      ))}
      {others > 0 ? <Note tone="info" art="📝" title={`Also publishes your ${others} other ${others === 1 ? "change" : "changes"} to ${m.name}`} /> : null}
      <EditNote />
      {phase !== "idle" ? <TxSteps phase={phase} hash={state.txHash} explorer={m.explorer} /> : null}
      {phase !== "idle" && !done ? null : done ? (
        <Btn block size="lg" tone="green" onClick={onClose}>Yay!</Btn>
      ) : (
        <>
          <Btn block size="lg" tone="sun" disabled={!!reason || !can.allowed || phase !== "idle"} onClick={m.publish.records}>
            <Art e="🔁" size={24} /> {here ? "Point it here" : "Point it back"}
          </Btn>
          {reason ? <p className="text-center text-[14px] font-medium text-soft">{reason}</p> : can.allowed ? <p className="text-center text-[13px] text-faint">One transaction on {m.writeChain.chain.name === "Base" ? "Base" : "Ethereum"}</p> : null}
        </>
      )}
    </div>
  )
}

/**
 * The "Point it back" button and its sheet. `here`: the name points to another wallet now, so it is
 * "Point it here" (it never pointed to this one).
 */
function PointBackButton({ name, wallet, failing, here }: { name: string; wallet: Address; failing: PrimaryTarget[]; here?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Btn size="sm" tone="white" onClick={() => setOpen(true)}>{here ? "Point it here" : "Point it back"}</Btn>
      <PointBack name={name} wallet={wallet} failing={failing} open={open} onOpenChange={setOpen} here={here} />
    </>
  )
}

export { PointBack, PointBackButton }
