import * as React from "react"
import { cn } from "cn"
import { Art } from "@/kit"



/** A numbered step of a quest: the number turns into a tick when it's done. */
function Step({ n, done, title, art, action, children, className }: { n: number; done?: boolean; title: React.ReactNode; art?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-7", className)}>
      <h2 className="mb-3 flex items-center gap-2.5 text-[clamp(19px,4.8vw,23px)] leading-tight font-semibold">
        {done ? (
          <Art key="done" e="✅" size={36} className="animate-popin" />
        ) : (
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-[17px] font-bold text-primary shadow-[var(--shadow)]">{n}</span>
        )}
        {art ? <Art e={art} size="1.25em" /> : null}
        <span className="min-w-0 flex-1">{title}</span>
        {action ? <span className="text-[15px] font-semibold">{action}</span> : null}
      </h2>
      {children}
    </section>
  )
}

/** One check that lights up: grey while unknown, a spinner-ish wait, then green ✅ or red ❌. */
function Check({ state, title, sub, action }: { state: "idle" | "wait" | "ok" | "err" | "warn"; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  const art = state === "ok" ? "✅" : state === "err" ? "❌" : state === "warn" ? "⚠️" : state === "wait" ? "⏳" : null
  return (
    <div className={cn("flex items-start gap-3 rounded-[20px] p-3.5 transition-colors duration-300", state === "ok" ? "bg-ok-bg" : state === "err" ? "bg-err-bg" : state === "warn" ? "bg-wait-bg" : "bg-white shadow-[var(--shadow)]")}>
      <span className="grid size-9 shrink-0 place-items-center">
        {art ? <Art key={state} e={art} size={30} className={cn("animate-popin", state === "wait" && "animate-pulse-soft")} /> : <span className="size-6 rounded-full border-[3px] border-dashed border-faint" />}
      </span>
      <span className="min-w-0 flex-1 pt-1">
        <span className={cn("block text-[16px] leading-snug font-semibold break-words", state === "idle" && "text-faint")}>{title}</span>
        {sub ? <span className="t-small mt-0.5 block break-words">{sub}</span> : null}
        {action ? <span className="mt-2.5 block">{action}</span> : null}
      </span>
    </div>
  )
}

export { Step, Check }
