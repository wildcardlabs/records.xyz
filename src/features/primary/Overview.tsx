import { useQueries } from "@tanstack/react-query"
import type { Address } from "viem"
import { ChevronRight } from "lucide-react"
import { cn } from "cn"
import { Addr, Art, Avatar, Btn, Chip, Skel } from "@/kit"
import { sameAddr } from "@/lib/format"
import type { PrimaryRow } from "@/lib/ens/primary"
import { ChainMark } from "./ChainMark"
import { TagKey, TagMap, type TagState } from "./TagMap"
import { DEFAULT_TARGET, PLANETS, fetchPointsTo, look, targetKey } from "./sky"

/**
 * What each chain's apps call the wallet right now, one plain row per chain: the name, where it
 * comes from (the chain's own setting, or the default), and whether apps actually show it, which
 * they only do when the name points back to the wallet on that chain.
 */
function Overview({ address, rows, loading, error, onRetry, avatarName, onTap }: { address: Address; rows?: PrimaryRow[]; loading: boolean; error: boolean; onRetry: () => void; avatarName: string | null; /** tap a chain to set the chosen name there */ onTap?: (key: string) => void }) {
  const names = [...new Set((rows ?? []).map((r) => r.name).filter((n): n is string => !!n))]
  const points = useQueries({ queries: names.map((n) => ({ queryKey: ["primary-points-to", n], queryFn: () => fetchPointsTo(n), staleTime: 60_000, retry: 1 })) })
  const pointsFor = (name: string, key: string): boolean | undefined => {
    const q = points[names.indexOf(name)]
    return q?.data ? sameAddr(q.data[key], address) : undefined
  }
  const order = [...PLANETS, DEFAULT_TARGET]
  const stateFor = (key: string, n: string | null): TagState => (!n ? "none" : pointsFor(n, key) === undefined ? "checking" : pointsFor(n, key) ? "shown" : "hidden")
  const shown = rows ? order.filter((t) => { const r = rows.find((x) => targetKey(x.target) === targetKey(t)); return r?.name && pointsFor(r.name, targetKey(t)) }).length : 0

  return (
    <section className="card mt-1 overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line p-4 sm:p-5">
        <Avatar name={avatarName} seed={address} size={48} />
        <div className="min-w-0 flex-1">
          <div className="t-h3">What apps call your wallet</div>
          <Addr value={address} className="text-[14px] text-soft" />
        </div>
      </div>
      {/* the picture: you, each chain, and the tag it shows */}
      {!loading && !error ? (
        <div className="border-b border-line bg-gradient-to-b from-lilac/50 to-transparent px-2 pt-6 pb-4">
          <TagMap address={address} avatarName={avatarName} rows={rows} stateFor={stateFor} onTap={onTap} />
          <div className="mt-3"><TagKey /></div>
        </div>
      ) : null}
      {loading ? (
        <div className="grid gap-3 p-4">{[0, 1, 2, 3, 4].map((i) => <Skel key={i} className="h-11" />)}</div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 p-4">
          <span className="t-body">Couldn't read your primary names.</span>
          <Btn size="sm" tone="white" onClick={onRetry}>Try again</Btn>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {order.map((t) => {
            const r = rows?.find((x) => targetKey(x.target) === targetKey(t))
            const isDefault = t.kind === "default"
            const ok = r?.name ? pointsFor(r.name, targetKey(t)) : undefined
            return (
              <li key={targetKey(t)}>
                <button type="button" disabled={!onTap} onClick={() => onTap?.(targetKey(t))} className="flex w-full items-center gap-3 px-4 py-3 text-left enabled:active:bg-lilac/40 sm:px-5">
                <ChainMark target={t} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="t-h3 whitespace-nowrap">{isDefault ? "Every other chain" : look(t).title}</div>
                  <div className="t-small [overflow-wrap:normal]">{isDefault ? "Your default" : !r?.name ? "Not set" : r.viaDefault ? "Uses your default" : "Its own setting"}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                  <span className={cn("max-w-[9.5rem] truncate font-semibold", !r?.name && "text-faint")}>{r?.name ?? "No name"}</span>
                  {r?.name ? (
                    ok === undefined ? <Chip className="!text-[12px]">Checking…</Chip>
                    : ok ? <Chip tone="ok" className="!text-[12px]"><Art e="✅" size={13} /> Shown</Chip>
                    : <Chip tone="wait" className="!text-[12px]" title={`${r.name} doesn't point to this wallet on ${isDefault ? "other chains" : look(t).title}`}><Art e="⚠️" size={13} /> Not shown</Chip>
                  ) : null}
                </div>
                {onTap ? <ChevronRight className="size-5 shrink-0 text-faint" strokeWidth={2.6} /> : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!loading && !error ? (
        <p className="t-small border-t border-line bg-paper/60 px-4 py-3 sm:px-5">
          {shown === order.length ? "Every chain shows a name for you. Tap one to change it." : "Apps only show a name that points back to your wallet on that chain. Tap a chain to set it there."}
        </p>
      ) : null}
    </section>
  )
}

export { Overview }
