import * as React from "react"
import { cn } from "cn"
import { Art } from "./Art"
import { Btn } from "./Btn"

/** Shimmering placeholder while something loads. */
function Skel({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn("skel", className)} style={style} />
}

/** A friendly empty or error state: a floating picture, a line, and maybe a button. */
function Empty({ art = "🧐", title, body, action, className }: { art?: string; title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}>
      <Art e={art} size={84} className="animate-floaty" />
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
function Note({ tone = "info", art, title, children, action, className }: { tone?: NoteTone; art?: string; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const t = NOTE[tone]
  return (
    <div className={cn("flex items-start gap-3 rounded-[22px] p-4", t.bg, t.fg, className)}>
      <Art e={art ?? t.art} size={30} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[15px] leading-snug">
        {title ? <div className="font-semibold">{title}</div> : null}
        {children ? <div className={cn(title && "mt-0.5 text-soft", tone === "err" && title && "text-ink/80")}>{children}</div> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  )
}

/**
 * The red card for things that can't be undone or lock someone out. It deliberately breaks the
 * pastel calm: solid red, white text.
 */
function Danger({ title, children, action, className }: { title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-[22px] bg-red p-4 text-white shadow-[0_6px_0_#d94848]", className)}>
      <Art e="⚠️" size={30} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[15px] leading-snug">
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
    <span className="dots" aria-label={`step ${at + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn(i < done && "on", i === at && "now")} />
      ))}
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

export { Skel, Empty, Note, Danger, Dots, MoreButton }
