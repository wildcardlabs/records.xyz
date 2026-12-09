import { useMemo, useState } from "react"
import { useConnection } from "wagmi"
import { Art, Avatar, Chip, Empty, MoreButton, Sheet, Skel } from "@/kit"
import { useMyNames } from "@/hooks/useMyNames"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { daysUntil, isSoon } from "@/lib/format"
import { cn } from "cn"

const PAGE = 8

/** the connected wallet's .eth names, soonest to expire first */
export function useEthNames() {
  const { address } = useConnection()
  const mine = useMyNames(address)
  const all = useMemo(() => (mine.data?.names ?? []).filter((n) => isEthSecondLevel(n.name) && n.expiresAt).sort((a, b) => a.expiresAt! - b.expiresAt!), [mine.data])
  return { all, loading: mine.isLoading && !!address, address }
}

/** A sheet of the wallet's .eth names: a search, eight at a time, soonest to expire first. */
export function YourNames({ open, onOpenChange, current, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; current: string | null; onPick: (name: string) => void }) {
  const { all, loading } = useEthNames()
  const [q, setQ] = useState("")
  const [shownCount, setShownCount] = useState(PAGE)
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? all.filter((n) => n.name.includes(needle)) : all
  }, [all, q])

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Pick a Name" art="🗂️" sub={all.length ? `${all.length} .eth ${all.length === 1 ? "name" : "names"}, soonest to expire first` : undefined} tall={all.length > PAGE}>
      {all.length > PAGE ? (
        <div className="sticky top-0 z-[1] -mx-6 bg-white px-6 pb-3">
          <label className="flex min-h-[52px] items-center gap-2 rounded-inner bg-paper px-4 focus-within:ring-[3px] focus-within:ring-primary/40">
            <Art e="🔍" size={22} />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setShownCount(PAGE)
              }}
              placeholder={`Search ${all.length} names`}
              aria-label="search your names"
              className="min-w-0 flex-1 bg-transparent text-body font-medium outline-none placeholder:text-faint"
            />
          </label>
        </div>
      ) : null}
      {loading ? (
        <div className="grid gap-2 pb-4">
          {[0, 1, 2].map((i) => <Skel key={i} className="h-16 !rounded-inner" />)}
        </div>
      ) : shown.length === 0 ? (
        <Empty mood="think" title={all.length ? "Nothing matches" : "No .eth names in this wallet"} className="!py-6" />
      ) : (
        <ul className="grid gap-2 pb-4">
          {shown.slice(0, shownCount).map((n) => {
            const days = daysUntil(n.expiresAt!)
            const on = n.name === current
            return (
              <li key={n.name}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(n.name)
                    onOpenChange(false)
                  }}
                  className={cn("press flex min-h-16 w-full items-center gap-3 rounded-inner px-3 py-2.5 text-left", on ? "bg-lilac" : "bg-paper")}
                >
                  <Avatar name={n.name} size={44} />
                  <span className="t-h3 min-w-0 flex-1 truncate">{n.name}</span>
                  <Chip tone={days < 0 ? "err" : isSoon(days) ? "wait" : "white"} className="tabular">
                    {days < 0 ? (n.renewBy !== null && daysUntil(n.renewBy) >= 0 ? "Grace period" : "Expired") : `${days.toLocaleString()} days`}
                  </Chip>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {shown.length > shownCount ? <div className="-mt-2 pb-4"><MoreButton onClick={() => setShownCount((c) => c + PAGE)}>Show {Math.min(PAGE, shown.length - shownCount)} more</MoreButton></div> : null}
    </Sheet>
  )
}
