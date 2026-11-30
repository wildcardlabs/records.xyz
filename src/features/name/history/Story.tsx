import * as React from "react"
import { keccak256, toBytes } from "viem"
import { cn } from "cn"
import { Art, Btn, Empty, Segmented, Skel } from "@/kit"
import { award } from "@/game"
import { useHistory } from "@/hooks/useNameHistory"
import { useRecordNames } from "@/hooks/useRecordNames"
import { useHcaOwners } from "@/hooks/useHcaOwners"
import { buildActions } from "@/lib/ens/actions"
import { hasBigName } from "@/lib/ens/bigname"
import { shortAddr } from "@/lib/format"
import { Moment, type MomentContext } from "./Moment"
import { type Tab, TABS, chapters, kindOf, monthYear } from "./story"

/** pages stream in on their own until this many events are known; older ones wait for a tap */
const AUTO_LOAD_ROWS = 500
/** moments revealed at a time */
const STEP = 15

type StoryProps = {
  /** a name's story… */
  name?: string
  /** …or the story of everything a wallet owns */
  address?: string
  recordsChainId: number
  explorer: string
  /** the cover's title, e.g. "The Story of seg.eth" */
  title: string
  /** a picture on the cover beside the book */
  badge?: React.ReactNode
}

/**
 * A name's (or a wallet's) history as a storybook: a cover, filters, then chapters by month with a
 * 3D picture per moment. The first page shows at once and the rest streams in behind it, up to 500
 * events; revealed moments only ever grow downwards, so nothing jumps while pages arrive.
 */
function Story({ name, address, recordsChainId, explorer, title, badge }: StoryProps) {
  const enabled = hasBigName(recordsChainId)
  const q = useHistory({ name, address }, recordsChainId, enabled)
  // a beat after the book opens (and after the sticker pop-up is listening, on a fresh load)
  React.useEffect(() => {
    if (!enabled) return
    const t = setTimeout(() => award("time"), 700)
    return () => clearTimeout(t)
  }, [enabled])

  const rows = React.useMemo(() => q.data?.pages.flatMap((p) => p?.rows ?? []) ?? [], [q.data])
  const autoLoad = rows.length < AUTO_LOAD_ROWS
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = q
  React.useEffect(() => {
    if (autoLoad && hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage()
  }, [autoLoad, hasNextPage, isFetchingNextPage, isError, fetchNextPage, rows.length])
  const streaming = autoLoad && !!hasNextPage && !isError

  const recordNames = useRecordNames(recordsChainId, rows.map((r) => r.resolver))
  const actions = React.useMemo(() => buildActions(rows, recordNames.namesForRecord), [rows, recordNames.namesForRecord])

  const [tab, setTab] = React.useState<Tab>("all")
  const [limit, setLimit] = React.useState(STEP)
  const [open, setOpen] = React.useState<string | null>(null)
  const filtered = React.useMemo(() => (tab === "all" ? actions : actions.filter((a) => a.groups.includes(tab))), [actions, tab])
  const shown = React.useMemo(() => filtered.slice(0, limit), [filtered, limit])
  const book = React.useMemo(() => chapters(shown), [shown])
  const hca = useHcaOwners(shown.map((a) => a.address))
  const own = React.useMemo(() => (address ? { hash: keccak256(toBytes(address.slice(2).toLowerCase())), label: shortAddr(address, 4) } : null), [address])
  const ctx: MomentContext = { name, address, explorer, own }

  const allShown = shown.length === filtered.length
  const complete = !hasNextPage && !q.isLoading && !isError
  const pick = (t: Tab) => {
    setTab(t)
    setLimit(STEP)
    setOpen(null)
  }

  if (!enabled) {
    return <Empty art="🕰️" title="No history here yet" body="This network has no indexer to read the story from." />
  }

  const first = actions[actions.length - 1]
  const sub = q.isLoading
    ? "Opening the book…"
    : isError && !actions.length
      ? "The pages wouldn't open"
      : streaming
        ? `Reading the pages… ${actions.length} so far`
        : !actions.length
          ? "No pages yet"
          : complete
            ? `${actions.length} ${actions.length === 1 ? "moment" : "moments"} since ${monthYear(first.at)}`
            : `The latest ${actions.length} moments`

  return (
    <div>
      {/* the cover */}
      <div className="relative isolate mt-1 flex items-center gap-4 overflow-clip rounded-[32px] p-5 sm:p-6" style={{ background: "linear-gradient(125deg, var(--butter), var(--peach))" }}>
        <span aria-hidden className="absolute -top-20 -right-14 -z-10 size-56 rounded-full bg-white/35" />
        <span aria-hidden className="absolute -bottom-24 left-1/3 -z-10 size-40 rounded-full bg-white/25" />
        <span className="relative shrink-0">
          <Art e="📖" size="clamp(68px, 19vw, 96px)" className="animate-floaty" />
          {badge ? <span className="absolute -right-1 -bottom-1">{badge}</span> : null}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[clamp(22px,6vw,30px)] leading-[1.05] font-semibold break-words">{title}</h2>
          <p className="mt-1.5 flex items-center gap-2 text-[15px] font-medium text-ink/70">
            {streaming || q.isLoading ? <span className="size-2.5 shrink-0 animate-pulse-soft rounded-full bg-primary" /> : null}
            <span className="min-w-0">{sub}</span>
          </p>
        </div>
      </div>

      <Segmented className="mt-4" scroll options={TABS.map(({ value, label, art }) => ({ value, label, art }))} value={tab} onChange={pick} />

      {q.isLoading ? (
        <Loading />
      ) : isError && !actions.length ? (
        <Empty art="🙈" title="Couldn't open the story" body="The history service didn't answer." action={<Btn tone="white" onClick={() => q.refetch()}>Try again</Btn>} />
      ) : filtered.length === 0 ? (
        streaming ? (
          <Loading short />
        ) : (
          <Empty art={TABS.find((t) => t.value === tab)!.art} title={TABS.find((t) => t.value === (actions.length ? tab : "all"))!.none} />
        )
      ) : (
        <div className="relative mt-5">
          {/* the spine every moment hangs on */}
          <span aria-hidden className="absolute top-2 bottom-2 left-[24px] w-1 rounded-full bg-sand" />
          {book.map((c, ci) => (
            <section key={c.key} className="relative">
              {c.newYear ? (
                <div className={cn("relative z-10 mb-3", ci > 0 && "mt-8")}>
                  <span className="inline-flex items-center gap-2 rounded-full bg-sun py-1.5 pr-5 pl-3 text-[24px] leading-none font-semibold shadow-[0_4px_0_#e0ad12]">
                    <Art e="✨" size={26} /> {c.year}
                  </span>
                </div>
              ) : null}
              <h3 className={cn("relative z-10 mb-3 flex items-center gap-3", !c.newYear && "mt-6")}>
                <span className="grid w-[52px] shrink-0 place-items-center">
                  <span className="size-4 rounded-full bg-primary shadow-[0_0_0_5px_var(--paper)]" />
                </span>
                <span className="t-h3 text-soft">{c.month}</span>
              </h3>
              <ol className="relative space-y-3">
                {c.actions.map((a) => {
                  const i = shown.indexOf(a)
                  return (
                    <Moment
                      key={a.id}
                      a={a}
                      kind={kindOf(a)}
                      ctx={ctx}
                      open={open === a.id}
                      onToggle={() => setOpen(open === a.id ? null : a.id)}
                      hcaOwner={a.address ? hca.data?.[a.address.toLowerCase()] : undefined}
                      delay={Math.min(i % STEP, 8) * 40}
                    />
                  )
                })}
              </ol>
            </section>
          ))}

          {/* what comes after the last moment shown */}
          {!allShown ? (
            <More onClick={() => setLimit((l) => l + STEP)}>Show older moments</More>
          ) : streaming ? (
            <Reading />
          ) : hasNextPage ? (
            <More busy={isFetchingNextPage} onClick={() => { void fetchNextPage(); setLimit((l) => l + STEP) }}>Load older moments</More>
          ) : isError ? (
            <More onClick={() => void fetchNextPage()}>Try loading more</More>
          ) : tab === "all" && first ? (
            <TheBeginning at={first.at} />
          ) : (
            <p className="t-small relative z-10 mt-6 pl-[64px] font-semibold">That's every page.</p>
          )}
        </div>
      )}
    </div>
  )
}

/** a chunky button at the end of the timeline */
function More({ onClick, busy, children }: { onClick: () => void; busy?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative z-10 mt-6 flex justify-center">
      <Btn tone="white" onClick={onClick} disabled={busy}>
        <Art e="📖" size={24} /> {busy ? "Turning the page…" : children}
      </Btn>
    </div>
  )
}

/** older pages are still streaming in */
function Reading() {
  return (
    <div className="relative z-10 mt-4 flex items-center gap-3">
      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-white shadow-[0_0_0_5px_var(--paper)]">
        <Art e="⏳" size={28} className="animate-pulse-soft" />
      </span>
      <span className="t-body font-medium">Reading older pages…</span>
    </div>
  )
}

/** the last page of a finished story */
function TheBeginning({ at }: { at: number }) {
  return (
    <div className="relative z-10 mt-8 flex flex-col items-center rounded-[30px] bg-white px-6 py-7 text-center shadow-[var(--shadow)]">
      <Art e="🐣" size={72} className="animate-floaty" />
      <div className="t-h2 mt-2">Where It All Began</div>
      <p className="t-body mt-1">The very first page, {monthYear(at)}.</p>
    </div>
  )
}

/** shimmering moments while the book opens */
function Loading({ short }: { short?: boolean }) {
  return (
    <div className="relative mt-5 space-y-3" aria-label="loading">
      <span aria-hidden className="absolute top-2 bottom-2 left-[24px] w-1 rounded-full bg-sand" />
      {Array.from({ length: short ? 2 : 4 }, (_, i) => (
        <div key={i} className="relative flex items-start gap-3">
          <Skel className="z-10 !rounded-full shadow-[0_0_0_5px_var(--paper)]" style={{ width: 52, height: 52 }} />
          <div className="card flex-1 space-y-2 p-4">
            <Skel className="h-4" style={{ width: `${70 - i * 9}%` }} />
            <Skel className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}

export { Story }
