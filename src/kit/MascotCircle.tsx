import { cn } from "cn"
import { Mascot, type MascotMood } from "./Mascot"

/**
 * The mascot in a white circle, optically centred: the mascot's own box carries its key ring above
 * and its shadow below, so it is nudged up 1% to leave even space above and below.
 */
function MascotCircle({ size, mood = "idle", still, className }: { size: number | string; mood?: MascotMood; still?: boolean; className?: string }) {
  const box = typeof size === "number" ? `${size}px` : size
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-white shadow-[var(--shadow)]", className)} style={{ width: box, height: box }}>
      <Mascot size={`calc(${box} * 0.66)`} mood={mood} still={still} className="-translate-y-[1%]" />
    </span>
  )
}

export { MascotCircle }
