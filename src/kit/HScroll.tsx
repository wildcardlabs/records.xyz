import * as React from "react"
import { cn } from "cn"

/**
 * A side-scrolling row (see .hscroll in index.css): bleeds to the edge, keeps the same room at both
 * ends, snaps gently, and fades an edge only while there is more to see that way, so the last item
 * is never dimmed once you reach it. `wrapWide` turns it into a wrapping row on wide screens.
 * `track` sets it in a rounded sand track, like the scrolling tabs on History: the items slide and
 * fade inside the track instead of running off the edge of the screen.
 */
function HScroll({ className, wrapWide, track, children, ...props }: { wrapWide?: boolean; track?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const scrollable = el.scrollWidth > el.clientWidth + 1
      el.toggleAttribute("data-more-left", scrollable && el.scrollLeft > 2)
      el.toggleAttribute("data-more-right", scrollable && el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      ro.disconnect()
    }
  }, [])
  const row = (
    <div ref={ref} className={cn("hscroll", wrapWide && "wrap-wide", track && "!m-0 !py-0 [--gap:6px] [--pad:0px] [--fade:28px]", !track && className)} {...props}>
      {children}
    </div>
  )
  // the chips' own corner (20) plus the gap around them (6), rounded to the card step: a pill while the
  // chips fit on one line, and corners that follow the chips' when they wrap onto more (wrapWide)
  return track ? <div className={cn("overflow-hidden rounded-card bg-sand p-1.5", className)}>{row}</div> : row
}

export { HScroll }
