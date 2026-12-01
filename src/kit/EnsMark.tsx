import { siEns } from "simple-icons"
import { cn } from "cn"

/**
 * The ENS mark, in the text colour around it, sized like text. Used where we say what the app is for
 * (ENS names), never as our own logo: records.xyz is built on ENS, not by it.
 */
function EnsMark({ className, title = "ENS" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={title} className={cn("inline-block h-[1em] w-[1em] shrink-0 align-[-0.14em]", className)}>
      <path d={siEns.path} fill="currentColor" />
    </svg>
  )
}

export { EnsMark }
