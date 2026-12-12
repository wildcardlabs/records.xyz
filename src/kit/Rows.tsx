import * as React from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ChevronRight } from "lucide-react"
import { cn } from "cn"

/** A white rounded list; its children are `Row`s divided by hairlines. */
function Rows({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rows", className)}>{children}</div>
}

type RowProps = {
  /** left visual: an <Art>, an <Avatar>, a coloured dot… */
  lead?: React.ReactNode
  title: React.ReactNode
  sub?: React.ReactNode
  /** right side: a chip, an amount, a button */
  end?: React.ReactNode
  to?: string
  href?: string
  onClick?: () => void
  /** expandable: content shown under the row when tapped */
  more?: React.ReactNode
  defaultOpen?: boolean
  className?: string
}

/**
 * One line of a list, made for thumbs: 64px tall, a picture on the left, a title and a grey
 * subtitle, something on the right. With `to` it navigates; with `more` it opens in place.
 */
function Row({ lead, title, sub, end, to, href, onClick, more, defaultOpen, className }: RowProps) {
  const [open, setOpen] = React.useState(!!defaultOpen)
  const inner = (
    <>
      {lead ? <span className="grid shrink-0 place-items-center">{lead}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="t-h3 block break-words">{title}</span>
        {sub ? <span className="t-small mt-0.5 block break-words">{sub}</span> : null}
      </span>
      {end ? <span className="flex shrink-0 items-center gap-2">{end}</span> : null}
      {to || href ? <ChevronRight className="size-5 shrink-0 text-faint" strokeWidth={2.6} /> : null}
      {more ? <ChevronDown className={cn("size-5 shrink-0 text-faint transition-transform", open && "rotate-180")} strokeWidth={2.6} /> : null}
    </>
  )
  if (to) return <Link to={to} className={cn("row", className)}>{inner}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cn("row", className)}>{inner}</a>
  if (more) {
    return (
      <div className={className}>
        <button type="button" className="row" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{inner}</button>
        {open ? <div className="animate-rise px-4 pb-4">{more}</div> : null}
      </div>
    )
  }
  if (onClick) return <button type="button" className={cn("row", className)} onClick={onClick}>{inner}</button>
  return <div className={cn("row", className)}>{inner}</div>
}

/** label → value pairs inside an expanded row or a card. */
function Facts({ items, className }: { items: { label: React.ReactNode; value: React.ReactNode }[]; className?: string }) {
  return (
    // labels sit on the same line as their value's first line (items-baseline), whatever its height
    <dl className={cn("facts grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 rounded-inner bg-paper p-4 text-sub", className)}>
      {items.map((it, i) => (
        <React.Fragment key={i}>
          <dt className="text-soft">{it.label}</dt>
          <dd className="m-0 min-w-0 break-words text-right font-semibold">{it.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  )
}

export { Rows, Row, Facts }
