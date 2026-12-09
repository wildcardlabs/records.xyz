import * as React from "react"
import { Link } from "react-router-dom"
import { Search, X } from "lucide-react"
import { cn } from "cn"
import { Art, Avatar, Btn, Chip, Empty, Note, Segmented, Skel } from "@/kit"
import { useShell } from "@/shell/context"
import { DEFAULT_RECORDS_CHAIN, chainById } from "@/lib/ens/chains"
import type { MyName } from "@/lib/ens/names"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { daysUntil, isSoon, shortName } from "@/lib/format"
import { byName, bySoonest } from "./sort"
import { fullDay as prettyDay } from "@/features/name/history/story"

/** names shown at a time */
const STEP = 15

type Sort = "soon" | "az"

/** where a name opens: its page, on its own network when it isn't the default one */
export const pathFor = (n: MyName) => {
  const meta = chainById(n.chainId)
  return `/${n.name}${meta && meta.chain.id !== DEFAULT_RECORDS_CHAIN.chain.id ? `?net=${meta.slug}` : ""}`
}

function sortNames(names: MyName[], sort: Sort) {
  return sort === "az" ? byName(names) : bySoonest(names)
}

type Props = {
  names: MyName[]
  loading: boolean
  error: boolean
  onRetry: () => void
  /** false when no indexer covers the chain: only the primary name can be found */
  indexed: boolean
  /** the connected wallet's own list (it can extend and gets friendlier words) */
  yours: boolean
}

/** Every name a wallet owns or manages: find, sort, open, extend. Revealed 15 at a time. */
function NameList({ names, loading, error, onRetry, indexed, yours }: Props) {
  const { openSearch } = useShell()
  const [q, setQ] = React.useState("")
  const [sort, setSort] = React.useState<Sort>("soon")
  const [limit, setLimit] = React.useState(STEP)
  const needle = q.trim().toLowerCase()
  const found = React.useMemo(() => sortNames(names.filter((n) => !needle || n.name.includes(needle)), sort), [names, needle, sort])
  const shown = found.slice(0, limit)
  const find = (v: string) => {
    setQ(v)
    setLimit(STEP)
  }
  const order = (s: Sort) => {
    setSort(s)
    setLimit(STEP)
  }

  if (loading) {
    return (
      <div className="rows mt-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="row">
            <Skel className="!rounded-full" style={{ width: 48, height: 48 }} />
            <div className="flex-1 space-y-2">
              <Skel className="h-4" style={{ width: `${56 - i * 6}%` }} />
              <Skel className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (error) {
    return <Empty mood="sad" title="Couldn't load the names" body="Our name service didn't answer." action={<Btn tone="white" onClick={onRetry}>Try again</Btn>} />
  }
  if (names.length === 0) {
    return (
      <>
        {!indexed ? <NoIndex className="mt-4" /> : null}
        <Empty
          mood="think"
          title={yours ? "No names yet" : "This wallet has no names"}
          action={yours ? <Btn onClick={openSearch}>Look up a name</Btn> : undefined}
        />
      </>
    )
  }

  return (
    <div>
      {!indexed ? <NoIndex className="mt-4" /> : null}
      {names.length > 5 ? (
        <div className="mt-4 flex items-center gap-2.5">
          <label className="relative block min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-faint" strokeWidth={2.6} />
            <input value={q} onChange={(e) => find(e.target.value)} placeholder="Find" aria-label="Find a name" className={cn("field !pl-10", q ? "!pr-11" : "!pr-2")} />
            {q ? (
              <button type="button" onClick={() => find("")} aria-label="Clear" className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-sand text-soft">
                <X className="size-4" strokeWidth={3} />
              </button>
            ) : null}
          </label>
          <Segmented
            className="shrink-0 [&>button]:!px-3.5 sm:[&>button]:!px-5"
            scroll
            options={[
              { value: "soon", label: <span title="Soonest expiry first">Expiry</span> },
              { value: "az", label: <span title="A to Z">A–Z</span> },
            ]}
            value={sort}
            onChange={order}
          />
        </div>
      ) : null}

      {found.length === 0 ? (
        <Empty mood="think" title={`No names match "${q.trim()}"`} action={<Btn tone="white" onClick={() => find("")}>Show all</Btn>} />
      ) : (
        <>
          <ul className="rows stagger mt-4">
            {shown.map((n) => (
              <NameRow key={`${n.chainId}:${n.name}`} n={n} />
            ))}
          </ul>
          {found.length > shown.length ? (
            <div className="mt-5 flex justify-center">
              <Btn tone="white" onClick={() => setLimit((l) => l + STEP)}>
                <Art e="🗂️" size={24} /> Show {Math.min(STEP, found.length - shown.length)} more
              </Btn>
            </div>
          ) : found.length > STEP ? (
            <p className="t-small mt-4 text-center font-semibold">That's all {found.length}.</p>
          ) : null}
        </>
      )}
    </div>
  )
}

/** without an indexer only the primary name is known */
function NoIndex({ className }: { className?: string }) {
  return (
    <Note tone="info" art="🔭" className={className} title="Only the primary name shows here">
      We can't list other names on this network yet.
    </Note>
  )
}

/** How long a name has left, in words and colour. */
function lifeOf(n: MyName): { art: string; text: string; short?: string; tone: "ok" | "wait" | "err" | "plain" } | null {
  if (n.expiresAt === null) return null
  const days = daysUntil(n.expiresAt)
  if (days < 0) {
    const canRenew = n.renewBy !== null && daysUntil(n.renewBy) >= 0
    // past its date but still extendable: the grace period, not expired yet
    return canRenew
      ? { art: "⌛", text: `Grace period · extend by ${prettyDay(n.renewBy!).replace(/, \d{4}$/, "")}`, short: "Grace period", tone: "err" }
      : { art: "⌛", text: `Expired ${prettyDay(n.expiresAt)}`, short: "Expired", tone: "err" }
  }
  if (days === 0) return { art: "⏳", text: "Expires today", tone: "wait" }
  if (isSoon(days)) return { art: "⏳", text: `${days} ${days === 1 ? "day" : "days"} left`, tone: "wait" }
  return { art: "🗓️", text: days > 730 ? `Until ${prettyDay(n.expiresAt)}` : `${days.toLocaleString()} days left`, tone: "plain" }
}

/**
 * One name: its avatar, badges and time left; tap to open it, or extend it right here.
 * `onlyWhenDue` keeps the Extend button for names running out (home's shelf).
 */
function NameRow({ n, onlyWhenDue }: { n: MyName; onlyWhenDue?: boolean }) {
  const full = lifeOf(n)
  // on home's shelf a name past its date just says which: every row stays one line under its name
  const life = onlyWhenDue && full?.short ? { ...full, text: full.short } : full
  const urgent = life?.tone === "err" || life?.tone === "wait"
  const canExtend = n.expiresAt !== null && isEthSecondLevel(n.name) && (!onlyWhenDue || urgent)
  const chain = n.chainId !== DEFAULT_RECORDS_CHAIN.chain.id ? chainById(n.chainId)?.label : null
  return (
    <li className="flex items-center gap-2 pr-3">
      <Link to={pathFor(n)} className="row min-w-0 flex-1 !pr-1">
        <span className="relative shrink-0">
          <Avatar name={n.name} size={48} />
          {n.isPrimary ? (
            <span className="absolute -right-1.5 -bottom-1 grid size-6 place-items-center rounded-full bg-white shadow-[var(--shadow)]" title="Primary name">
              <Art e="⭐" size={16} />
            </span>
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="t-h3 truncate" title={n.name}>{shortName(n.name, 24)}</span>
            {n.authority === "ens_v2" ? <Chip tone="info" className="!px-1.5 !py-0 !text-caption">ENSv2</Chip> : null}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {n.isPrimary ? <span className="text-footnote font-semibold text-primary">Primary</span> : null}
            {life ? (
              <span className={cn("inline-flex items-center gap-1 text-footnote font-semibold", life.tone === "err" ? "text-err" : life.tone === "wait" ? "text-wait" : "text-soft")}>
                <Art e={life.art} size={14} /> {life.text}
              </span>
            ) : (
              <span className="text-footnote font-medium text-soft">{n.relations.includes("manager") && !n.relations.includes("owner") ? "Manager" : n.relations.includes("owner") ? "Owner" : "No expiry"}</span>
            )}
            {chain ? <span className="text-footnote font-medium text-soft">{chain}</span> : null}
          </span>
        </span>
      </Link>
      {canExtend ? (
        <Btn size="sm" tone={urgent ? "butter" : "white"} to={`/renew/${n.name}`} className="!min-h-10 shrink-0 !px-3.5">
          Extend
        </Btn>
      ) : null}
    </li>
  )
}

export { NameList, NameRow }
