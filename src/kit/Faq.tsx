import * as React from "react"
import { Art } from "./Art"
import { Rows, Row } from "./Rows"
import { Shelf } from "./Screen"

export type FaqItem = { art: string; q: string; a: React.ReactNode }

/**
 * "Good to Know": short questions, each with its own picture, that open in place to a short
 * answer. Every mini app's help list is this one shelf.
 */
function Faq({ items, className }: { items: FaqItem[]; className?: string }) {
  if (!items.length) return null
  return (
    <Shelf title="Good to Know" art="💡" className={className}>
      <Rows>
        {items.map((it) => (
          <Row key={it.q} lead={<Art e={it.art} size={30} />} title={<span className="text-[16px]">{it.q}</span>} more={<div className="t-body !text-ink/80">{it.a}</div>} />
        ))}
      </Rows>
    </Shelf>
  )
}

export { Faq }
