import { useEffect, useState } from "react"
import type { Address } from "viem"
import { cn } from "cn"
import { Addr, Art, Avatar, Skel } from "@/kit"
import type { PrimaryRow } from "@/lib/ens/primary"
import { Planet, Sun } from "./bits"
import { PLANETS, look, targetKey } from "./sky"

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * What every chain calls the wallet, as a little solar system: the sun is your default name (it shines
 * on every chain without a name of its own), planets are the chains that can have their own. A golden
 * beam reaches each planet that uses the sun's name. A star on a body means apps there really show the
 * name (it points back to the wallet there); a warning means it's set but not shown. Tap a body to set it.
 */
function Sky({ address, rows, shownOn, loading, error, onRetry, onTap }: { address: Address; rows?: PrimaryRow[]; /** shown (true), set but not shown (false), still checking (undefined) per body */ shownOn: (r: PrimaryRow) => boolean | undefined; loading: boolean; error: boolean; onRetry: () => void; onTap?: (key: string) => void }) {
  const sun = rows?.find((r) => r.target.kind === "default")
  const planets = PLANETS.map((t) => ({ t, row: rows?.find((r) => targetKey(r.target) === targetKey(t)) }))
  const homeName = rows?.find((r) => r.target.kind === "home")?.name ?? null
  // a body shows its name when it has one and the name points back to the wallet there
  const mark = (r?: PrimaryRow) => (!r?.name ? {} : shownOn(r) === true ? { star: true } : shownOn(r) === false ? { warn: true } : {})
  const shown = rows?.filter((r) => mark(r).star).length ?? 0
  const [motion, setMotion] = useState(true)
  useEffect(() => setMotion(!reduced()), [])

  return (
    <section className="relative mt-1 overflow-hidden rounded-[32px] px-4 pt-4 pb-5 shadow-[var(--shadow)] sm:px-6" style={{ background: "linear-gradient(170deg, var(--lilac), var(--ice) 75%)" }}>

      <div className="relative flex items-center gap-3">
        <Avatar name={homeName} seed={address} size={44} ring />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-soft">What apps call</div>
          <Addr value={address} chars={4} className="text-[15px]" />
        </div>
      </div>

      {error ? (
        <div className="relative my-8 text-center">
          <Art e="🔭" size={64} />
          <p className="t-h3 mt-2">Couldn't read the sky</p>
          <button type="button" className="mt-1 text-[15px] font-semibold text-primary underline" onClick={onRetry}>Try again</button>
        </div>
      ) : (
        <>
          {/* the sun */}
          <div className="relative mt-3 flex justify-center">
            <Body onClick={onTap && sun ? () => onTap(targetKey(sun.target)) : undefined} label="your default">
              {loading || !sun ? <Skel className="!rounded-full" style={{ width: 84, height: 84 }} /> : <Sun lit={!!sun.name} {...mark(sun)} size={84} />}
              <span className="mt-1 text-[15px] font-semibold leading-tight">Your Default</span>
              <NameLine loading={loading} name={sun?.name ?? null} on={!!mark(sun).star} />
            </Body>
          </div>

          {/* beams to the planets that borrow the sun's name */}
          <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden className="relative block h-[30px] w-full">
            {planets.map(({ t, row }, i) => {
              const on = !!row?.viaDefault && !!row.name
              const x = 12.5 + i * 25
              if (!on) return null
              return (
                <line key={targetKey(t)} x1="50" y1="0" x2={x} y2="30" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeWidth={4} strokeDasharray="2 9" style={{ stroke: "var(--sun)" }}>
                  {motion ? <animate attributeName="stroke-dashoffset" from="0" to="-22" dur="1.1s" repeatCount="indefinite" /> : null}
                </line>
              )
            })}
          </svg>

          {/* the planets */}
          <div className="relative grid grid-cols-4 gap-1.5 sm:gap-3">
            {planets.map(({ t, row }) => {
              const l = look(t)
              return (
                <Body key={targetKey(t)} onClick={onTap ? () => onTap(targetKey(t)) : undefined} label={l.title}>
                  {loading || !row ? <Skel className="!rounded-full sm:!size-[76px]" style={{ width: 56, height: 56 }} /> : <Planet hue={l.hue} ring={l.ring} lit={!!row.name} {...mark(row)} size={56} className="sm:!size-[76px]" />}
                  <span className="mt-1 text-[14px] font-semibold leading-tight">{l.title}</span>
                  <NameLine loading={loading} name={row?.name ?? null} via={row?.viaDefault} on={!!mark(row).star} />
                </Body>
              )
            })}
          </div>

          {/* the key: what the beams, stars and warnings mean */}
          <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-[18px] bg-white/60 px-3 py-2 text-[12.5px] font-semibold text-soft">
            <span className="flex items-center gap-1"><span className="inline-block h-[3px] w-5 rounded-full bg-[repeating-linear-gradient(90deg,var(--sun)_0_4px,transparent_4px_8px)]" /> uses your default</span>
            <span>no beam: set on its own</span>
            <span className="flex items-center gap-1"><Art e="⭐" size={14} /> apps show it</span>
            <span className="flex items-center gap-1"><Art e="⚠️" size={14} /> apps don't show it</span>
          </div>
          {rows && !loading ? (
            <div className="relative mt-3 flex justify-center gap-0.5" aria-hidden>
              {/* a score: one star per place that shows your name, filled from the left */}
              {rows.map((r, i) => (
                <Art key={targetKey(r.target)} e="⭐" size={22} className={cn("transition-[filter,opacity] duration-500", i >= shown && "opacity-25 grayscale")} />
              ))}
            </div>
          ) : null}
          <p className="relative mt-1.5 text-center text-[14px] font-semibold text-soft">
            {loading ? "Looking at the sky…" : shown === 5 ? "Every chain shows your name!" : `${shown} of 5 show your name.`}
          </p>
        </>
      )}
    </section>
  )
}

function Body({ onClick, label, children }: { onClick?: () => void; label: string; children: React.ReactNode }) {
  const cls = "flex min-w-0 flex-col items-center text-center"
  if (!onClick) return <div className={cls}>{children}</div>
  return (
    <button type="button" onClick={onClick} aria-label={`Set ${label}`} className={cn(cls, "press rounded-[20px] px-1 py-1")}>
      {children}
    </button>
  )
}

function NameLine({ loading, name, via, on }: { loading: boolean; name: string | null; via?: boolean; on?: boolean }) {
  if (loading) return <Skel className="mt-1 h-3.5 w-14" />
  return (
    <span className={cn("mt-0.5 flex max-w-full items-center justify-center gap-0.5 text-[12.5px] leading-tight", on ? "font-semibold text-ok" : name ? "font-medium text-ink" : "text-faint")}>
      {via ? <Art e="☀️" size={13} className="shrink-0" /> : null}
      <span className="truncate">{name ?? "No name"}</span>
    </span>
  )
}

export { Sky }
