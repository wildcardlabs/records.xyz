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

/**
 * Two soft white circles bleeding off a tile's corners, like the hero cards': a big one and a small one
 * (now and then a ring), each tile its own sizes, corners and strength, so a grid of them never looks
 * stamped. Drawn from the tile's own name, so a tile looks the same on every visit.
 */
function shapes(seed: string): Record<string, string> {
  // FNV-1a, then a small generator: the same name always gives the same circles
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const next = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296
  const between = (lo: number, hi: number) => lo + (hi - lo) * next()
  const CORNERS = [
    { v: "top", h: "left", x: -1, y: -1 },
    { v: "top", h: "right", x: 1, y: -1 },
    { v: "bottom", h: "left", x: -1, y: 1 },
    { v: "bottom", h: "right", x: 1, y: 1 },
  ]
  const big = Math.floor(next() * 4)
  // the small one goes in another corner, usually the opposite one
  const small = next() < 0.65 ? 3 - big : [0, 1, 2, 3].filter((c) => c !== big)[Math.floor(next() * 3)]
  const place = (k: "a" | "b", c: (typeof CORNERS)[number], off: number) => ({
    [`--${k}-top`]: c.v === "top" ? "0" : "auto",
    [`--${k}-bottom`]: c.v === "bottom" ? "0" : "auto",
    [`--${k}-left`]: c.h === "left" ? "0" : "auto",
    [`--${k}-right`]: c.h === "right" ? "0" : "auto",
    // pushed out past the corner by a share of its own size, so wide tiles keep the proportions
    [`--${k}-move`]: `translate(${c.x * off}%, ${c.y * between(off - 8, off + 8)}%)`,
  })
  const ring = next() < 0.3
  // the big one: usually a large circle off a corner, now and then a broad arc sweeping across
  const sweep = next() < 0.25
  const aSize = sweep ? between(150, 175) : between(70, 140)
  const aOff = sweep ? between(42, 52) : between(14, 38)
  // bigger circles are fainter, so the tile stays calm
  const aAlpha = (sweep ? between(0.16, 0.22) : between(0.2, 0.32)) * (aSize > 110 ? 0.85 : 1)
  // the small one: off its corner, or floating a little way in
  const bOff = next() < 0.35 ? between(-60, -20) : between(5, 30)
  return {
    ...place("a", CORNERS[big], aOff),
    "--a-size": aSize.toFixed(1),
    "--a-alpha": aAlpha.toFixed(2),
    ...place("b", CORNERS[small], bOff),
    "--b-size": between(18, 48).toFixed(1),
    "--b-alpha": between(0.16, 0.3).toFixed(2),
    "--b-ring": ring ? "1" : "0",
  }
}

/** One mini app on a shelf: a big 3D picture on a pastel square, its name underneath. */
function Tile({ art, title, sub, tint = "lilac", badge, hot, to, onClick, disabled, className }: TileProps) {
  const seed = `${typeof title === "string" ? title : ""}${art}${tint}`
  const style = React.useMemo(() => ({ "--c": TINTS[tint], ...shapes(seed) }) as React.CSSProperties, [tint, seed])
  const body = (
    <>
      {badge !== undefined && badge !== null && badge !== false ? <span className={cn("tile-badge", hot && "hot")}>{badge}</span> : null}
      <span className="tile-art"><Art e={art} /></span>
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
