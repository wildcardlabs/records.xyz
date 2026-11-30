import { useEffect, useState } from "react"
import type { Address } from "viem"
import { cn } from "cn"
import { Addr, Art, Avatar, Skel } from "@/kit"
import type { PrimaryRow, PrimaryTarget } from "@/lib/ens/primary"
import { Planet, Sun } from "./bits"
import { PLANETS, look, targetKey } from "./sky"

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * What every chain calls the wallet, as a little solar system: the sun is the default name (every
 * chain without its own), planets are the chains with their own registrar. Golden beams reach the
 * planets that borrow the sun's name. Tap a body to set it.
 */
function Sky({ address, rows, name, back, loading, error, onRetry, onTap }: { address: Address; rows?: PrimaryRow[]; name: string | null; back?: (t: PrimaryTarget) => boolean | undefined; loading: boolean; error: boolean; onRetry: () => void; onTap?: (key: string) => void }) {
  const sun = rows?.find((r) => r.target.kind === "default")
  const planets = PLANETS.map((t) => ({ t, row: rows?.find((r) => targetKey(r.target) === targetKey(t)) }))
  const homeName = rows?.find((r) => r.target.kind === "home")?.name ?? null
  const lit = rows?.filter((r) => r.name).length ?? 0
  // a body "shows" the picked name when it calls you that and the name points back to you there
  const mark = (r?: PrimaryRow) => (!name || !r || r.name !== name ? {} : back?.(r.target) === false ? { warn: true } : { star: true })
  const match = name ? (rows?.filter((r) => mark(r).star).length ?? 0) : 0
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
        {rows ? (
          <span className="flex shrink-0 items-center gap-0.5" aria-label={name ? `${match} of 5 show you as ${name}` : `${lit} of 5 have a name`}>
            {rows.map((r) => (
              <Art key={targetKey(r.target)} e="⭐" size={18} className={cn("transition-[filter,opacity] duration-500", !(name ? mark(r).star : r.name) && "opacity-25 grayscale")} />
            ))}
          </span>
        ) : null}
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
            <Body onClick={onTap && sun ? () => onTap(targetKey(sun.target)) : undefined} label="Every Chain">
              {loading || !sun ? <Skel className="!rounded-full" style={{ width: 84, height: 84 }} /> : <Sun lit={!!sun.name} {...mark(sun)} size={84} />}
              <span className="mt-1 text-[15px] font-semibold leading-tight">Every Chain</span>
              <NameLine loading={loading} name={sun?.name ?? null} on={!!mark(sun).star} />
            </Body>
          </div>

          {/* beams to the planets that borrow the sun's name */}
          <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden className="relative block h-[30px] w-full">
            {planets.map(({ t, row }, i) => {
              const on = !!row?.viaDefault && !!row.name
              const x = 12.5 + i * 25
              return (
                <line key={targetKey(t)} x1="50" y1="0" x2={x} y2="30" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeWidth={on ? 4 : 2.5} strokeDasharray={on ? "2 9" : "1 7"} style={{ stroke: on ? "var(--sun)" : "rgba(42,37,80,.14)" }}>
                  {on && motion ? <animate attributeName="stroke-dashoffset" from="0" to="-22" dur="1.1s" repeatCount="indefinite" /> : null}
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

          <p className="relative mt-4 text-center text-[14px] font-semibold text-soft">
            {loading ? "Looking at the sky…" : name ? (match === 5 ? `Every chain calls you ${name}!` : `${match} of 5 show you as ${name}`) : lit === 0 ? "No names yet. Let's pick one!" : `${lit} of 5 have a name for you`}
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
