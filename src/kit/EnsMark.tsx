import { siEns } from "simple-icons"
import { cn } from "cn"

/**
 * The ENS mark, in ENS blue, sized like text. Used where we say what the app is for (ENS names),
 * never as our own logo: records.xyz is built on ENS, not by it.
 */
function EnsMark({ className, title = "ENS" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={title} className={cn("inline-block h-[1em] w-[1em] shrink-0 align-[-0.14em]", className)}>
      <defs>
        <linearGradient id="ens-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6bb5ff" />
          <stop offset="1" stopColor="#3c7cf6" />
        </linearGradient>
      </defs>
      <path d={siEns.path} fill="url(#ens-mark)" />
    </svg>
  )
}

export { EnsMark }
