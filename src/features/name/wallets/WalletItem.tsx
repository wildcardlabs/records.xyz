import { Undo2 } from "lucide-react"
import { cn } from "cn"
import { Addr, Art, Btn, Chip, Facts, Row } from "@/kit"
import { daysUntil, sameAddr, shortAddr } from "@/lib/format"
import type { WalletRow } from "../model"
import { KIND, STATUS, WalletFace, chainExplorer, chainLook, inDays, niceDate } from "./bits"

type Props = {
  row: WalletRow
  /** the connected wallet */
  me?: `0x${string}`
  /** may this visitor stage a removal of this row */
  canRemove: boolean
  onRemove: (r: WalletRow) => void
  onUndo: (r: WalletRow) => void
  /** sign again (renew, or sign for this name) */
  onResign: (r: WalletRow) => void
}

const RESIGN = new Set<WalletRow["status"]>(["verified", "expiring", "expired", "invalid", "other-name", "unverified"])

/** One wallet on the record: its face, address and status chip; tap to see the details and what you can do. */
function WalletItem({ row: r, me, canRemove, onRemove, onUndo, onResign }: Props) {
  const s = STATUS[r.status]
  const k = KIND[r.kind]
  const mine = sameAddr(r.account, me)
  const days = r.expiresAt ? daysUntil(r.expiresAt) : undefined
  const other = r.status === "other-name" ? r.reason.replace(/^signed for /, "") : null
  const reason = other ? `Signed for ${other}, which shares this profile. It only counts there.` : r.status === "invalid" && r.reason && r.reason !== "signature does not verify" ? `${s.line} (${r.reason})` : s.line
  const when = r.expiresAt ? `${days !== undefined && days < 0 ? "ended" : "until"} ${niceDate(r.expiresAt)}` : null
  // a plain wallet just shows its date; other kinds say what they are first
  const sub = other ? `Signed for ${other}` : !when ? k.title : r.kind === "eoa" ? `${when.charAt(0).toUpperCase()}${when.slice(1)}` : `${k.title} · ${when}`

  return (
    <Row
      lead={<WalletFace account={r.account} status={r.status} size={46} className={cn(r.pending === "remove" && "opacity-60 grayscale")} />}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("mono truncate", r.pending === "remove" && "line-through decoration-2")}>{shortAddr(r.account, 4)}</span>
          {mine ? <Chip tone="info" className="!px-2 !py-0 !text-[12px]">You</Chip> : null}
        </span>
      }
      sub={sub}
      end={<Chip tone={s.tone}>{s.chip}</Chip>}
      more={
        <div className="grid gap-3">
          <div className={cn("flex items-start gap-2.5 rounded-[18px] p-3 text-[15px] leading-snug", s.tone === "ok" ? "bg-ok-bg" : s.tone === "wait" ? "bg-wait-bg" : s.tone === "err" ? "bg-err-bg" : s.tone === "info" ? "bg-lilac" : "bg-sand")}>
            <Art e={s.art} size={24} className="mt-px shrink-0" />
            <span className="font-medium">{reason}</span>
          </div>
          <Facts
            items={[
              { label: "Address", value: <Addr value={r.account} explorer={chainExplorer(r.chainId)} chars={6} /> },
              { label: "Chain", value: <span className="inline-flex items-center gap-1.5"><Art e={chainLook(r.chainId).art} size={18} />{chainLook(r.chainId).title}</span> },
              { label: "Kind", value: <span className="inline-flex items-center gap-1.5" title={k.hint}><Art e={k.art} size={18} />{k.title}</span> },
              ...(r.expiresAt
                ? [{ label: days !== undefined && days < 0 ? "Ended" : "Lasts until", value: <span className={cn("tabular", days !== undefined && days <= 30 && "text-wait")}>{niceDate(r.expiresAt)} <span className="font-medium text-soft">· {inDays(days ?? 0)}</span></span> }]
                : []),
            ]}
          />
          {me ? (
            <div className="flex flex-wrap gap-2.5">
              {r.pending ? (
                <Btn size="sm" tone="white" onClick={() => onUndo(r)}>
                  <Undo2 className="size-[18px]" strokeWidth={2.8} /> Undo
                </Btn>
              ) : (
                <>
                  {mine && RESIGN.has(r.status) ? (
                    <Btn size="sm" tone="green" onClick={() => onResign(r)}>
                      <Art e="✍️" size={18} /> {r.status === "other-name" ? "Sign for this name" : r.status === "verified" ? "Renew" : "Sign again"}
                    </Btn>
                  ) : null}
                  {canRemove ? (
                    <Btn size="sm" tone="soft-danger" onClick={() => onRemove(r)}>
                      <Art e="🗑️" size={18} /> Remove
                    </Btn>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
          {me && !mine && !r.pending && r.status !== "verified" && RESIGN.has(r.status) ? (
            <p className="t-small px-1">Only {shortAddr(r.account)} can sign again for itself.</p>
          ) : null}
        </div>
      }
    />
  )
}

export { WalletItem }
