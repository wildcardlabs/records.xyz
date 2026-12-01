import { Check, Copy, ExternalLink } from "lucide-react"
import { useState } from "react"
import { cn } from "cn"
import { shortAddr } from "@/lib/format"

/**
 * An address (or hash) shown short, with a copy button and an explorer link. Tapping the text
 * copies too. `explorer` is the explorer's base url; pass `kind="tx"` for a transaction hash.
 */
function Addr({ value, explorer = "https://etherscan.io", kind = "address", chars = 4, label, className, plain }: { value: string; explorer?: string | false; kind?: "address" | "tx"; chars?: number; label?: string; className?: string; plain?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 align-middle", className)}>
      <button type="button" onClick={copy} title={`Copy ${value}`} className={cn("hit min-w-0 truncate font-semibold tabular", !plain && "mono")}>
        {label ?? shortAddr(value, chars)}
      </button>
      <button type="button" onClick={copy} aria-label="Copy" className="hit grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-sand hover:text-primary">
        {copied ? <Check className="size-4 text-ok" strokeWidth={3} /> : <Copy className="size-3.5" strokeWidth={2.4} />}
      </button>
      {explorer ? (
        <a href={`${explorer}/${kind}/${value}`} target="_blank" rel="noreferrer" aria-label="Open in explorer" className="hit ml-2 grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-sand hover:text-primary">
          <ExternalLink className="size-3.5" strokeWidth={2.4} />
        </a>
      ) : null}
    </span>
  )
}

export { Addr }
