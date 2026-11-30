import { useEffect, useId, useRef } from "react"
import { cn } from "cn"

/** coins lying in the gold, just under its surface */
const COINS: [number, number][] = [[44, 22], [80, 30], [118, 20], [152, 32], [62, 50], [102, 48], [138, 56], [86, 70]]

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * The piggy bank: a round pink pig that fills with gold from the belly up as the budget grows.
 * `fill` is 0..1 (1 = the best tier is paid for); past 1 the pig is full and happy. Each time the
 * fill goes up a coin drops into the slot on its back.
 */
export function Piggy({ fill, happy, sleepy, className }: { fill: number; happy?: boolean; sleepy?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "")
  const box = useRef<HTMLDivElement>(null)
  const last = useRef(fill)
  const lastDrop = useRef(0)
  const f = Math.max(0, Math.min(1, fill))
  // the body spans y 46..154; the gold rises from the bottom and stops short of the back, so a full pig is still pink on top
  const top = 154 - f * 92

  useEffect(() => {
    const prev = last.current
    last.current = fill
    if (fill <= prev + 0.001 || reduced() || !box.current) return
    const now = performance.now()
    if (now - lastDrop.current < 140) return
    lastDrop.current = now
    const img = document.createElement("img")
    img.src = "/art/1fa99.webp"
    img.alt = ""
    img.setAttribute("aria-hidden", "true")
    img.style.cssText = "position:absolute;left:47%;top:2%;width:22%;height:auto;pointer-events:none;z-index:2"
    box.current.appendChild(img)
    const a = img.animate(
      [
        { transform: "translate(-50%,-90%) rotate(-25deg)", opacity: 0 },
        { transform: "translate(-50%,-30%) rotate(0deg)", opacity: 1, offset: 0.45 },
        { transform: "translate(-50%,20%) rotate(80deg) scaleX(.25)", opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(.4,0,.6,1)" }
    )
    a.onfinish = () => img.remove()
    a.oncancel = () => img.remove()
  }, [fill])

  return (
    <div ref={box} className={cn("relative aspect-[220/180] select-none", happy && "animate-[hop_0.5s_ease-in-out_2]", className)}>
      <svg viewBox="0 0 220 180" className="block size-full overflow-visible" role="img" aria-label={`piggy bank ${Math.round(f * 100)}% full`}>
        <defs>
          <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--rose)" }} />
            <stop offset="1" style={{ stopColor: "var(--pink)" }} />
          </linearGradient>
          <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--sun)" }} />
            <stop offset="1" style={{ stopColor: "var(--orange)" }} />
          </linearGradient>
          <clipPath id={`${id}-belly`}>
            <ellipse cx="105" cy="100" rx="68" ry="54" />
          </clipPath>
        </defs>

        {/* shadow */}
        <ellipse cx="108" cy="170" rx="72" ry="7" style={{ fill: "var(--ink)" }} opacity="0.08" />
        {/* tail */}
        <path d="M40 96 C24 96 22 80 32 78 C40 76 42 88 34 90" fill="none" style={{ stroke: "var(--pink)" }} strokeWidth="6" strokeLinecap="round" />
        {/* back legs */}
        <rect x="56" y="126" width="24" height="36" rx="11" style={{ fill: "var(--pink)" }} />
        <rect x="128" y="126" width="24" height="36" rx="11" style={{ fill: "var(--pink)" }} />
        {/* ear behind */}
        <path d="M118 58 Q116 30 138 34 Q142 50 132 62 Z" style={{ fill: "var(--pink)" }} />
        {/* body */}
        <ellipse cx="105" cy="100" rx="68" ry="54" style={{ fill: `url(#${id}-body)` }} />

        {/* the gold inside */}
        <g clipPath={`url(#${id}-belly)`}>
          <g style={{ transform: `translateY(${top}px)`, transition: "transform .6s var(--spring)" }}>
            <path d="M0 6 Q 13 0 26 6 T 52 6 T 78 6 T 104 6 T 130 6 T 156 6 T 182 6 T 208 6 T 234 6 T 260 6 V 140 H 0 Z" style={{ fill: `url(#${id}-gold)` }}>
              {f > 0 && f < 1 && !reduced() ? <animateTransform attributeName="transform" type="translate" from="-26 0" to="0 0" dur="1.6s" repeatCount="indefinite" /> : null}
            </path>
            {COINS.map(([x, y], i) => (
              <g key={i} opacity={y > 40 ? 0.55 : 1}>
                <ellipse cx={x} cy={y + 2.5} rx="10" ry="4.5" style={{ fill: "var(--orange)" }} />
                <ellipse cx={x} cy={y} rx="10" ry="4.5" style={{ fill: "var(--sun)" }} />
                <ellipse cx={x - 2} cy={y - 1} rx="4" ry="1.4" style={{ fill: "var(--cloud)" }} opacity="0.7" />
              </g>
            ))}
          </g>
        </g>

        {/* gloss */}
        <ellipse cx="82" cy="70" rx="30" ry="14" style={{ fill: "var(--cloud)" }} opacity="0.45" transform="rotate(-18 82 70)" />
        {/* front legs */}
        <rect x="70" y="134" width="24" height="32" rx="11" style={{ fill: "var(--pink)" }} />
        <rect x="140" y="134" width="24" height="32" rx="11" style={{ fill: "var(--pink)" }} />
        <rect x="70" y="156" width="24" height="10" rx="5" style={{ fill: "var(--ink)" }} opacity="0.12" />
        <rect x="140" y="156" width="24" height="10" rx="5" style={{ fill: "var(--ink)" }} opacity="0.12" />
        {/* ear in front */}
        <path d="M140 60 Q146 30 166 42 Q162 58 150 68 Z" style={{ fill: "var(--pink)" }} />
        <path d="M146 58 Q150 42 160 46 Q157 56 151 62 Z" style={{ fill: "var(--rose)" }} />
        {/* coin slot */}
        <rect x="88" y="50" width="34" height="8" rx="4" style={{ fill: "var(--ink)" }} opacity="0.55" />
        {/* snout */}
        <ellipse cx="172" cy="106" rx="20" ry="16" style={{ fill: "var(--pink)" }} />
        <ellipse cx="172" cy="104" rx="17" ry="12" style={{ fill: "var(--rose)" }} opacity="0.55" />
        <ellipse cx="166" cy="106" rx="3.2" ry="5" style={{ fill: "var(--ink)" }} opacity="0.55" />
        <ellipse cx="178" cy="106" rx="3.2" ry="5" style={{ fill: "var(--ink)" }} opacity="0.55" />
        {/* cheek */}
        <ellipse cx="146" cy="112" rx="9" ry="5" style={{ fill: "var(--red)" }} opacity="0.22" />
        {/* eye */}
        {happy ? (
          <path d="M140 86 Q148 76 156 86" fill="none" style={{ stroke: "var(--ink)" }} strokeWidth="4.5" strokeLinecap="round" />
        ) : sleepy ? (
          <path d="M140 84 Q148 90 156 84" fill="none" style={{ stroke: "var(--ink)" }} strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <g>
            <ellipse cx="148" cy="84" rx="6" ry="7" style={{ fill: "var(--ink)" }}>
              {!reduced() ? <animate attributeName="ry" values="7;7;0.8;7" keyTimes="0;0.94;0.97;1" dur="4.5s" repeatCount="indefinite" /> : null}
            </ellipse>
            <circle cx="150" cy="81" r="2" style={{ fill: "var(--cloud)" }} />
          </g>
        )}
      </svg>
      {sleepy ? <span className="absolute top-[4%] right-[2%] text-[clamp(14px,4vw,20px)] font-semibold text-soft animate-floaty">z z</span> : null}
    </div>
  )
}
