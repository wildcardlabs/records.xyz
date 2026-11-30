import { type CSSProperties, useState } from "react"
import { cn } from "cn"
import { Art, Round } from "@/kit"
import { sfx } from "@/game"
import { type Tier, ceilToCent, fmtDollars, fmtDuration, fmtToken, parseDollars } from "@/lib/ens/renew"
import { type DurationTip, type Offer, fmtGain, tierArt, yearsText } from "./logic"
import { Piggy } from "./Piggy"

const THUMB = 34 // the slider thumb, as drawn by .slider in index.css
/** the big amount shrinks as it gets longer, so "$2,160.01" fits next to the pig on a phone */
const amountSize = (text: string) => (text.length <= 6 ? "clamp(34px,10vw,52px)" : text.length <= 8 ? "clamp(28px,8vw,46px)" : "clamp(23px,6.6vw,40px)")

/** Under the duration picker: a longer term that costs less, or a small top-up to the next discount. */
export function DurationTipCard({ tip, decimals, busy, onPick }: { tip: DurationTip | null; decimals: number; busy?: boolean; onPick: (years: number) => void }) {
  if (!tip) return null
  const years = tip.kind === "longer-cheaper" ? tip.years : tip.offer.years
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        sfx.pop()
        onPick(years)
      }}
      className="btn sun mt-4 !flex !h-auto w-full !justify-start !gap-3 !whitespace-normal !rounded-[22px] !py-3 !pr-4 !pl-3 text-left animate-popin"
    >
      <Art e={tierArt(years)} size={40} className="shrink-0 animate-[wobble_1s_ease-in-out_1]" />
      <span className="min-w-0 flex-1">
        {tip.kind === "longer-cheaper" ? (
          <>
            <span className="block text-[17px] leading-tight font-semibold">{years} years costs less!</span>
            <span className="mt-0.5 block text-[14px] font-medium leading-tight text-ink/70">
              {fmtDollars(tip.tierPrice, decimals)} for {years} years at {tip.off}% off, instead of {fmtDollars(tip.price, decimals)}. Tap to switch.
            </span>
          </>
        ) : (
          <>
            <span className="block text-[17px] leading-tight font-semibold">
              Add {fmtDollars(tip.offer.extraAmount, decimals)} → {years}-year treasure!
            </span>
            <span className="mt-0.5 block text-[14px] font-medium leading-tight text-ink/70">
              Get {fmtGain(tip.offer.extraDuration)} · {years}-year rate · {tip.offer.off}% off
            </span>
          </>
        )}
      </span>
    </button>
  )
}

/**
 * The budget, as a piggy bank to feed: the big amount (tap to type), a slider that fills the pig
 * up to 1.6× the best tier's price with the tiers marked on it, and a nudge when a little more
 * reaches the next tier.
 */
export function BudgetPanel({ usdText, setUsd, budget, decimals, tiers, costs, seconds, offer, busy }: {
  usdText: string
  setUsd: (v: string) => void
  budget: bigint | null
  decimals: number
  tiers: Tier[]
  costs: bigint[]
  seconds: bigint
  offer: Offer | null
  busy?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  const max = costs.length ? (costs[costs.length - 1] * 8n) / 5n : 0n
  const best = costs.length ? costs[costs.length - 1] : 0n
  const value = max > 0n && budget !== null ? Math.min(1, Number(budget) / Number(max)) : 0
  const pig = best > 0n && budget !== null ? Number(budget) / Number(best) : 0
  const full = best > 0n && budget !== null && budget >= best
  const dollars = (a: bigint) => fmtToken(a, decimals)

  function commit() {
    const a = parseDollars(draft, decimals)
    if (a !== null) setUsd(dollars(a))
    setEditing(false)
  }

  return (
    <section className="card relative overflow-hidden px-5 pt-5 pb-6">
      <div className="flex items-center gap-[clamp(10px,4vw,28px)]">
        <div className="flex w-[clamp(132px,40vw,220px)] shrink-0 flex-col items-center">
          <Piggy fill={pig} happy={full} className="w-full" />
          {best > 0n ? (
            <span className={cn("-mt-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap tabular", full ? "bg-ok-bg text-ok" : "bg-sand text-soft")}>
              {full ? `Full: ${tiers[tiers.length - 1]?.off}% off` : `Full at ${fmtDollars(best, decimals)}`}
            </span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-soft">Your budget</div>
          {editing ? (
            <div className="mt-0.5 flex items-baseline">
              <span className="text-[clamp(34px,10vw,52px)] font-semibold leading-none text-faint">$</span>
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commit()
                  if (e.key === "Escape") setEditing(false)
                }}
                inputMode="decimal"
                aria-label="budget in dollars"
                className="tabular w-full min-w-0 border-b-[3px] border-primary bg-transparent font-semibold leading-none text-ink outline-none"
                style={{ fontSize: amountSize(`$${draft}`) }}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraft(usdText)
                setEditing(true)
              }}
              className="group mt-0.5 block max-w-full text-left"
              title="Tap to type an amount"
            >
              <span className="tabular block truncate border-b-[3px] border-dashed border-line font-semibold leading-[1.1] text-ink transition-colors group-hover:border-primary" style={{ fontSize: amountSize(budget !== null ? fmtDollars(budget, decimals) : "$—") }}>
                {budget !== null ? fmtDollars(budget, decimals) : "$—"}
              </span>
            </button>
          )}
          <div className="mt-2 text-[15px] leading-snug text-soft">
            {seconds > 0n ? (
              <>
                buys <b className="font-semibold text-ink">{fmtDuration(seconds)}</b>
              </>
            ) : budget !== null && budget > 0n ? (
              "Not enough for a day yet"
            ) : (
              "Tap to type an amount"
            )}
          </div>
        </div>
      </div>

      {/* the slider, with the tiers as treasures along it */}
      <div className="relative mt-7">
        {costs.map((c, i) => {
          const v = max > 0n ? Number(c) / Number(max) : 0
          const on = budget !== null && budget >= c
          // tiers whose prices sit close together stack, so their treasures don't overlap
          const at = (k: number) => (max > 0n ? Number(costs[k]) / Number(max) : 0)
          const raised = i > 0 && v - at(i - 1) < 0.08 && !(i > 1 && at(i - 1) - at(i - 2) < 0.08)
          return (
            <button
              key={tiers[i].years}
              type="button"
              disabled={busy}
              onClick={() => {
                sfx.pop()
                setUsd(dollars(c))
              }}
              aria-label={`${tiers[i].years} years for ${fmtDollars(c, decimals)}`}
              className={cn("absolute z-[1] -translate-x-1/2", raised ? "top-[30px]" : "-top-6")}
              style={{ left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${v})` }}
            >
              <span className="relative block">
                <Art e={tierArt(tiers[i].years)} size={24} className={cn("block transition-[filter,opacity,transform] duration-300", on ? "scale-110" : "grayscale opacity-40")} />
                <span className={cn("absolute -right-2 -bottom-1 grid h-4 min-w-4 place-items-center rounded-full px-0.5 text-[10px] leading-none font-bold tabular shadow-[var(--shadow)]", on ? "bg-white text-ink" : "bg-sand text-soft")}>{tiers[i].years}y</span>
              </span>
            </button>
          )
        })}
        <input
          type="range"
          min={0}
          max={1}
          step={0.0005}
          value={value}
          disabled={busy || max === 0n}
          onChange={(e) => setUsd(dollars(ceilToCent((max * BigInt(Math.round(Number(e.target.value) * 10_000))) / 10_000n, decimals)))}
          aria-label="budget"
          aria-valuetext={`$${usdText}`}
          className="slider relative"
          style={{ "--fill": `${value * 100}%` } as CSSProperties}
        />
        <div className="t-tiny flex justify-between px-1 tabular">
          <span>$0</span>
          <span>{fmtDollars(max, decimals)}</span>
        </div>
      </div>

      {offer ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            sfx.pop()
            setUsd(dollars(offer.cost))
          }}
          className="btn sun mt-4 !flex !h-auto w-full !justify-start !gap-3 !whitespace-normal !rounded-[22px] !py-3 !pr-4 !pl-3 text-left animate-popin"
        >
          <Art e={tierArt(offer.years)} size={40} className="shrink-0 animate-[wobble_1s_ease-in-out_1]" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] leading-tight font-semibold">
              Add {fmtDollars(offer.cost - (budget ?? 0n), decimals)} → {offer.years}-year treasure!
            </span>
            <span className="mt-0.5 block text-[14px] font-medium leading-tight text-ink/70">
              Get {fmtGain(offer.extraDuration)} · {offer.years}-year rate · {offer.off}% off
            </span>
          </span>
        </button>
      ) : null}
    </section>
  )
}

/**
 * The term, as a calendar page: a years stepper, or a calendar date for the new expiry.
 */
export function DurationPanel({ years, setYears, durKind, setDurKind, untilDate, setUntilDate, seconds, minDate, derivedDate, dateError, busy }: {
  years: string
  setYears: (v: string) => void
  durKind: "years" | "date"
  setDurKind: (k: "years" | "date") => void
  untilDate: string
  setUntilDate: (v: string) => void
  seconds: bigint
  minDate?: string
  /** the new expiry the years give, shown in the date field while years are being typed */
  derivedDate?: string
  dateError?: string | null
  busy?: boolean
}) {
  const shown = durKind === "date" ? (seconds > 0n ? yearsText(seconds) : "") : years
  const y = Number(shown)
  const step = (d: number) => {
    const base = Number.isFinite(y) && y > 0 ? y : 0
    const next = Math.round(Math.min(100, Math.max(1, d < 0 && base > 1 && !Number.isInteger(base) ? Math.floor(base) : base + d)) * 100) / 100
    sfx.pop()
    setDurKind("years")
    setYears(String(next))
  }
  const unit = Number.isFinite(y) && y === 1 ? "year" : "years"
  return (
    <section className="card px-5 pt-5 pb-6">
      <div className="flex items-center gap-[clamp(12px,4vw,28px)]">
        {/* a calendar page with the number of years on it */}
        <div className="w-[clamp(104px,30vw,150px)] shrink-0 overflow-hidden rounded-[24px] bg-white text-center shadow-[var(--shadow-lg)] animate-floaty">
          <div className="relative bg-red py-[7%] text-[clamp(12px,3.4vw,15px)] font-semibold text-white">
            <span className="absolute top-[-6px] left-[26%] h-4 w-2 rounded-full bg-soft" />
            <span className="absolute top-[-6px] right-[26%] h-4 w-2 rounded-full bg-soft" />
            {unit === "year" ? "YEAR" : "YEARS"}
          </div>
          <div key={shown} className="tabular py-[6%] text-[clamp(40px,12vw,64px)] leading-none font-semibold animate-popin">{shown || "?"}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-soft">How long?</div>
          <div className="mt-2 flex items-center gap-2">
            <Round label="One year less" size="sm" onClick={() => step(-1)} disabled={busy || !(y > 1)} className="disabled:opacity-40">
              <span className="text-[26px] leading-none font-semibold">−</span>
            </Round>
            <input
              inputMode="decimal"
              aria-label="years"
              value={shown}
              disabled={busy}
              onChange={(e) => {
                setDurKind("years")
                setYears(e.target.value)
              }}
              onFocus={() => setDurKind("years")}
              aria-invalid={durKind === "years" && seconds === 0n}
              className={cn("field tabular !min-h-[48px] w-0 min-w-0 flex-1 !px-2 text-center !text-[22px] !font-semibold", durKind === "date" && "text-soft")}
            />
            <Round label="One year more" size="sm" onClick={() => step(1)} disabled={busy || y >= 100}>
              <span className="text-[26px] leading-none font-semibold">+</span>
            </Round>
          </div>
        </div>
      </div>

      <div className="my-4 flex items-center gap-3 text-[14px] font-semibold text-faint">
        <span className="h-0.5 flex-1 rounded-full bg-sand" />
        or pick the new expiry day
        <span className="h-0.5 flex-1 rounded-full bg-sand" />
      </div>
      <label className={cn("flex min-h-[56px] items-center gap-3 rounded-[20px] border-[3px] bg-white px-4 shadow-[var(--shadow)]", dateError ? "border-err/60" : durKind === "date" ? "border-primary/55" : "border-transparent")}>
        <Art e="🗓️" size={28} />
        <input
          type="date"
          aria-label="new expiry date"
          min={minDate}
          disabled={busy}
          value={durKind === "date" ? untilDate : (derivedDate ?? "")}
          onChange={(e) => {
            setDurKind("date")
            setUntilDate(e.target.value)
          }}
          onFocus={() => setDurKind("date")}
          className={cn("tabular min-w-0 flex-1 bg-transparent text-[18px] font-medium outline-none", durKind !== "date" && "text-faint")}
        />
      </label>
      {dateError ? <div className="mt-2 px-1 text-[14px] font-medium text-err">{dateError}</div> : null}
    </section>
  )
}

/** The tiers as treasures to tap: a picture, the term, the discount and (for a budget) the price. */
export function Treasures({ items, active, onPick, busy }: { items: { years: number; off: number; sub?: string }[]; active: number; onPick: (years: number) => void; busy?: boolean }) {
  if (!items.length) return null
  return (
    <div className="mt-4 grid gap-[clamp(8px,2.4vw,14px)]" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((t) => {
        const on = t.years === active
        return (
          <button
            key={t.years}
            type="button"
            aria-pressed={on}
            disabled={busy}
            onClick={() => {
              sfx.pop()
              onPick(t.years)
            }}
            className={cn(
              "press relative flex min-w-0 flex-col items-center gap-1 rounded-[22px] px-1 pt-3 pb-3 text-center transition-[background,box-shadow] duration-200",
              on ? "bg-white shadow-[0_0_0_3px_var(--primary),var(--shadow)]" : t.years >= 6 ? "bg-lilac" : t.years >= 3 ? "bg-butter" : t.years >= 2 ? "bg-peach" : "bg-sand"
            )}
          >
            {t.off ? <span className={cn("absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[12px] font-bold whitespace-nowrap tabular", on ? "bg-primary text-white" : "bg-white text-primary-d shadow-[var(--shadow)]")}>−{t.off}%</span> : null}
            <Art e={tierArt(t.years)} size="clamp(34px, 10vw, 48px)" className={cn("mt-1", on && "animate-[hop_0.5s_ease-in-out_1]")} />
            <span className="text-[clamp(14px,4vw,17px)] font-semibold leading-tight">{t.years} {t.years === 1 ? "year" : "years"}</span>
            {t.sub ? <span className="tabular text-[13px] font-medium text-soft">{t.sub}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
