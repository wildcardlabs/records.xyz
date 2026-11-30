import * as React from "react"
import { Link } from "react-router-dom"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"
import { Addr, Art, Avatar, Chip, TINTS } from "@/kit"
import { sfx } from "@/game"
import { type HistoryAction, isReverseName } from "@/lib/ens/actions"
import type { HistoryRow } from "@/lib/ens/history"
import { shortAddr } from "@/lib/format"
import { type Kind, dayLabel, line, pieces, reverseLabel, whenFull } from "./story"

export type MomentContext = {
  /** the name whose story this is (its own name is not repeated on every moment) */
  name?: string
  /** the wallet whose story this is: every moment then says which name it is about */
  address?: string
  explorer: string
  /** the wallet's own reverse node, so "[9fd4…].addr.reverse" reads as that wallet */
  own: { hash: string; label: string } | null
}

/** A wallet inside a sentence: a little avatar and its short address, opening that wallet's page. */
function WalletLink({ address }: { address: string }) {
  return (
    <Link
      to={`/${address}`}
      onClick={(e) => e.stopPropagation()}
      title={address}
      className="mx-0.5 inline-flex translate-y-[-1px] items-center gap-1 rounded-full bg-lilac py-px pr-2 pl-0.5 align-middle text-[0.92em] text-primary-d transition-colors hover:bg-primary hover:text-white"
    >
      <Avatar seed={address.toLowerCase()} size={18} />
      <span className="mono font-semibold">{shortAddr(address, 4)}</span>
    </Link>
  )
}

const SHORT = /(0x[0-9a-fA-F]{4}…[0-9a-fA-F]{4})/

/** One line of the sentence: the wallet it names becomes a link, other short addresses read as code. */
function Said({ text, address }: { text: string; address?: string }) {
  const mine = address ? shortAddr(address, 4).toLowerCase() : null
  const parts = line(text).split(SHORT)
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 0 ? (
          <React.Fragment key={i}>{p}</React.Fragment>
        ) : mine && p.toLowerCase() === mine ? (
          <WalletLink key={i} address={address!} />
        ) : (
          <span key={i} className="mono whitespace-nowrap">{p}</span>
        )
      )}
    </>
  )
}

/** A name the moment is about: its avatar and name, opening it. Reverse nodes read as their wallet. */
function NameChip({ name, own, big }: { name: string; own: MomentContext["own"]; big?: boolean }) {
  if (isReverseName(name)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 py-0.5 pr-2.5 pl-1 text-[14px] font-semibold text-soft">
        <Art e="⭐" size={18} /> {reverseLabel(name, own)}
      </span>
    )
  }
  return (
    <Link
      to={`/${name}`}
      onClick={(e) => e.stopPropagation()}
      className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 font-semibold transition-colors hover:text-primary", big ? "bg-white/80 text-[15px]" : "bg-paper text-[14px]")}
    >
      <Avatar name={name} size={22} />
      <span className="truncate">{name}</span>
    </Link>
  )
}

/** The names an action is about, minus the name whose story this already is. */
function Names({ a, ctx, big }: { a: HistoryAction; ctx: MomentContext; big?: boolean }) {
  const names = a.names.filter((n) => n !== ctx.name)
  if (names.length) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {names.map((n) => <NameChip key={n} name={n} own={ctx.own} big={big} />)}
      </span>
    )
  }
  if (!a.names.length && a.resolver) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-paper py-0.5 pr-2.5 pl-1.5 text-[14px] font-semibold text-soft">
        <Art e={a.recordId ? "🧩" : "⚙️"} size={18} /> {a.recordId ? `profile #${a.recordId} on ` : ""}<span className="mono">{shortAddr(a.resolver, 4)}</span>
      </span>
    )
  }
  return null
}

/** The ENS App runs a smart account for each of its users: say whose it is. */
function HcaChip({ owner }: { owner: string }) {
  return (
    <Chip tone="info" className="!px-2 !py-0 !text-[12px]" title={`Made by the ENS App for ${shortAddr(owner, 4)}`}>
      ENS App
    </Chip>
  )
}

/** The indexer's events behind an action, for anyone who wants to look under the hood. */
function EventList({ events, big }: { events: HistoryRow[]; big?: boolean }) {
  return (
    <ul className={cn("divide-y divide-line rounded-[18px] px-4 py-1", big ? "bg-white/70" : "bg-paper")}>
      {events.map((r) => (
        <EventItem key={r.id} r={r} />
      ))}
    </ul>
  )
}

function EventItem({ r }: { r: HistoryRow }) {
  const [full, setFull] = React.useState(false)
  const more = !!r.full && r.full !== r.detail
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-[14px]">
      <span className="font-semibold">{r.label}</span>
      {more ? (
        <button type="button" onClick={() => setFull((f) => !f)} className={cn("min-w-0 text-left text-soft underline decoration-dotted underline-offset-2", full && "mono break-all")} title={full ? "show less" : "show all"}>
          {full ? r.full : r.detail}
        </button>
      ) : r.detail ? (
        <span className="min-w-0 break-words text-soft">{r.detail}</span>
      ) : null}
      {r.address ? <Addr value={r.address} chars={4} className="text-[13px]" /> : null}
    </li>
  )
}

/** What opens under a moment: when exactly, the transaction, the wallet, and the raw events. */
function Details({ a, ctx, hcaOwner, big }: { a: HistoryAction; ctx: MomentContext; hcaOwner?: string; big?: boolean }) {
  const items: { label: React.ReactNode; value: React.ReactNode }[] = [
    { label: "When", value: whenFull(a.at) },
    { label: "Transaction", value: <Addr value={a.tx} kind="tx" explorer={ctx.explorer} chars={8} className="-my-1" /> },
  ]
  if (a.address) items.push({ label: "Wallet", value: <Addr value={a.address} chars={6} explorer={ctx.explorer} className="-my-1" /> })
  if (hcaOwner) items.push({ label: "ENS App", value: <span className="text-[15px] font-medium text-soft">Made for <span className="mono font-semibold text-ink">{shortAddr(hcaOwner, 4)}</span></span> })
  return (
    <div className="animate-rise space-y-3 px-4 pb-4" onClick={(e) => e.stopPropagation()}>
      <dl className={cn("grid grid-cols-1 gap-x-4 gap-y-3 rounded-[18px] p-4 sm:grid-cols-2", big ? "bg-white/70" : "bg-paper")}>
        {items.map((it, i) => (
          <div key={i} className="min-w-0">
            <dt className="t-small font-medium">{it.label}</dt>
            <dd className="m-0 mt-0.5 min-w-0 text-[15px] font-semibold break-words">{it.value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="t-small mb-1.5 px-1 font-semibold">Behind the scenes</div>
        <EventList events={a.events} big={big} />
      </div>
    </div>
  )
}

/** a single profile record written: what it became, straight from its event */
function newValue(a: HistoryAction, kind: Kind): string | null {
  // a picture's value is a long link or token id: the sentence already says what changed
  if (!["website", "profile"].includes(kind.kind) || a.events.length !== 1) return null
  const e = a.events[0]
  if (e.meta.action !== "record_changed" || e.meta.cleared || e.meta.family === "data" || e.detail === "changed") return null
  return e.detail || null
}

type MomentProps = { a: HistoryAction; kind: Kind; ctx: MomentContext; open: boolean; onToggle: () => void; hcaOwner?: string; delay?: number }

/**
 * One moment in the story. Everyday ones sit on the timeline: a 3D picture on the spine and a white
 * card. Big ones (registered, upgraded, a primary name) get a coloured page of their own.
 */
function Moment({ a, kind, ctx, open, onToggle, hcaOwner, delay = 0 }: MomentProps) {
  const [first, ...rest] = pieces(a.text)
  const value = newValue(a, kind)
  const toggle = () => {
    if (!open) sfx.pop()
    onToggle()
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      toggle()
    }
  }
  const style = { animationDelay: `${delay}ms` }
  const names = <Names a={a} ctx={ctx} big={kind.big} />
  const hasNames = ctx.address ? a.names.length > 0 || !!a.resolver : a.names.some((n) => n !== ctx.name) || (!a.names.length && !!a.resolver)

  if (kind.big) {
    return (
      <li className="relative z-10 animate-rise" style={style}>
        <div className="relative isolate overflow-clip rounded-[30px]" style={{ background: TINTS[kind.tint] }}>
          <span aria-hidden className="absolute -top-16 -right-12 -z-10 size-48 rounded-full bg-white/35" />
          <span aria-hidden className="absolute -bottom-20 -left-10 -z-10 size-36 rounded-full bg-white/30" />
          <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={onKey} className="flex cursor-pointer items-center gap-4 p-5 text-left">
            <Art e={kind.art} size="clamp(64px, 18vw, 84px)" className="shrink-0 animate-floaty" />
            <div className="min-w-0 flex-1">
              <div className="t-small font-semibold !text-ink/60">{dayLabel(a.at)}</div>
              {hasNames ? <div className="mt-1">{names}</div> : null}
              <div className="mt-1 text-[clamp(19px,5vw,23px)] leading-tight font-semibold"><Said text={first} address={a.address} /></div>
              {rest.map((p) => (
                <div key={p} className="mt-1 text-[15px] leading-snug text-ink/75"><Said text={p} address={a.address} /></div>
              ))}
              {hcaOwner ? <div className="mt-2"><HcaChip owner={hcaOwner} /></div> : null}
            </div>
            <ChevronDown className={cn("size-6 shrink-0 text-ink/40 transition-transform", open && "rotate-180")} strokeWidth={2.6} />
          </div>
          {open ? <Details a={a} ctx={ctx} hcaOwner={hcaOwner} big /> : null}
        </div>
      </li>
    )
  }

  return (
    <li className="relative flex animate-rise items-start gap-3" style={style}>
      <span className="z-10 mt-1 grid size-[52px] shrink-0 place-items-center rounded-full shadow-[0_0_0_5px_var(--paper)]" style={{ background: TINTS[kind.tint] }}>
        <Art e={kind.art} size={32} />
      </span>
      <div className={cn("card min-w-0 flex-1 transition-shadow", open && "shadow-[var(--shadow-lg)]")}>
        <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={onKey} className="flex cursor-pointer items-start gap-2 py-3 pr-3 pl-4 text-left">
          <div className="min-w-0 flex-1">
            {ctx.address ? (
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="min-w-0">{hasNames ? names : null}</span>
                <span className="t-small shrink-0 font-semibold">{dayLabel(a.at)}</span>
              </div>
            ) : null}
            <div className="text-[16px] leading-snug font-semibold break-words"><Said text={first} address={a.address} /></div>
            {rest.map((p) => (
              <div key={p} className="mt-0.5 text-[14px] leading-snug break-words text-soft"><Said text={p} address={a.address} /></div>
            ))}
            {value ? <div className="mono mt-1 truncate text-[13px] text-soft" title={value}>{value}</div> : null}
            {hasNames && !ctx.address ? <div className="mt-2">{names}</div> : null}
            {!ctx.address || hcaOwner ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {!ctx.address ? <span className="t-small font-semibold">{dayLabel(a.at)}</span> : null}
                {hcaOwner ? <HcaChip owner={hcaOwner} /> : null}
              </div>
            ) : null}
          </div>
          <ChevronDown className={cn("size-5 shrink-0 self-center text-faint transition-transform", open && "rotate-180")} strokeWidth={2.6} />
        </div>
        {open ? <Details a={a} ctx={ctx} hcaOwner={hcaOwner} /> : null}
      </div>
    </li>
  )
}

export { Moment }
