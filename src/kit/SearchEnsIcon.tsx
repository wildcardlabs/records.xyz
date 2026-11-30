import { siEns } from "simple-icons"
import { cn } from "cn"
import { GLYPH } from "./Icon"

/**
 * The magnifier with the ENS mark in its lens: "search ENS names". The tab bar's main button.
 * The mark sits centred in the lens (lens centre 10.5,10.5, inner radius 4.9 in the 24-unit box).
 */
function SearchEnsIcon({ className }: { className?: string }) {
  const s = 0.36
  const at = 10.5 - 12 * s
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("inline-block h-[1em] w-[1em] shrink-0 fill-current", className)}>
      <path d={GLYPH.search} />
      <path d={siEns.path} transform={`translate(${at} ${at}) scale(${s})`} />
    </svg>
  )
}

export { SearchEnsIcon }
