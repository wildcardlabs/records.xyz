import * as React from "react"
import { cn } from "cn"
import { Art } from "./Art"
import { Addr } from "./Addr"
import { Mascot, type MascotMood } from "./Mascot"

export type TxPhase = "idle" | "approve" | "sign" | "mining" | "done" | "failed"

const STEPS: { key: TxPhase; art: string; label: string }[] = [
  { key: "sign", art: "✍️", label: "Sign in your wallet" },
  { key: "mining", art: "⏳", label: "Writing onchain" },
  { key: "done", art: "🎉", label: "Done" },
]
const order = (p: TxPhase) => (p === "approve" ? 0 : STEPS.findIndex((s) => s.key === p))

/**
 * Where a transaction is: sign → onchain → done, as three pictures that light up in turn, with
 * the transaction hash once there is one. Use it inside a Sheet or a card while sending.
 */
function TxSteps({ phase, hash, explorer, error, approveLabel, className }: { phase: TxPhase; hash?: string; explorer?: string; error?: React.ReactNode; approveLabel?: string; className?: string }) {
  const at = order(phase)
  // the mascot keeps you company: wondering while you sign, waiting while it's written, cheering when it lands
  const mood: MascotMood = phase === "done" ? "happy" : phase === "failed" ? "sad" : phase === "mining" ? "idle" : phase === "idle" ? "idle" : "think"
  return (
    <div className={cn("rounded-[24px] bg-paper p-4", className)}>
      <div className="mb-2 flex justify-center">
        <Mascot size={72} mood={mood} />
      </div>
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
                {i === 0 && phase === "approve" ? approveLabel ?? "Approve in your wallet" : s.label}
              </span>
            </li>
          )
        })}
      </ol>
      {/* the row is baseline-aligned: the label and the hash use different fonts */}
      {hash ? (
        <div className="mt-3 flex items-baseline justify-center gap-1.5 text-[14px] text-soft">
          Transaction <Addr value={hash} kind="tx" explorer={explorer} chars={6} />
        </div>
      ) : null}
      {phase === "failed" && error ? <div className="mt-3 text-center text-[14px] font-medium text-err">{error}</div> : null}
    </div>
  )
}

export { TxSteps }
