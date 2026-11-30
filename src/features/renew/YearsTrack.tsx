import { cn } from "cn"
import { Art } from "@/kit"
import { type Tier, YEAR } from "@/lib/ens/renew"
import { tierArt, yearsOf } from "./logic"

const MAX_SLOTS = 12

/**
 * The years a renewal buys, as a row of calendar pages that fill up one by one. The discount
 * tiers sit on their year as treasures (a star, a shining star, the diamond) that light up once
 * reached. Tapping a page asks for that many years.
 */
export function YearsTrack({ seconds, from, tiers, onPick, className }: { seconds: bigint; from: bigint | null; tiers: Tier[]; onPick?: (years: number) => void; className?: string }) {
  const y = yearsOf(seconds)
  const n = Math.max(6, Math.min(Math.ceil(y - 0.02), MAX_SLOTS))
  const extra = y > MAX_SLOTS ? Math.ceil(y - MAX_SLOTS) : 0
  const base = from ? new Date(Number(from) * 1000).getUTCFullYear() : new Date().getUTCFullYear()
  return (
    <ol className={cn("grid grid-cols-6 gap-x-[clamp(5px,1.6vw,10px)] gap-y-5 pt-3", className)} aria-label={`${y.toFixed(2)} years`}>
      {Array.from({ length: n }, (_, k) => {
        const i = k + 1
        const fill = Math.max(0, Math.min(1, y - k))
        const tier = tiers.find((t) => t.years === i)
        const reached = y >= i - 1e-9 && seconds >= (tier?.start ?? BigInt(i) * YEAR)
        const last = i === n && extra > 0
        return (
          <li key={i} className="flex min-w-0 flex-col items-center gap-1">
            <button
              type="button"
              disabled={!onPick}
              onClick={() => onPick?.(i)}
              aria-label={`${i} ${i === 1 ? "year" : "years"}${tier ? `, ${tier.off}% off` : ""}`}
              className={cn("press relative grid aspect-[1/1.12] w-full place-items-center overflow-visible rounded-[14px] bg-sand disabled:cursor-default", fill >= 1 && "shadow-[0_3px_0_var(--orange)]")}
            >
              {/* the page's rings */}
              <span className="absolute inset-x-0 top-0 z-[1] flex h-[18%] justify-center gap-[22%] rounded-t-[14px] bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]">
                <i className="mt-[-10%] block h-[90%] w-[9%] rounded-full bg-soft/60" />
                <i className="mt-[-10%] block h-[90%] w-[9%] rounded-full bg-soft/60" />
              </span>
              <span className="absolute inset-0 overflow-hidden rounded-[14px]">
                <span
                  className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-orange to-sun transition-[height] duration-500 ease-[var(--spring)]"
                  style={{ height: `${fill * 100}%`, transitionDelay: `${k * 45}ms` }}
                />
              </span>
              <span className={cn("relative z-[1] mt-[14%] text-[clamp(15px,4.6vw,22px)] font-semibold tabular transition-colors", fill >= 0.5 ? "text-ink" : "text-faint")}>{last ? `+${extra}` : i}</span>
              {tier ? (
                <span className={cn("absolute -top-3.5 -right-2 z-[2] grid place-items-center transition-[filter,opacity] duration-300", reached ? "animate-popin" : "grayscale opacity-45")} key={reached ? "on" : "off"}>
                  <Art e={tierArt(tier.years)} size="clamp(22px, 6.4vw, 30px)" className={cn(reached && "drop-shadow-[0_3px_3px_rgba(42,37,80,.25)]")} />
                </span>
              ) : null}
            </button>
            <span className={cn("t-tiny tabular", fill > 0 && "!text-soft")}>{last ? "…" : `'${String((base + i) % 100).padStart(2, "0")}`}</span>
          </li>
        )
      })}
    </ol>
  )
}
