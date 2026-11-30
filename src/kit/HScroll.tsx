import * as React from "react"
import { cn } from "cn"

/**
 * A side-scrolling row (see .hscroll in index.css): bleeds to the edge, keeps the same room at both
 * ends, snaps gently, and fades an edge only while there is more to see that way, so the last item
 * is never dimmed once you reach it. `wrapWide` turns it into a wrapping row on wide screens.
 */
function HScroll({ className, wrapWide, children, ...props }: { wrapWide?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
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
  return (
    <div ref={ref} className={cn("hscroll", wrapWide && "wrap-wide", className)} {...props}>
      {children}
    </div>
  )
}

export { HScroll }
