import * as React from "react"
import { Link } from "react-router-dom"
import { cn } from "cn"
import { Art } from "./Art"
import { sfx } from "@/game/sfx"

/** Pastel backgrounds for tiles, by name. Cycle through them so neighbours differ. */
export const TINTS = { lilac: "var(--lilac)", butter: "var(--butter)", mint: "var(--mint)", rose: "var(--rose)", peach: "var(--peach)", ice: "var(--ice)", aqua: "var(--aqua)", sand: "var(--sand)" } as const
export type Tint = keyof typeof TINTS

type TileProps = {
  art: string
  title: React.ReactNode
  sub?: React.ReactNode
  tint?: Tint
  /** a number or small picture in the top-right corner; `hot` makes it a red attention dot */
  badge?: React.ReactNode
  hot?: boolean
  to?: string
  onClick?: () => void
  disabled?: boolean
  className?: string
}

/** One mini app on a shelf: a big 3D picture on a pastel square, its name underneath. */
function Tile({ art, title, sub, tint = "lilac", badge, hot, to, onClick, disabled, className }: TileProps) {
  const style = { "--c": TINTS[tint] } as React.CSSProperties
  const body = (
    <>
      {badge !== undefined && badge !== null && badge !== false ? <span className={cn("tile-badge", hot && "hot")}>{badge}</span> : null}
      <span className="tile-art"><Art e={art} /></span>
      <span className="tile-title">{title}</span>
      {sub ? <span className="tile-sub">{sub}</span> : null}
    </>
  )
  const cls = cn("tile", className)
  if (to && !disabled) return <Link to={to} className={cls} style={style} onClick={() => sfx.pop()}>{body}</Link>
  return (
    <button type="button" className={cls} style={style} onClick={disabled ? undefined : () => { sfx.pop(); onClick?.() }} aria-disabled={disabled || undefined}>
      {body}
    </button>
  )
}

/** The grid tiles sit in: 3 across on phones, 4 on wider screens (`three` keeps 3, `two` makes 2→3). */
function Rail({ two, three, pairs, className, children }: { two?: boolean; three?: boolean; /** 2 across on phones, 4 on wide screens: for exactly 4 tiles */ pairs?: boolean; className?: string; children: React.ReactNode }) {
  return <div className={cn("rail stagger", two && "two", three && "three", pairs && "pairs", className)}>{children}</div>
}

export { Tile, Rail }
