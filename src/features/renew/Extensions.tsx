import { useEffect, useMemo } from "react"
import { Link } from "react-router-dom"
import type { Hex } from "viem"
import { cn } from "cn"
import { Addr, Art, Chip, Empty, Shelf, Skel, TINTS } from "@/kit"
import { useHistory } from "@/hooks/useNameHistory"
import { expiryText } from "@/lib/ens/history"
import { MOMENT_LOOK } from "@/features/name/history/story"
import { MAINNET, niceDate } from "./logic"

const EXTENSION_ACTIONS = new Set(["registration_renewed", "expiry_changed", "registration_granted", "registration_reserved"])
const SHOWN = 10

export type FreshExtension = { tx: Hex; at: number; until: bigint }
type What = "extended" | "upgraded" | "reserved" | "registered"
/** the history's picture and colour for each kind of moment, so one event looks the same on both screens */
const LABEL: Record<What, string> = { extended: "Extended", upgraded: "Upgraded to ENSv2", reserved: "Reserved on ENSv2", registered: "Registered" }
const LOOK = (w: What) => ({ ...MOMENT_LOOK[w], label: LABEL[w] })

/** "2032-12-04" → "Dec 4, 2032" */
const niceIso = (iso: string) => (iso === "none" ? null : niceDate(Date.parse(`${iso}T00:00:00Z`) / 1000))

/**
 * Every time this name's expiry moved, newest first, from the indexer. A renewal just sent from
 * here goes straight to the top ("just now") and stays until the indexer reports the same
 * transaction; until then the indexer is asked again every 15 seconds.
 */
export function Extensions({ name, fresh }: { name: string; fresh: FreshExtension | null }) {
  const q = useHistory({ name }, MAINNET, true)
  const pendingTx = fresh?.tx.toLowerCase()
  const indexedHas = !!pendingTx && (q.data?.pages.flatMap((p) => p?.rows ?? []) ?? []).some((r) => r.tx.toLowerCase() === pendingTx)
  const { refetch } = q
  useEffect(() => {
    if (!pendingTx || indexedHas) return
    const t = setInterval(() => refetch(), 15_000)
    return () => clearInterval(t)
  }, [pendingTx, indexedHas, refetch])

  const rows = useMemo(() => {
    const all = q.data?.pages.flatMap((p) => p?.rows ?? []) ?? []
    const migrations = new Set(all.filter((r) => r.meta.action === "migration_applied").map((r) => r.tx))
    const seen = new Set<string>()
    const indexed = all
      .filter((r) => EXTENSION_ACTIONS.has(r.meta.action) && r.meta.expiresAt)
      .filter((r) => {
        if (seen.has(r.tx)) return false
        seen.add(r.tx)
        return true
      })
      .map((r) => ({
        id: r.id,
        at: r.at,
        tx: r.tx,
        what: (migrations.has(r.tx) ? "upgraded" : r.meta.action === "registration_reserved" ? "reserved" : r.meta.action === "registration_granted" ? "registered" : "extended") as What,
        until: niceIso(expiryText(r.meta.expiresAt!)),
        pending: false,
      }))
    if (fresh && !indexed.some((r) => r.tx.toLowerCase() === fresh.tx.toLowerCase())) {
      indexed.unshift({ id: `fresh:${fresh.tx}`, at: fresh.at, tx: fresh.tx, what: "extended", until: niceDate(fresh.until), pending: true })
    }
    return indexed
  }, [q.data, fresh])

  return (
    <Shelf title="Extensions" art="🕰️" action={rows.length > 0 ? <span className="text-soft">{rows.length > SHOWN ? `${SHOWN} of ${rows.length}` : rows.length}</span> : undefined}>
      {q.isLoading ? (
        <div className="card grid gap-3 p-4">
          <Skel className="h-12" />
          <Skel className="h-12 w-4/5" />
        </div>
      ) : q.isError && !rows.length ? (
        <div className="card">
          <Empty mood="sad" title="Couldn't load extensions" action={<button type="button" className="font-semibold text-primary" onClick={() => refetch()}>Try again</button>} className="!py-6" />
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          <Empty mood="think" title="No extensions yet" className="!py-6" />
        </div>
      ) : (
        <ol className="card relative overflow-hidden px-4 py-2">
          {/* the line through the dots */}
          <span aria-hidden className="absolute top-8 bottom-8 left-[39px] w-1 rounded-full bg-sand" />
          {rows.slice(0, SHOWN).map((r, i) => {
            const look = LOOK(r.what)
            return (
              <li key={r.id} className={cn("relative flex items-center gap-3 py-2.5", r.pending && "animate-popin")} style={{ animationDelay: r.pending ? undefined : `${Math.min(i, 6) * 40}ms` }}>
                <span className={cn("relative grid size-12 shrink-0 place-items-center rounded-full ring-4 ring-white", r.pending && "animate-pulse-soft")} style={{ background: TINTS[look.tint] }}>
                  <Art e={look.art} size={26} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-h3 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {look.label}
                    {r.pending ? <Chip tone="ok" className="!py-0">Just now</Chip> : null}
                  </span>
                  {r.until ? (
                    <span className="mt-0.5 block text-[15px] text-soft">
                      until <b className="font-semibold text-ink">{r.until}</b>
                    </span>
                  ) : null}
                  <span className="t-small flex flex-wrap items-center gap-x-1.5">
                    {r.pending ? null : <span className="tabular">{niceDate(r.at)} ·</span>}
                    <Addr value={r.tx} kind="tx" chars={3} className="-my-1 text-[13px]" />
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {rows.length > SHOWN ? (
        <div className="mt-3 text-center text-[15px] font-semibold">
          <Link className="hit text-primary" to={`/${name}/history`}>See all in History</Link>
        </div>
      ) : null}
    </Shelf>
  )
}
