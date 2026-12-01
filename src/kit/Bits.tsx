import * as React from "react"
import { cn } from "cn"
import { Art } from "./Art"
import { Mascot, type MascotMood } from "./Mascot"
import { Btn } from "./Btn"

/** Shimmering placeholder while something loads. */
function Skel({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn("skel", className)} style={style} />
}

/** A friendly empty or error state: the mascot (or a floating picture), a line, and maybe a button. */
function Empty({ art, mood = "think", title, body, action, className }: { art?: string; mood?: MascotMood; title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}>
      {art ? <Art e={art} size={84} className="animate-floaty" /> : <Mascot size={120} mood={mood} />}
      <div className="t-h2">{title}</div>
      {body ? <p className="t-body max-w-[34ch]">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export type NoteTone = "info" | "ok" | "wait" | "err"
const NOTE: Record<NoteTone, { bg: string; fg: string; art: string }> = {
  info: { bg: "bg-lilac", fg: "text-ink", art: "💬" },
  ok: { bg: "bg-ok-bg", fg: "text-ink", art: "✅" },
  wait: { bg: "bg-wait-bg", fg: "text-ink", art: "⏳" },
  err: { bg: "bg-err-bg", fg: "text-ink", art: "⚠️" },
}

/** A tinted callout: why something is blocked, what will happen, a warning. */
/**
 * `side` puts a short action on the right of the text, one compact row; without it the action
 * sits under the text (for long labels or several buttons).
 */
function Note({ tone = "info", art, title, children, action, side, className }: { tone?: NoteTone; art?: string; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; side?: boolean; className?: string }) {
  const t = NOTE[tone]
  return (
    <div className={cn("flex gap-3 rounded-[22px] p-4", side && action ? "items-center" : "items-start", t.bg, t.fg, className)}>
      <Art e={art ?? t.art} size={30} className={cn("shrink-0", !(side && action) && "mt-0.5")} />
      <div className="min-w-0 flex-1 text-[15px] leading-snug [overflow-wrap:anywhere]">
        {title ? <div className="font-semibold">{title}</div> : null}
        {children ? <div className={cn("text-pretty", title && "mt-0.5 text-soft", tone === "err" && title && "text-ink/80")}>{children}</div> : null}
        {action && !side ? <div className="mt-3">{action}</div> : null}
      </div>
      {action && side ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/**
 * The red card for things that can't be undone or lock someone out. It deliberately breaks the
 * pastel calm: solid red, white text.
 */
function Danger({ title, children, action, className }: { title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-[22px] bg-alert p-4 text-white shadow-[0_6px_0_#a82828]", className)}>
      <Art e="⚠️" size={30} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[15px] leading-snug [overflow-wrap:anywhere]">
        <div className="font-semibold">{title}</div>
        {children ? <div className="mt-0.5 text-white/90">{children}</div> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  )
}

/** Progress through a few steps. */
function Dots({ total, at, done = at }: { total: number; at: number; done?: number }) {
  return (
    <span className="dots" aria-label={`Step ${at + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn(i < done && "on", i === at && "now")} />
      ))}
    </span>
  )
}

/** How full something is (the sticker book): one bar style everywhere, an indigo fill on a soft ink track. */
function Meter({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <span role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className={cn("block h-3 overflow-hidden rounded-full bg-ink/10", className)}>
      <span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${value > 0 ? Math.max(4, pct) : 0}%` }} />
    </span>
  )
}

/** "load more" / "show all" under a list. */
function MoreButton({ onClick, children, busy }: { onClick: () => void; children: React.ReactNode; busy?: boolean }) {
  return (
    <div className="mt-4 flex justify-center">
      <Btn tone="white" size="sm" onClick={onClick} disabled={busy}>{busy ? "Loading…" : children}</Btn>
    </div>
  )
}

export { Skel, Empty, Note, Danger, Dots, Meter, MoreButton }
