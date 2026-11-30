import { useMemo, useState } from "react"
import type { Address } from "viem"
import { cn } from "cn"
import { Addr, Art, Btn, Chip, Hero, Note, Row, Rows, Screen, Shelf, Skel, TopBar } from "@/kit"
import { sfx } from "@/game"
import { useShell } from "@/shell/context"
import { ACCOUNT_CHAINS } from "@/lib/ens/chains"
import { daysUntil, sameAddr, shortAddr } from "@/lib/format"
import { EditNote } from "../EditNote"
import { PublishDock } from "../PublishDock"
import { type WalletRow, useName } from "../model"
import { LEGEND, STATUS, WalletFace, chainLook, niceDate } from "./bits"
import { InboxSheet } from "./InboxSheet"
import { ProveSheet } from "./ProveSheet"
import { ShareCard } from "./ShareCard"
import { WalletItem } from "./WalletItem"

const chainOrder = (id: number) => {
  const i = ACCOUNT_CHAINS.findIndex((c) => c.chain.id === id)
  return i < 0 ? 99 : i
}

/**
 * Wallets on the record (ENSIP-28): every wallet that signed to say it belongs to this name, per
 * chain, with its status; "prove my wallet" as a four-step game; staged changes in the dock.
 */
export default function WalletsApp() {
  const m = useName()
  const { openWallet } = useShell()
  const [prove, setProve] = useState<{ open: boolean; chainId?: number; target?: Address }>({ open: false })
  const rows = m.walletRows
  const loading = m.record.isLoading
  const me = m.address
  const myRows = rows.filter((r) => sameAddr(r.account, me))
  const groups = useMemo(() => {
    const by = new Map<number, WalletRow[]>()
    for (const r of rows) by.set(r.chainId, [...(by.get(r.chainId) ?? []), r])
    return [...by.entries()].sort((a, b) => chainOrder(a[0]) - chainOrder(b[0]))
  }, [rows])
  // may this wallet sensibly prove itself here? Only when the name is its own, or already points at it
  const related = !!me && (m.isOwnerOrManager || m.can.accounts.allowed || m.cardAddresses.includes(me.toLowerCase() as Address) || myRows.length > 0)
  const deciding = m.owner.isLoading || m.can.accounts.checking || m.profile.isLoading
  const visitorWithProofs = m.isConnected && m.drafts.adds.length > 0 && !m.can.accounts.allowed && !m.can.accounts.checking
  const expiredBlock = m.editBlock && (m.editBlock.kind === "expired" || m.editBlock.kind === "gone")

  const openProve = (chainId?: number, target?: Address) => {
    sfx.pop()
    setProve({ open: true, chainId, target })
  }
  const remove = (r: WalletRow) => {
    sfx.pop()
    m.drafts.markRemoval({ chainId: r.chainId, account: r.account })
  }
  const undo = (r: WalletRow) => {
    sfx.pop()
    if (r.pending === "add") m.drafts.dropDraft({ chainId: r.chainId, account: r.account })
    else m.drafts.unmarkRemoval({ chainId: r.chainId, account: r.account })
  }

  return (
    <Screen>
      <TopBar
        title="Proven Wallets"
        art="🤝"
        sub={m.name}
        back={`/${m.name}`}
      />
      <div className="col">
        <Scoreboard />

        {m.record.isError ? (
          <Note tone="err" art="📡" className="mt-4" title={`Couldn't reach ${chainLook(m.recordsChainId).title}`} action={<Btn size="sm" tone="white" onClick={() => m.record.refetch()}>Try again</Btn>}>
            The wallets on {m.name} can't be read right now.
          </Note>
        ) : null}
        {m.data?.chains.some((c) => c.malformed) ? (
          <Note tone="wait" art="🧩" className="mt-4" title="A broken wallet list was skipped">The owner can fix it by publishing the list again.</Note>
        ) : null}
        {expiredBlock ? <EditNote className="mt-4" /> : null}

        {/* the one thing to do here */}
        {loading || m.record.isError ? null : !m.isConnected ? (
          m.canAddAccount ? <Hero className="mt-5" tone="mint" art="👛" title={`Is ${m.name} Yours?`} sub="Connect to prove your wallets belong to it" onClick={openWallet} /> : null
        ) : !m.canAddAccount ? (
          <Note tone="info" art="🧩" className="mt-5" title={m.data?.noResolver ? `${m.name} has no resolver yet` : "This name can't list wallets yet"}>
            {m.data?.noResolver ? "Set one in the ENS app first." : "Its resolver doesn't support wallets on the record (ENSIP-28)."}
          </Note>
        ) : deciding && !related ? null : !related ? (
          <Note tone="info" art="👀" className="mt-5" title="You're visiting">
            {m.name} isn't yours and doesn't point at {shortAddr(me!)}, so there's nothing for this wallet to sign here.
          </Note>
        ) : (
          <MyWallet rows={myRows} onProve={() => openProve()} onRenew={(r) => openProve(r.chainId, r.account)} />
        )}

        {visitorWithProofs ? <ShareCard className="mt-4" /> : null}

        {/* the list */}
        {loading || rows.length > 0 ? (
          <Shelf title="On the Record" art="📜" action={rows.length ? <span className="text-soft">{rows.length}</span> : undefined}>
            {loading ? (
              <Rows>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="row">
                    <Skel className="!rounded-full" style={{ width: 46, height: 46 }} />
                    <div className="flex-1">
                      <Skel className="h-4 w-32" />
                      <Skel className="mt-2 h-3 w-44" />
                    </div>
                    <Skel className="h-6 w-16 !rounded-full" />
                  </div>
                ))}
              </Rows>
            ) : (
              <div className="grid gap-4">
                {groups.map(([chainId, list]) => (
                  <section key={chainId}>
                    <div className="mb-2 flex items-center gap-2 px-1">
                      <Art e={chainLook(chainId).art} size={22} />
                      <span className="t-h3">{chainLook(chainId).title}</span>
                      <span className="t-small">· {list.length}</span>
                    </div>
                    <Rows className="stagger">
                      {list.map((r) => (
                        <WalletItem
                          key={`${r.chainId}:${r.account}`}
                          row={r}
                          me={me}
                          canRemove={m.can.accounts.allowed}
                          onRemove={remove}
                          onUndo={undo}
                          onResign={(x) => openProve(x.chainId, x.account)}
                        />
                      ))}
                    </Rows>
                  </section>
                ))}
              </div>
            )}
          </Shelf>
        ) : null}

        <Faq />

        <PublishDock group="accounts" />
      </div>

      <ProveSheet open={prove.open} onOpenChange={(open) => setProve((p) => ({ ...p, open }))} initialChainId={prove.chainId} target={prove.target} />
      <InboxSheet />
    </Screen>
  )
}

/** The scoreboard at the top: everyone's faces, how many are proven, on how many chains, and the next end date. */
function Scoreboard() {
  const m = useName()
  const loading = m.record.isLoading
  const live = m.onChain
  const proven = m.verified.length
  const faces = m.walletRows.slice(0, 6)
  const extra = m.walletRows.length - faces.length
  const days = m.nextExpiry ? daysUntil(m.nextExpiry) : null
  const title = proven > 0 ? `${proven} ${proven === 1 ? "Wallet" : "Wallets"} Proven` : live.length > 0 ? "None Proven Right Now" : m.walletRows.length > 0 ? "Waiting to Publish" : "No Wallets Yet"

  return (
    <section className="card relative mt-1 overflow-hidden">
      <div className="relative flex h-[112px] items-center justify-center overflow-hidden bg-mint">
        <span className="absolute -top-10 -left-8 size-32 rounded-full bg-white/35" />
        <span className="absolute -right-6 -bottom-14 size-36 rounded-full bg-white/35" />
        {loading ? (
          <div className="relative flex">
            {[0, 1, 2].map((i) => <Skel key={i} className="-ml-3 !rounded-full ring-4 ring-mint first:ml-0" style={{ width: 60, height: 60 }} />)}
          </div>
        ) : faces.length === 0 ? (
          <Art e="👛" size={72} className="relative animate-floaty" />
        ) : (
          <div className="relative flex items-center">
            {faces.map((r, i) => (
              <span key={`${r.chainId}:${r.account}`} className="-ml-3 animate-popin first:ml-0" style={{ animationDelay: `${i * 70}ms`, zIndex: faces.length - i }}>
                <WalletFace account={r.account} status={r.status} size={60} />
              </span>
            ))}
            {extra > 0 ? <span className="-ml-3 grid size-[60px] place-items-center rounded-full bg-white text-[18px] font-bold text-primary ring-[3px] ring-white">+{extra}</span> : null}
          </div>
        )}
      </div>
      <div className="px-5 pt-4 pb-5 text-center">
        {loading ? (
          <>
            <Skel className="mx-auto h-7 w-52" />
            <Skel className="mx-auto mt-3 h-4 w-40" />
          </>
        ) : (
          <>
            <h2 className="t-title">{title}</h2>
            <p className="t-body mt-1">
              {live.length > 0 ? `Wallets that signed to say they belong to ${m.name}` : m.walletRows.length > 0 ? "They show here for everyone once the owner publishes." : m.data && !m.canAddAccount ? `${m.name} can't hold wallet proofs.` : `Wallets that sign for ${m.name} show up here.`}
            </p>
            {live.length > 0 ? (
              <>
                <div className="mt-4 text-left">
                  <div className="mb-1.5 flex items-baseline justify-between px-1 text-[13px] font-semibold">
                    <span>{proven} of {live.length} check out</span>
                    {live.length > proven ? <span className="text-soft">{live.length - proven} need{live.length - proven === 1 ? "s" : ""} a new signature</span> : <span className="text-ok">All good</span>}
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#efe7da]">
                    <div className="h-full rounded-full bg-grass transition-[width] duration-700" style={{ width: `${(proven / live.length) * 100}%` }} />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Stat tint="bg-ice" n={m.chainCount} label={m.chainCount === 1 ? "chain" : "chains"} />
                  <Stat tint={days !== null && days <= 30 ? "bg-wait-bg" : "bg-butter"} n={days !== null ? Math.max(days, 0) : "—"} label={days !== null ? `${days === 1 ? "day" : "days"} until a proof ends` : "no live proofs"} hint={m.nextExpiry ? niceDate(m.nextExpiry) : undefined} />
                </div>
              </>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}

function Stat({ n, label, hint, tint }: { n: React.ReactNode; label: string; hint?: string; tint: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[20px] px-2 pt-3.5 pb-3", tint)}>
      <span className="text-[26px] leading-none font-semibold tabular">{typeof n === "number" ? n.toLocaleString() : n}</span>
      <span className="mt-1 text-[12px] leading-tight font-medium text-ink/70">{label}</span>
      {hint ? <span className="mt-0.5 text-[11px] leading-tight text-ink/50 tabular">{hint}</span> : null}
    </div>
  )
}

/** The connected wallet's own state here: invite it to prove, or show it's proven (and offer renew / more chains). */
function MyWallet({ rows, onProve, onRenew }: { rows: WalletRow[]; onProve: () => void; onRenew: (r: WalletRow) => void }) {
  const m = useName()
  const proven = rows.filter((r) => r.status === "verified" || r.status === "expiring")
  const ending = rows.find((r) => r.status === "expiring" || r.status === "expired" || r.status === "invalid" || r.status === "other-name")
  const staged = rows.filter((r) => r.status === "draft")
  if (ending && !ending.pending) {
    const s = STATUS[ending.status]
    return (
      <Note tone={ending.status === "expiring" ? "wait" : "err"} art={s.art} className="mt-5" title={ending.status === "expiring" ? "Your proof ends soon" : ending.status === "expired" ? "Your proof ran out" : ending.status === "other-name" ? `Your wallet signed for ${ending.reason.replace(/^signed for /, "")}` : "Your proof doesn't check out"} action={<Btn size="sm" tone="green" onClick={() => onRenew(ending)}><Art e="✍️" size={18} /> {ending.status === "other-name" ? "Sign for this name" : "Sign again"}</Btn>}>
        {chainLook(ending.chainId).title}{ending.expiresAt ? ` · ${ending.status === "expired" ? "ended" : "until"} ${niceDate(ending.expiresAt)}` : ""}
      </Note>
    )
  }
  if (proven.length > 0 || staged.length > 0) {
    const list = proven.length > 0 ? proven : staged
    return (
      <div className="mt-5 flex items-center gap-3 rounded-[24px] bg-ok-bg p-4">
        <Art e={proven.length > 0 ? "🏅" : "✍️"} size={44} className="shrink-0 animate-floaty" />
        <div className="min-w-0 flex-1">
          <div className="t-h3">{proven.length > 0 ? "Your wallet is proven here" : "Your wallet signed"}</div>
          <div className="t-small mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 !text-ink/70">
            {list.map((r) => (
              <span key={r.chainId} className="inline-flex items-center gap-1"><Art e={chainLook(r.chainId).art} size={14} />{chainLook(r.chainId).title}</span>
            ))}
          </div>
          {proven.length === 0 ? <div className="t-small mt-0.5 !text-ink/70">Waiting for the owner to publish</div> : null}
        </div>
        {rows.length < ACCOUNT_CHAINS.length ? <Btn size="sm" tone="white" onClick={onProve}>Add a chain</Btn> : null}
      </div>
    )
  }
  return (
    <>
      <Hero className="mt-5" art="🤝" title="Prove My Wallet" sub={`Sign to show it belongs to ${m.name}`} onClick={onProve} />
      <p className="t-small mt-2.5 flex items-center justify-center gap-1.5 text-center">
        <Art e="🚀" size={16} /> {m.can.accounts.allowed ? "Sign, then publish it in one transaction." : "Your wallet signs, then the owner publishes it."}
      </p>
    </>
  )
}

/** Short answers to what people ask. */
function Faq() {
  const m = useName()
  const items: { art: string; q: string; a: React.ReactNode }[] = [
    {
      art: "💸",
      q: "Can I send money to these wallets?",
      a: (
        <div className="grid gap-3">
          <p>No. Use the payment addresses on the profile. A wallet here only says it belongs to {m.name}.</p>
          <div><Btn size="sm" tone="white" to={`/${m.name}/profile`}>See the profile</Btn></div>
        </div>
      ),
    },
    {
      art: "🎨",
      q: "What do the colours mean?",
      a: (
        <ul className="grid gap-2.5">
          {LEGEND.map((s) => (
            <li key={s} className="flex items-start gap-2.5">
              <Chip tone={STATUS[s].tone} className="mt-px shrink-0"><Art e={STATUS[s].art} size={14} /> {STATUS[s].chip}</Chip>
              <span>{STATUS[s].line}</span>
            </li>
          ))}
        </ul>
      ),
    },
    { art: "✍️", q: "Who can add a wallet?", a: <p>Any wallet can sign for {m.name}. Only the owner can publish it.</p> },
    { art: "⏳", q: "Can I take a signature back?", a: <p>Not before it ends. The owner can remove the wallet from the list at any time.</p> },
    ...(m.data?.resolver && m.data.supportsData
      ? [{ art: "🗄️", q: "Where is this kept?", a: <p>On the name's resolver, <Addr value={m.data.resolver} explorer={m.explorer} />.</p> }]
      : []),
    ...(m.hasLinks
      ? [{ art: "🔗", q: "Do wallets travel with a shared profile?", a: <p>They show on every name using the profile, but each signature names one name and only counts there.</p> }]
      : []),
  ]
  return (
    <Shelf title="Good to Know" art="💡">
      <Rows>
        {items.map((it) => (
          <Row key={it.q} lead={<Art e={it.art} size={30} />} title={<span className="!text-[16px]">{it.q}</span>} more={<div className="t-body !text-ink">{it.a}</div>} />
        ))}
      </Rows>
    </Shelf>
  )
}
