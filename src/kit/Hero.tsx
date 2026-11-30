import * as React from "react"
import { Link } from "react-router-dom"
import { Play } from "lucide-react"
import { cn } from "cn"
import { Art } from "./Art"
import { sfx } from "@/game/sfx"

type HeroProps = {
  title: React.ReactNode
  sub?: React.ReactNode
  art?: string
  /** a custom left-hand visual instead of `art` (an avatar, say) */
  visual?: React.ReactNode
  tone?: "primary" | "sun" | "mint"
  to?: string
  onClick?: () => void
  /** the pulsing round button on the right; false hides it */
  go?: React.ReactNode | false
  className?: string
  children?: React.ReactNode
}

/** The big card at the top of a screen: the one thing to do here. */
function Hero({ title, sub, art, visual, tone = "primary", to, onClick, go, className, children }: HeroProps) {
  const body = (
    <>
      {visual ?? (art ? <Art e={art} size="clamp(64px, 18vw, 96px)" className="animate-floaty shrink-0" /> : null)}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="text-[clamp(22px,6vw,30px)] font-semibold leading-[1.05] break-words">{title}</b>
        {sub ? <small className="text-[clamp(14px,3.6vw,17px)] leading-tight opacity-85">{sub}</small> : null}
        {children}
      </span>
      {go === false ? null : <span className="hero-go">{go ?? <Play className="size-7 translate-x-0.5 fill-current" />}</span>}
    </>
  )
  const cls = cn("hero", tone !== "primary" && tone, className)
  if (to) return <Link to={to} className={cls} onClick={() => sfx.yay()}>{body}</Link>
  if (onClick) return <button type="button" onClick={() => { sfx.yay(); onClick() }} className={cn(cls, "w-full")}>{body}</button>
  return <div className={cls}>{body}</div>
}

export { Hero }
