import type { Address } from "viem"
import { cn } from "cn"
import { Art, Avatar } from "@/kit"
import type { PrimaryRow } from "@/lib/ens/primary"
import { shortName } from "@/lib/format"
import { ChainMark } from "./ChainMark"
import { DEFAULT_TARGET, PLANETS, look, targetKey } from "./sky"

export type TagState = "shown" | "hidden" | "none" | "checking"

/**
 * The picture at the top of Primary Name: your wallet in the middle and, around it, each chain
 * wearing the name tag its apps show for you. Every mark means one thing, and the key under it says
 * which: a bright tag with a tick is shown, a dashed tag is set but not shown (the name doesn't point
 * back to you there), an empty tag is no name, and a little globe on a tag means it comes from your
 * default.
 */
function TagMap({ address, avatarName, rows, stateFor, onTap }: { address: Address; avatarName: string | null; rows?: PrimaryRow[]; stateFor: (key: string, name: string | null) => TagState; onTap?: (key: string) => void }) {
  const order = [...PLANETS, DEFAULT_TARGET]
  // five spots on an arc around the wallet, as % of the picture's box
  const spots = [
    { x: 14, y: 30 },
    { x: 38, y: 12 },
    { x: 62, y: 12 },
    { x: 86, y: 30 },
    { x: 50, y: 86 },
  ]
  const centre = { x: 50, y: 42 }
  return (
    <div className="relative mx-auto aspect-[1.45] w-full max-w-[520px] select-none">
      {/* the lines from your wallet to each chain */}
      <svg viewBox="0 0 100 69" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        {order.map((t, i) => {
          const r = rows?.find((x) => targetKey(x.target) === targetKey(t))
          const st = stateFor(targetKey(t), r?.name ?? null)
          return (
            <line
              key={targetKey(t)}
              x1={centre.x}
              y1={centre.y * 0.69}
              x2={spots[i].x}
              y2={spots[i].y * 0.69}
              stroke={st === "shown" ? "var(--grass)" : st === "hidden" ? "var(--orange)" : "var(--faint)"}
              strokeWidth={st === "shown" ? 1.1 : 0.7}
              strokeDasharray={st === "shown" ? undefined : "1.6 1.6"}
              strokeLinecap="round"
              opacity={st === "none" ? 0.5 : 0.9}
            />
          )
        })}
      </svg>

      {/* you */}
      <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${centre.x}%`, top: `${centre.y}%` }}>
        <span className="grid place-items-center rounded-full bg-white p-1.5 shadow-[var(--shadow-lg)]">
          <Avatar name={avatarName} seed={address} size={64} />
        </span>
      </div>

      {/* each chain and the tag it shows */}
      {order.map((t, i) => {
        const key = targetKey(t)
        const r = rows?.find((x) => targetKey(x.target) === key)
        const st = stateFor(key, r?.name ?? null)
        const fromDefault = t.kind !== "default" && !!r?.viaDefault
        const label = t.kind === "default" ? "Other chains" : look(t).title
        return (
          <button
            key={key}
            type="button"
            disabled={!onTap}
            onClick={() => onTap?.(key)}
            aria-label={`${label}: ${r?.name ?? "no name"}, ${st === "shown" ? "shown" : st === "hidden" ? "not shown" : st === "none" ? "no name" : "checking"}${fromDefault ? ", from your default" : ""}`}
            className="press absolute flex w-[26%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
            style={{ left: `${spots[i].x}%`, top: `${spots[i].y}%` }}
          >
            <ChainMark target={t} size={38} className="shadow-[var(--shadow)] rounded-full" />
            <NameTag state={st} name={r?.name ?? null} fromDefault={fromDefault} />
          </button>
        )
      })}
    </div>
  )
}

/** A little hanging name tag, drawn in the mascot's style. */
function NameTag({ state, name, fromDefault }: { state: TagState; name: string | null; fromDefault: boolean }) {
  return (
    <span
      className={cn(
        "relative flex max-w-full items-center rounded-[9px] px-2 py-0.5 text-[clamp(10.5px,3vw,13px)] leading-tight font-semibold",
        state === "shown" && "bg-sun text-ink shadow-[0_2px_0_#e0ad12]",
        state === "hidden" && "border-2 border-dashed border-orange bg-white text-ink",
        state === "none" && "border-2 border-dashed border-[#dedbea] bg-white/60 text-faint",
        state === "checking" && "bg-white text-faint"
      )}
    >
      {/* the hole the tag hangs from */}
      <span className="absolute -top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#c9c2e8]" />
      <span className="min-w-0 truncate">{name ? shortName(name, 14) : "no name"}</span>
      {/* the corner badges: shown or not on the left, from your default on the right */}
      {state === "shown" ? <Art e="✅" size={14} className="absolute -top-2 -left-2" /> : state === "hidden" ? <Art e="⚠️" size={14} className="absolute -top-2 -left-2" /> : null}
      {fromDefault ? <Art e="🌐" size={14} className="absolute -top-2 -right-2" /> : null}
    </span>
  )
}

/** The key under the picture: what each mark means. */
function TagKey() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[12.5px] font-semibold text-soft">
      <span className="flex items-center gap-1"><span className="rounded-[6px] bg-sun px-1.5 shadow-[0_2px_0_#e0ad12]"><Art e="✅" size={11} /></span> shown</span>
      <span className="flex items-center gap-1"><span className="rounded-[6px] border-2 border-dashed border-orange bg-white px-1"><Art e="⚠️" size={11} /></span> set, not shown</span>
      <span className="flex items-center gap-1"><Art e="🌐" size={14} /> from your default</span>
    </div>
  )
}

export { TagMap, TagKey }
