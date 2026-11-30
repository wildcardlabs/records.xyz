import { siEthereum, siOptimism } from "simple-icons"
import { cn } from "cn"
import { Art } from "@/kit"
import type { PrimaryTarget } from "@/lib/ens/primary"

/**
 * The chain's own mark in a round badge: Ethereum, Base, Optimism, Arbitrum. The default
 * ("other chains") is a globe. Base and Arbitrum are drawn simply in their brand colours.
 */
function ChainMark({ target, size = 44, className }: { target: PrimaryTarget; size?: number; className?: string }) {
  const id = target.kind === "default" ? "default" : target.chain.id
  const box = cn("grid shrink-0 place-items-center rounded-full", className)
  const s = { width: size, height: size }
  if (id === "default") return <span className={cn(box, "bg-sky/20")} style={s}><Art e="🌐" size={size * 0.62} /></span>
  if (id === 1)
    return (
      <span className={cn(box, "bg-[#ecebfa]")} style={s}>
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56}><path d={siEthereum.path} fill="#3c3c3d" /></svg>
      </span>
    )
  if (id === 10)
    return (
      <span className={box} style={{ ...s, background: "#ff0420" }}>
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62}><path d={siOptimism.path} fill="#fff" /></svg>
      </span>
    )
  if (id === 8453)
    // Base: a blue disc with the white bar cut in from the left
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} className={cn("shrink-0", className)} aria-label="Base">
        <circle cx="20" cy="20" r="20" fill="#0052ff" />
        <path d="M19.9 31.5c6.4 0 11.6-5.2 11.6-11.5S26.3 8.5 19.9 8.5c-6 0-11 4.6-11.5 10.5h15.3v2H8.4c.5 5.9 5.5 10.5 11.5 10.5z" fill="#fff" />
      </svg>
    )
  if (id === 42161)
    // Arbitrum: a navy hexagon with its blue and white strokes
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} className={cn("shrink-0", className)} aria-label="Arbitrum">
        <path d="M20 2.5 35 11.2v17.6L20 37.5 5 28.8V11.2z" fill="#213147" />
        <path d="m22.4 13.5 6.8 11.3-2.5 1.5-6-10.2z" fill="#12aaff" />
        <path d="m17.6 13.5-6.8 11.3 2.5 1.5 6-10.2zM19.1 21.4l1.8-3.1 4.6 7.8-1.8 3.1z" fill="#fff" />
      </svg>
    )
  return <span className={cn(box, "bg-sand")} style={s}><Art e="⛓️" size={size * 0.55} /></span>
}

export { ChainMark }
