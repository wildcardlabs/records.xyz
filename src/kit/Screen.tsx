import * as React from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { cn } from "cn"
import { Art } from "./Art"
import { Round } from "./Btn"
import { Icon } from "./Icon"

/** A whole screen: the shared column, room for the tab bar, and a gentle entrance. */
function Screen({ className, children, enter = "in" }: { className?: string; children: React.ReactNode; enter?: "in" | "up" | "none" }) {
  return <main className={cn("screen", enter === "in" && "screen-in", enter === "up" && "screen-up", className)}>{children}</main>
}

/**
 * The sticky bar at the top of a mini app: a round back button, the app's picture and title, and
 * an optional slot on the right. `back` is where the button goes (default: the previous screen).
 */
const safeDecode = (p: string) => {
  try {
    return decodeURIComponent(p)
  } catch {
    return p
  }
}

/** The path at each history index, so a back button can tell whether its parent is the page before. */
const visited: Record<number, string> = {}

function TopBar({ title, art, back, sub, right }: { title: React.ReactNode; art?: string; back?: string | false; sub?: React.ReactNode; right?: React.ReactNode }) {
  const nav = useNavigate()
  const loc = useLocation()
  React.useEffect(() => {
    const idx = window.history.state?.idx
    if (typeof idx === "number") visited[idx] = safeDecode(loc.pathname)
  }, [loc.pathname])
  const goBack = () => {
    const idx: number | undefined = window.history.state?.idx
    const canPop = typeof idx === "number" && idx > 0
    // a fixed parent (a mini app's name page): step back to it when it's the page before, so going
    // back and forth never stacks up history; otherwise open it
    if (typeof back === "string") return canPop && visited[idx - 1] === safeDecode(back) ? nav(-1) : nav(back)
    if (canPop) nav(-1)
    else nav("/")
  }
  return (
    <div className="topbar">
      <div className="col topbar-in">
        {back !== false ? (
          <Round label="Back" onClick={goBack}>
            <Icon name="back" className="text-[28px]" />
          </Round>
        ) : null}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {art ? <Art e={art} size={34} className="shrink-0" /> : null}
          <div className="min-w-0">
            <h1 className="t-h2 clamp-1">{title}</h1>
            {sub ? <div className="t-small clamp-1">{sub}</div> : null}
          </div>
        </div>
        {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
      </div>
    </div>
  )
}

/** A section heading inside a screen, with an optional picture and a right-hand action. */
function Shelf({ title, art, action, children, className }: { title: React.ReactNode; art?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="shelf-title">
        {art ? <Art e={art} size="1.3em" /> : null}
        <span className="min-w-0 flex-1">{title}</span>
        {action ? <span className="text-[15px] font-semibold">{action}</span> : null}
      </h2>
      {children}
    </section>
  )
}

export { Screen, TopBar, Shelf }
