import * as React from "react"
import { Link } from "react-router-dom"
import { cn } from "cn"
import { Art } from "./Art"
import { Icon } from "./Icon"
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
  /** the round button on the right (an arrow by default); false hides it */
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
      {go === false ? null : <span className="hero-go">{go ?? <Icon name="arrow" className="text-[30px]" />}</span>}
    </>
  )
  const cls = cn("hero", tone !== "primary" && tone, className)
  if (to) return <Link to={to} className={cls} onClick={() => sfx.yay()}>{body}</Link>
  if (onClick) return <button type="button" onClick={() => { sfx.yay(); onClick() }} className={cn(cls, "w-full")}>{body}</button>
  return <div className={cls}>{body}</div>
}

/** A hero's place while the page works out which one to show: the same size, so nothing jumps. */
function HeroSkel({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skel !rounded-[32px]", className)} style={{ height: "max(128px, calc(clamp(64px, 18vw, 96px) + 2 * clamp(20px, 5vw, 30px)))" }} />
}

export { Hero, HeroSkel }
