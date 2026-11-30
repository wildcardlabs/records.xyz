import { useRef } from "react"
import type { Address } from "viem"
import { useConnection, useSwitchChain, useWriteContract } from "wagmi"
import { cn } from "cn"
import { Addr, Art, Btn, Chip, Facts, Hero, Note, Sheet, TxSteps } from "@/kit"
import { cheer } from "@/game"
import { type PrimaryRow, type PrimaryTarget, reverseRegistrarAbi } from "@/lib/ens/primary"
import { asChainId } from "@/lib/wagmi"
import { shortAddr } from "@/lib/format"
import { ChainMark } from "./ChainMark"
import { listJoin, look } from "./sky"
import { useTx } from "./tx"

type Props = {
  target: PrimaryTarget
  row?: PrimaryRow
  /** every row, to say which chains keep their own name when the sun changes */
  rows?: PrimaryRow[]
  name: string
  address: Address
  /** where `name` points for this target: true (your wallet), false, or undefined while checking */
  pointsBack?: boolean
  pointsTo?: Address | null
  open: boolean
  onOpen: () => void
  onClose: () => void
  /** another mission is waiting on the wallet */
  blocked: boolean
  onSigning: (on: boolean) => void
  onLanded: (name: string) => void
  /** render only the sheet: the chain's row is drawn elsewhere (the overview) */
  sheetOnly?: boolean
}

/**
 * Setting the name on one target: its trigger on the screen (the big card for the default, a row for
 * each chain) and the sheet that shows exactly what gets written, signs and celebrates.
 */
function Mission({ target, row, rows, name, address, pointsBack, pointsTo, open, onOpen, onClose, blocked, onSigning, onLanded, sheetOnly }: Props) {
  const l = look(target)
  const sun = target.kind === "default"
  const { chainId: walletChainId } = useConnection()
  const { switchChainAsync } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const art = useRef<HTMLDivElement>(null)
  const tx = useTx(() => {
    cheer(art.current)
    onLanded(name)
  })
  const isSet = !!row && row.name === name && (sun || !row.viaDefault)
  const done = tx.phase === "done"

  async function sign() {
    onSigning(true)
    await tx.run(target.chain.id, async () => {
      try {
        if (walletChainId !== target.chain.id) await switchChainAsync({ chainId: asChainId(target.chain.id) })
        return await writeContractAsync({ address: target.registrar, abi: reverseRegistrarAbi, functionName: "setName", args: [name], chainId: asChainId(target.chain.id) })
      } finally {
        onSigning(false)
      }
    })
  }

  const keepOwn = sun ? (rows ?? []).filter((r) => r.target.kind !== "default" && r.name && !r.viaDefault && r.name !== name) : []
  const borrowed = !sun && !!row?.viaDefault && row.name === name
  const status =
    tx.phase === "mining" ? <Chip tone="wait"><Art e="⏳" size={15} /> Writing…</Chip>
    // set but not pointing back: apps there won't show it, so it isn't a success
    : (isSet || done || borrowed) && pointsBack === false ? <Chip tone="wait"><Art e="⚠️" size={15} /> Not shown</Chip>
    : isSet || done ? <Chip tone="ok"><Art e="✅" size={15} /> Set</Chip>
    : borrowed ? <Chip tone="ok"><Art e="✅" size={15} /> Via default</Chip>
    : null

  const shining = (isSet || done) && pointsBack !== false
  const waiting = (isSet || done) && pointsBack === false
  const trigger = sun ? (
    <Hero
      tone={shining ? "mint" : "sun"}
      visual={<ChainMark target={target} size={72} className="mx-1" />}
      title={shining ? "Your Default" : waiting ? "Default Set, Not Shown" : "Make It Your Default"}
      sub={shining ? `Every chain without its own setting shows ${name}` : waiting ? `${name} doesn't point to your wallet on other chains yet` : "One signature covers every chain without its own setting"}
      onClick={onOpen}
      go={tx.phase === "mining" ? <Art e="⏳" size={30} className="animate-pulse-soft" /> : shining ? <Art e="✅" size={30} /> : waiting ? <Art e="⚠️" size={30} /> : undefined}
    />
  ) : (
    <button type="button" onClick={onOpen} className="row press">
      <ChainMark target={target} size={44} />
      <span className="min-w-0 flex-1">
        <span className="t-h3 block">{l.title}</span>
        <span className="t-small mt-0.5 flex items-center gap-1">
          <span className="truncate">{row?.name ? `Now ${row.name}${row.viaDefault ? " (from default)" : ""}` : "No name yet"}</span>
        </span>
        {pointsBack === false ? <span className="mt-0.5 block text-[13px] font-semibold text-wait">Doesn't point to you here</span> : null}
      </span>
      {status ?? <span className={cn("btn sm shrink-0", pointsBack === false && "white")}>Set</span>}
    </button>
  )

  return (
    <>
      {sheetOnly ? null : trigger}
      <Sheet open={open} onOpenChange={(o) => (o ? onOpen() : onClose())} title={sun ? "Set Your Default" : `Set on ${l.title}`}>
        <div className="pb-2">
          <div ref={art} className="flex flex-col items-center pt-1 pb-4 text-center">
            <ChainMark target={target} size={88} />
            <div className="t-small mt-3 font-semibold">{done ? "Yay! " : ""}{sun ? (done ? "Chains without their own setting show" : "Chains without their own setting will show") : `${l.title} ${done ? "shows" : "will show"}`}</div>
            <div className="t-title mt-0.5 break-all">{name}</div>
          </div>

          <Facts
            items={[
              { label: "Writes", value: <span className="mono">setName("{name}")</span> },
              { label: "Contract", value: <span className="inline-flex flex-col items-end"><span>{l.registrar}</span><Addr value={target.registrar} explorer={target.explorer} className="text-[14px] text-soft" /></span> },
              { label: "For", value: <Addr value={address} explorer={target.explorer} /> },
              { label: "Cost", value: `Gas only, in ETH on ${target.chain.id === 1 ? "Ethereum" : l.title}` },
            ]}
          />

          {pointsBack === false ? (
            <Note tone="wait" art="⚠️" className="mt-3" title={sun ? `${name} doesn't point to you on other chains` : `On ${l.title}, ${name} doesn't point to you`}>
              {sun
                ? "Apps there will only show it once it does. You can still set it now."
                : `It points to ${pointsTo ? shortAddr(pointsTo) : "nothing"} there, so apps won't show it yet. You can still set it now.`}
            </Note>
          ) : null}
          {keepOwn.length ? (
            <Note tone="info" art="ℹ️" className="mt-3">
              {listJoin(keepOwn.map((r) => look(r.target).title))} {keepOwn.length === 1 ? "keeps its own name" : "keep their own names"} ({listJoin([...new Set(keepOwn.map((r) => r.name!))])}).
            </Note>
          ) : null}

          {tx.phase !== "idle" ? <TxSteps className="mt-4" phase={tx.phase} hash={tx.hash} explorer={target.explorer} error={tx.error} /> : null}

          <div className="mt-4">
            {done ? (
              <Btn block size="lg" tone="green" onClick={onClose}>Yay!</Btn>
            ) : tx.phase === "mining" ? (
              <p className="t-small py-2 text-center">You can close this. It keeps going.</p>
            ) : (
              <>
                <Btn block size="lg" disabled={tx.phase === "sign" || blocked} onClick={sign}>
                  {tx.phase === "sign" ? "Check your wallet…" : <><Art e="✍️" size={24} /> {tx.phase === "failed" ? "Try again" : isSet ? "Set it again" : "Sign in wallet"}</>}
                </Btn>
                <p className="t-small mt-2.5 text-center">
                  {blocked ? "Finish the other signature first." : walletChainId !== target.chain.id ? `Your wallet will switch to ${target.chain.id === 1 ? "Ethereum" : l.title}.` : `One transaction on ${target.chain.id === 1 ? "Ethereum" : l.title}.`}
                </p>
              </>
            )}
          </div>
        </div>
      </Sheet>
    </>
  )
}

export { Mission }
