import * as React from "react"
import { cn } from "cn"
import { Art } from "./Art"
import { Addr } from "./Addr"

export type TxPhase = "idle" | "approve" | "sign" | "mining" | "done" | "failed"

const STEPS: { key: TxPhase; art: string; label: string }[] = [
  { key: "sign", art: "✍️", label: "sign in your wallet" },
  { key: "mining", art: "⏳", label: "writing onchain" },
  { key: "done", art: "🎉", label: "done" },
]
const order = (p: TxPhase) => (p === "approve" ? 0 : STEPS.findIndex((s) => s.key === p))

/**
 * Where a transaction is: sign → onchain → done, as three pictures that light up in turn, with
 * the transaction hash once there is one. Use it inside a Sheet or a card while sending.
 */
function TxSteps({ phase, hash, explorer, error, approveLabel, className }: { phase: TxPhase; hash?: string; explorer?: string; error?: React.ReactNode; approveLabel?: string; className?: string }) {
  const at = order(phase)
  return (
    <div className={cn("rounded-[24px] bg-paper p-4", className)}>
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((s, i) => {
          const on = phase !== "failed" && phase !== "idle" && i <= at
          const now = phase !== "failed" && i === at && phase !== "done"
          return (
            <li key={s.key} className="flex flex-col items-center gap-1.5 text-center">
              <span className={cn("grid size-14 place-items-center rounded-full transition-all duration-300", on ? "bg-white shadow-[var(--shadow)]" : "bg-[#efe7da]", now && "animate-pulse-soft")}>
                <Art e={s.art} size={30} className={cn("transition-[filter] duration-300", !on && "grayscale opacity-40")} />
              </span>
              <span className={cn("text-[13px] font-semibold leading-tight", on ? "text-ink" : "text-faint")}>
                {i === 0 && phase === "approve" ? approveLabel ?? "approve in your wallet" : s.label}
              </span>
            </li>
          )
        })}
      </ol>
      {hash ? (
        <div className="mt-3 flex items-center justify-center gap-1 text-[14px] text-soft">
          transaction <Addr value={hash} kind="tx" explorer={explorer} chars={6} />
        </div>
      ) : null}
      {phase === "failed" && error ? <div className="mt-3 text-center text-[14px] font-medium text-err">{error}</div> : null}
    </div>
  )
}

export { TxSteps }
