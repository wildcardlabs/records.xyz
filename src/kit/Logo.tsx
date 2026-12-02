import { cn } from "cn"
import { MARK_PARTS, MARK_SOFT, MARK_VIEWBOX, partTransform } from "../../api/_lib/brand"

/** The records.xyz mark alone (the R in four pieces). Sizes like text: 1em square unless `size` is set. */
function LogoMark({ size, className }: { size?: number | string; className?: string }) {
  return (
    <svg viewBox={MARK_VIEWBOX} aria-hidden className={cn("inline-block shrink-0", className)} style={{ width: size ?? "1em", height: size ?? "1em" }}>
      {MARK_PARTS.map((p) => (
        <path key={p.d} d={p.d} fill={p.fill} stroke={p.fill} strokeWidth={MARK_SOFT} strokeLinejoin="round" transform={partTransform(p.cx, p.cy)} />
      ))}
    </svg>
  )
}

/**
 * The logo: the mark and "records.xyz". Set its size with the font size. The mark is 1.15 em: a touch
 * taller than the letters (the top of the "d" to the bottom of the "y" is 0.95 em), so it leads without shouting.
 */
function Logo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="records.xyz" className={cn("inline-flex items-center gap-[0.28em] font-semibold leading-none tracking-[-0.01em] text-ink", className)}>
      <LogoMark size="1.15em" />
      <span aria-hidden>
        records<span className="text-primary">.xyz</span>
      </span>
    </span>
  )
}

export { Logo, LogoMark }
