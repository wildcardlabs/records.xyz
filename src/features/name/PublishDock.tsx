import { useEffect, useRef, useState } from "react"
import { ChevronDown, X } from "lucide-react"
import { cn } from "cn"
import { Art, Btn, TxSteps } from "@/kit"
import { award, cheer } from "@/game"
import { type PublishGroup, useName } from "./model"

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

const NOUN: Record<PublishGroup, [string, string]> = {
  accounts: ["proven wallet change", "proven wallet changes"],
  records: ["profile change", "profile changes"],
  access: ["edit access change", "edit access changes"],
  links: ["shared profile change", "shared profile changes"],
}

/**
 * Staged changes for one group, docked above the tab bar: how many, what they are (tap to see and
 * discard each), and the publish button with its transaction progress. Celebrates when mined.
 * Renders nothing while there is nothing staged and nothing in flight.
 */
function PublishDock({ group, className }: { group: PublishGroup; className?: string }) {
  const m = useName()
  const rows = m.pending[group]
  const state = m.stateFor(group)
  const can = m.can[group]
  const [open, setOpen] = useState(false)
  const [justDone, setJustDone] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const seen = useRef<string | null>(null)

  useEffect(() => {
    if (state.mined && state.txHash && seen.current !== state.txHash) {
      seen.current = state.txHash
      setJustDone(state.txHash)
      cheer(ref.current)
      award("launch")
      if (group === "access") award("keys")
      if (group === "links") award("sharer")
      const t = setTimeout(() => setJustDone(null), 6000)
      return () => clearTimeout(t)
    }
  }, [state.mined, state.txHash, group])

  const count = rows.length
  const inFlight = state.sending || state.mining
  if (count === 0 && !inFlight && !justDone && !state.catchingUp) return null

  const [one, many] = NOUN[group]
  const phase = state.sending ? "sign" : state.mining ? "mining" : justDone || state.catchingUp ? "done" : "idle"
  const reason = !can.capable
    ? can.incapable ?? "These changes can't be published here."
    : can.checking
      ? "Checking permissions…"
      : !can.allowed
        ? m.isConnected ? "Your wallet can't publish these." : "Connect wallet to publish."
        : state.blocked
          ? "Wait for the other transaction to finish."
          : null

  return (
    <div ref={ref} className={cn("sticky bottom-[calc(var(--tabs)+env(safe-area-inset-bottom)+8px)] z-20 mt-6 animate-rise", className)}>
      <div className="card overflow-hidden !shadow-[0_6px_0_rgba(42,37,80,.05),0_18px_44px_rgba(42,37,80,.2)] ring-4 ring-lilac">
        {phase === "idle" ? (
          <>
            <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 pt-4 pb-2 text-left" aria-expanded={open}>
              <Art e="📝" size={34} />
              <span className="min-w-0 flex-1">
                <span className="t-h3 block">{count} {count === 1 ? one : many} ready</span>
                <span className="t-small block">{open ? "Tap × to discard one" : "Tap to review"}</span>
              </span>
              <ChevronDown className={cn("size-5 text-faint transition-transform", open && "rotate-180")} strokeWidth={2.6} />
            </button>
            {open ? (
              <ul className="mx-4 mb-2 divide-y divide-line rounded-inner bg-paper">
                {rows.map((r) => (
                  <li key={r.key} className="flex items-center gap-3 px-3 py-2.5">
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-body font-bold text-white", r.status === "removing" ? "bg-alert" : "bg-ok")}>{r.status === "removing" ? "−" : "+"}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sub font-semibold", r.tabular && "mono")}>{r.tabular ? r.label : cap(r.label)}</span>
                      <span className={cn("block truncate text-footnote text-soft", r.tabular && "tabular")}>{cap(r.detail)}</span>
                      {r.warn ? <span className="mt-0.5 block text-footnote font-semibold text-err">{r.warn}</span> : null}
                    </span>
                    <button type="button" onClick={r.onDiscard} aria-label={`Discard ${r.label}`} className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-soft shadow-[var(--shadow)]">
                      <X className="size-4" strokeWidth={3} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="px-4 pt-1 pb-4">
              <Btn block size="lg" tone="sun" disabled={!!reason} onClick={m.publish[group]}>
                <Art e="🚀" size={24} /> Publish {count === 1 ? "it" : `all ${count}`}
              </Btn>
              {reason ? <p className="mt-2.5 text-center text-sub font-medium text-soft">{reason}</p> : <p className="mt-2.5 text-center text-footnote text-soft">One transaction on {m.writeChain.label === "base" ? "Base" : m.writeChain.label === "mainnet" ? "Ethereum" : m.writeChain.label}</p>}
            </div>
          </>
        ) : (
          <div className="p-4">
            {phase === "done" ? (
              <div className="mb-3 flex items-center gap-2 px-1">
                <span className="min-w-0 flex-1">
                  <span className="t-h3 block">Published!</span>
                  {state.catchingUp ? <span className="t-small block">Updating… it shows here in a few seconds.</span> : null}
                </span>
                {state.catchingUp ? null : <button type="button" className="t-small font-semibold" onClick={() => setJustDone(null)}>Close</button>}
              </div>
            ) : null}
            <TxSteps phase={phase} hash={state.txHash} explorer={m.explorer} />
          </div>
        )}
      </div>
    </div>
  )
}

export { PublishDock }
