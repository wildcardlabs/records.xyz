import * as React from "react"
import { Rows, Row } from "./Rows"
import { Shelf } from "./Screen"

export type FaqItem = { art: string; q: string; a: React.ReactNode }

/**
 * "Good to Know": short questions that open in place to a short answer. Every mini app's help list
 * is this one shelf. (Items still carry an `art`; the list reads better as plain questions.)
 */
function Faq({ items, className }: { items: FaqItem[]; className?: string }) {
  if (!items.length) return null
  return (
    <Shelf title="Good to Know" art="💡" className={className}>
      {/* a plain list on the page: secondary help shouldn't be one more white card */}
      <Rows className="!overflow-visible !rounded-none !bg-transparent !shadow-none [&_.row]:!px-1">
        {items.map((it) => (
          <Row key={it.q} title={<span className="text-body">{it.q}</span>} more={<div className="t-body !text-ink/80">{it.a}</div>} />
        ))}
      </Rows>
    </Shelf>
  )
}

export { Faq }
