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

/** One mini app on a shelf: a 3D picture in the tile's own hue on a pastel square, its name underneath. */
function Tile({ art, title, sub, tint = "lilac", badge, hot, to, onClick, disabled, className }: TileProps) {
  const style = { "--c": TINTS[tint] } as React.CSSProperties
  const body = (
    <>
      {badge !== undefined && badge !== null && badge !== false ? <span className={cn("tile-badge", hot && "hot")}>{badge}</span> : null}
      <span className="tile-art"><Art e={art} hue={tint} /></span>
      {/* the words stack under the picture, or beside it when the tile lies across a row */}
      <span className="tile-words">
        <span className="tile-title">{title}</span>
        {sub ? <span className="tile-sub">{sub}</span> : null}
      </span>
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

// literal class names, so Tailwind sees them
const PHONE: Record<number, string> = { 2: "[--cols:2]", 3: "[--cols:3]", 4: "[--cols:4]" }
const WIDE: Record<number, string> = { 2: "sm:[--cols:2]", 3: "sm:[--cols:3]", 4: "sm:[--cols:4]", 5: "sm:[--cols:5]" }

/**
 * How many columns `n` tiles get, so no row ends with one tile alone: the usual count when it
 * fits, else one that fills the rows (4 → 2×2 on phones, 5 → one row of 5 on wide screens). When
 * no count works (7 on a phone), `lone` says the last tile lies across its row instead.
 */
function railCols(n: number, base: number, alts: number[]): { cols: number; lone: boolean } {
  const leavesOne = (c: number) => n > c && n % c === 1
  if (!leavesOne(base)) return { cols: base, lone: false }
  const fits = alts.find((c) => n % c === 0) ?? alts.find((c) => !leavesOne(c))
  return fits ? { cols: fits, lone: false } : { cols: base, lone: true }
}

/**
 * The grid tiles sit in: 3 across on phones, 4 on wider screens (`three` keeps 3, `two` makes 2→3).
 * It counts its tiles and picks the columns so that no tile is left alone on the last row.
 */
function Rail({ two, three, plain, className, children }: { two?: boolean; three?: boolean; /** a collection: fixed columns, every tile the same size, the last row simply shorter */ plain?: boolean; className?: string; children: React.ReactNode }) {
  if (plain) return <div className={cn("rail stagger", PHONE[3], WIDE[4], className)}>{children}</div>
  const n = React.Children.toArray(children).length
  const phone = railCols(n, two ? 2 : 3, two ? [3] : [2])
  const wide = railCols(n, two || three ? 3 : 4, two || three ? [4, 2] : [5, 3])
  return <div className={cn("rail stagger", PHONE[phone.cols], WIDE[wide.cols], phone.lone && "lone-p", wide.lone && "lone-w", className)}>{children}</div>
}

export { Tile, Rail }
