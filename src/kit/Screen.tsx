import * as React from "react"
import { useNavigate } from "react-router-dom"
import { cn } from "cn"
import { Art } from "./Art"
import { Round } from "./Btn"
import { Icon } from "./Icon"
import { useShell } from "@/shell/context"

/** A whole screen: the shared column, room for the tab bar, and a gentle entrance. */
function Screen({ className, children, enter = "in" }: { className?: string; children: React.ReactNode; enter?: "in" | "up" | "none" }) {
  return <main className={cn("screen", enter === "in" && "screen-in", enter === "up" && "screen-up", className)}>{children}</main>
}

/**
 * The sticky bar at the top of a mini app: a round back button, the app's picture and title, and
 * a slot on the right. Back always returns to the page you came from. `back` is only where to go when
 * there is no page before this one in the app (a link opened in a new tab, a shared link).
 * The right slot holds the wallet button unless a page puts its own there (`right={null}` leaves it empty).
 */
function TopBar({ title, art, back, sub, right }: { title: React.ReactNode; art?: string; back?: string | false; sub?: React.ReactNode; right?: React.ReactNode }) {
  const nav = useNavigate()
  const { openWallet } = useShell()
  const slot =
    right === undefined ? (
      <Round label="Your wallet" onClick={openWallet}>
        <Icon name="wallet" className="text-[34px]" />
      </Round>
    ) : right
  const goBack = () => {
    const idx: number | undefined = window.history.state?.idx
    if (typeof idx === "number" && idx > 0) nav(-1)
    // opened directly: replace this page with its parent, so the next back doesn't return here
    else nav(typeof back === "string" ? back : "/", { replace: true })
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
          {/* on the narrowest phones the title needs the room more than its picture */}
          {art ? <Art e={art} size={34} className="shrink-0 max-[359px]:hidden" /> : null}
          <div className="min-w-0">
            <h1 className="t-h2 clamp-1">{title}</h1>
            {sub ? <div className="t-small clamp-1">{sub}</div> : null}
          </div>
        </div>
        {slot ? <div className="flex shrink-0 items-center gap-2">{slot}</div> : null}
      </div>
    </div>
  )
}

/** A section heading inside a screen, with an optional picture and a right-hand action. */
function Shelf({ title, art, action, children, className }: { title: React.ReactNode; art?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="shelf-title">
        {/* a 3D picture a little taller than the words */}
        {art ? <Art e={art} size="1.3em" /> : null}
        <span className="min-w-0 flex-1">{title}</span>
        {action ? <span className="shelf-action text-sub font-semibold">{action}</span> : null}
      </h2>
      {children}
    </section>
  )
}

export { Screen, TopBar, Shelf }
