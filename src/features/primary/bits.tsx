import * as React from "react"
import { cn } from "cn"
import { Art, Btn } from "@/kit"
import { useShell } from "@/shell/context"

/**
 * A little planet: a shaded ball in the chain's colour, maybe with a ring. Grey and faded until
 * `lit`; a star pops onto it when it carries the name you picked (a warning sign when that name
 * does not point back, so apps there would not show it).
 */
function Planet({ hue, ring, lit, star, warn, size = 60, className }: { hue: string; ring?: boolean; lit?: boolean; star?: boolean; warn?: boolean; size?: number; className?: string }) {
  const id = React.useId().replace(/:/g, "")
  const ringStyle = { stroke: `color-mix(in srgb, ${hue} 45%, white)` }
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      <svg viewBox="-14 -14 128 128" aria-hidden className={cn("size-full overflow-visible transition-[filter,opacity] duration-500", !lit && "opacity-45 grayscale")}>
        <defs>
          <radialGradient id={`g${id}`} cx="34%" cy="30%" r="80%">
            <stop offset="0" style={{ stopColor: `color-mix(in srgb, ${hue} 35%, white)` }} />
            <stop offset="0.5" style={{ stopColor: hue }} />
            <stop offset="1" style={{ stopColor: `color-mix(in srgb, ${hue} 70%, var(--ink))` }} />
          </radialGradient>
        </defs>
        {lit ? <circle cx="50" cy="50" r="49" style={{ fill: `color-mix(in srgb, ${hue} 22%, transparent)` }} /> : null}
        {ring ? <path d="M -6 50 A 56 15 0 0 1 106 50" transform="rotate(-18 50 50)" fill="none" strokeWidth="7" strokeLinecap="round" style={ringStyle} /> : null}
        <circle cx="50" cy="50" r="37" fill={`url(#g${id})`} />
        <ellipse cx="38" cy="33" rx="10" ry="6" fill="#fff" opacity=".4" transform="rotate(-30 38 33)" />
        <circle cx="62" cy="60" r="6" fill="var(--ink)" opacity=".1" />
        <circle cx="44" cy="68" r="3.5" fill="var(--ink)" opacity=".08" />
        {ring ? <path d="M -6 50 A 56 15 0 0 0 106 50" transform="rotate(-18 50 50)" fill="none" strokeWidth="7" strokeLinecap="round" style={ringStyle} /> : null}
      </svg>
      {star || warn ? <Art key={warn ? "w" : "s"} e={warn ? "⚠️" : "⭐"} size={Math.round(size * (warn ? 0.4 : 0.46))} className="absolute -top-[8%] -right-[10%] animate-popin drop-shadow-[0_3px_3px_rgba(42,37,80,.2)]" /> : null}
    </span>
  )
}

/** The sun: the default name that shines on every chain without its own. Rays spin while it's lit. */
function Sun({ lit, star, warn, size = 84, className }: { lit?: boolean; star?: boolean; warn?: boolean; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      {lit ? (
        <span
          aria-hidden
          className="absolute inset-[-34%] animate-[spin_16s_linear_2] rounded-full opacity-80"
          style={{
            background: "repeating-conic-gradient(color-mix(in srgb, var(--sun) 55%, transparent) 0 10deg, transparent 10deg 24deg)",
            mask: "radial-gradient(circle, #000 30%, transparent 70%)",
            WebkitMask: "radial-gradient(circle, #000 30%, transparent 70%)",
          }}
        />
      ) : null}
      <Art e="☀️" size={size} className={cn("relative transition-[filter,opacity] duration-500", lit ? "animate-floaty" : "opacity-50 grayscale")} />
      {star || warn ? <Art key={warn ? "w" : "s"} e={warn ? "⚠️" : "⭐"} size={Math.round(size * (warn ? 0.34 : 0.4))} className="absolute -top-[4%] -right-[6%] animate-popin drop-shadow-[0_3px_3px_rgba(42,37,80,.2)]" /> : null}
    </span>
  )
}

/** A numbered step of a quest: the number turns into a tick when it's done. */
function Step({ n, done, title, art, action, children, className }: { n: number; done?: boolean; title: React.ReactNode; art?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mt-7", className)}>
      <h2 className="mb-3 flex items-center gap-2.5 text-title3 leading-tight font-semibold">
        {done ? (
          <Art key="done" e="✅" size={36} className="animate-popin" />
        ) : (
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-body font-bold text-primary shadow-[var(--shadow)]">{n}</span>
        )}
        {art ? <Art e={art} size="1.25em" /> : null}
        <span className="min-w-0 flex-1">{title}</span>
        {action ? <span className="text-sub font-semibold">{action}</span> : null}
      </h2>
      {children}
    </section>
  )
}

/** One check that lights up: grey while unknown, a spinner-ish wait, then green ✅ or red ❌. */
function Check({ state, title, sub, action }: { state: "idle" | "wait" | "ok" | "err" | "warn"; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  const art = state === "ok" ? "✅" : state === "err" ? "❌" : state === "warn" ? "⚠️" : state === "wait" ? "⏳" : null
  return (
    <div className={cn("flex items-start gap-3 rounded-inner p-3.5 transition-colors duration-300", state === "ok" ? "bg-ok-bg" : state === "err" ? "bg-err-bg" : state === "warn" ? "bg-wait-bg" : "bg-white shadow-[var(--shadow)]")}>
      <span className="grid size-9 shrink-0 place-items-center">
        {art ? <Art key={state} e={art} size={30} className={cn("animate-popin", state === "wait" && "animate-pulse-soft")} /> : <span className="size-6 rounded-full border-[3px] border-dashed border-faint" />}
      </span>
      <span className="min-w-0 flex-1 pt-1">
        <span className={cn("block text-body leading-snug font-semibold break-words", state === "idle" && "text-soft")}>{title}</span>
        {sub ? <span className="t-small mt-0.5 block break-words">{sub}</span> : null}
        {action ? <span className="mt-2.5 block">{action}</span> : null}
      </span>
    </div>
  )
}

/**
 * The one "connect first" button of the tools (Extend a Name, Primary Name, Contract Names): the
 * screen stays readable without a wallet, and its main action becomes this.
 */
function ConnectButton({ className }: { className?: string }) {
  const { openWallet } = useShell()
  return (
    <Btn block size="lg" className={className} onClick={openWallet}>
      <Art e="👛" size={28} /> Connect wallet
    </Btn>
  )
}

/**
 * What a page that needs a wallet shows before one is connected: its 3D picture over a butter glow,
 * a title, one line on what connecting unlocks, a small picture of it, and the Connect button. Every
 * such page uses this one card.
 */
function ConnectCard({ art, title, body, children }: { art: string; title: React.ReactNode; body?: React.ReactNode; /** a small picture of what you get */ children?: React.ReactNode }) {
  return (
    <section className="card relative mt-1 flex flex-col items-center overflow-hidden px-6 pt-8 pb-7 text-center">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40" style={{ background: "linear-gradient(180deg, var(--butter), transparent)" }} />
      <Art e={art} size={112} className="relative animate-floaty drop-shadow-[0_10px_10px_rgba(42,37,80,.15)]" />
      <h2 className="t-title relative mt-3">{title}</h2>
      {body ? <p className="t-body relative mt-2 max-w-[34ch] text-balance">{body}</p> : null}
      {children ? <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div> : null}
      <ConnectButton className="relative mt-7" />
    </section>
  )
}

export { Planet, Sun, Step, Check, ConnectButton, ConnectCard }
