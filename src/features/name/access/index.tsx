import * as React from "react"
import { Link } from "react-router-dom"
import { useEnsName } from "wagmi"
import type { Address } from "viem"
import { cn } from "cn"
import { Addr, Art, Avatar, Btn, Chip, Danger, Empty, Faq, Hero, HeroSkel, Note, Screen, Sheet, Shelf, Skel, TopBar } from "@/kit"
import { sfx } from "@/game"
import { useHcaOwners } from "@/hooks/useHcaOwners"
import { hasBigName } from "@/lib/ens/bigname"
import { type AccessChange, type Power, ROLE, adminOf, powersFromBigName } from "@/lib/ens/roles"
import { shortName, sameAddr, shortAddr } from "@/lib/format"
import { EditNote } from "../EditNote"
import { chainName } from "../profile/site"
import { PublishDock } from "../PublishDock"
import { useName } from "../model"
import { GiveKey } from "./GiveKey"
import { Bubble, CYCLE, Motion } from "./parts"
import { HCA_WARNING, POWERS, type Scope, powerInfo, useScopes } from "./powers"

/** One key a wallet holds: what it opens (one resource) and the powers on it. */
export type HeldKey = { resource: string; scope: Scope; powers: Power[]; admin: Power[]; bits: bigint }
/** A wallet with one or more keys to the resolver. */
export type Holder = { address: Address; keys: HeldKey[] }

/**
 * Who Can Edit: every wallet holding a key (a role) on the name's ENSv2 resolver, what each key opens
 * in plain words, giving a new key and taking one back. Keys belong to the resolver, so they open
 * every name it serves. Changes are staged and published from the dock.
 */
export default function WhoCanEdit() {
  const m = useName()
  const [giving, setGiving] = React.useState(false)
  const [taking, setTaking] = React.useState<{ holder: Holder; key: HeldKey; hcaOwner?: Address } | null>(null)
  const scopeOf = useScopes(m.recordsChainId, m.stagedTextKeys)
  const rows = m.resolverRoles.data
  const indexed = hasBigName(m.recordsChainId) && rows !== null
  // the heading also names the other names a key works on: the page waits for them too, so it
  // fills in once instead of growing after the keys show
  const loading = m.record.isLoading || (m.hasRoles && m.resolverRoles.isLoading) || (m.hasLinks && m.links.isLoading)

  const holders: Holder[] = React.useMemo(() => {
    const by = new Map<string, Holder>()
    for (const r of rows ?? []) {
      if (r.powers.length === 0) continue
      const { powers, admin } = powersFromBigName(r.powers)
      let bits = 0n
      for (const p of powers) bits |= ROLE[p]
      for (const p of admin) bits |= adminOf(ROLE[p])
      const k = r.address.toLowerCase()
      const h = by.get(k) ?? { address: r.address, keys: [] }
      h.keys.push({ resource: r.resource, scope: scopeOf(r.resource), powers, admin, bits })
      by.set(k, h)
    }
    for (const h of by.values()) h.keys.sort((a, b) => (a.scope.root ? -1 : b.scope.root ? 1 : a.scope.label.localeCompare(b.scope.label)))
    return [...by.values()]
  }, [rows, scopeOf])
  const hca = useHcaOwners(holders.map((h) => h.address))
  const sorted = React.useMemo(() => {
    const rank = (h: Holder) => (sameAddr(h.address, m.address) ? 0 : hca.data?.[h.address.toLowerCase()] ? 1 : 2)
    return [...holders].sort((a, b) => rank(a) - rank(b))
  }, [holders, hca.data, m.address])

  const staged = m.drafts.access
  const newKeys = staged.filter((c) => !c.revoke)
  const revoking = (h: Holder, k: HeldKey) => staged.some((s) => s.revoke && sameAddr(s.account, h.address) && s.resource === k.resource)
  const namesHere = (m.links.data?.rows ?? []).filter((r) => !r.isDefault).map((r) => r.name)

  const stageRevoke = () => {
    if (!taking) return
    const { holder, key, hcaOwner } = taking
    m.drafts.addAccess({ account: holder.address, resource: key.resource, roleBitmap: key.bits.toString(), revoke: true, scope: `${key.scope.label} · everything it can do`, warn: hcaOwner ? HCA_WARNING : undefined })
    sfx.pop()
    setTaking(null)
  }

  if (!m.record.isLoading && !m.hasRoles) {
    return (
      <Screen>
        <TopBar title="Who Can Edit" art="🔑" sub={m.name} back={`/${m.name}`} />
        <div className="col">
          <Empty mood="think" title="No keys to share here" body={`${m.name} doesn't hand out keys. Only the owner${m.owner.data?.manager ? " or manager" : ""} can edit.`} action={<Btn to={`/${m.name}`}>Open {m.name}</Btn>} />
        </div>
      </Screen>
    )
  }

  return (
    <Screen>
      <Motion />
      <TopBar title="Who Can Edit" art="🔑" sub={m.name} back={`/${m.name}`} />
      <div className="col">
        {/* the key ring */}
        <section className="card-tint relative mt-1 overflow-hidden p-5 sm:p-6" style={{ "--c": "var(--ice)" } as React.CSSProperties}>
          <span aria-hidden className="pointer-events-none absolute -top-16 -right-14 size-48 rounded-full bg-white/35" />
          <span aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 size-40 rounded-full bg-white/30" />
          <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <KeyRing count={loading ? 0 : holders.reduce((n, h) => n + h.keys.length, 0) + newKeys.length} />
            <div className="min-w-0 flex-1">
              {loading ? (
                <>
                  <Skel className="mx-auto h-8 w-52 sm:mx-0" />
                  <Skel className="mx-auto mt-3 h-4 w-64 sm:mx-0" />
                </>
              ) : (
                <>
                  <h2 className="t-title">{indexed ? `${sorted.length} ${sorted.length === 1 ? "wallet" : "wallets"} can edit` : "Keys to this name"}</h2>
                  <p className="t-body mt-1.5 !text-ink/75">
                    {namesHere.length > 1 ? `A key works on all ${namesHere.length} of these\u00a0names.` : "A key works on every name that shares these\u00a0settings."}
                  </p>
                  {namesHere.length > 1 ? (
                    <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                      {namesHere.slice(0, 6).map((n) =>
                        n === m.name ? (
                          <span key={n} className="chip white !gap-1.5 !bg-primary !py-1 !pl-1 !text-white">
                            <Avatar name={n} size={22} />
                            {shortName(n, 20)}
                          </span>
                        ) : (
                          <Link key={n} to={`/${n}`} className="chip white press !gap-1.5 !py-1 !pl-1">
                            <Avatar name={n} size={22} />
                            {shortName(n, 20)}
                          </Link>
                        )
                      )}
                      {namesHere.length > 6 ? <span className="chip white">+{namesHere.length - 6} more</span> : null}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </section>

        {/* until the keys and the wallet's rights are known, hold the button's place */}
        {m.isConnected && (loading || m.checkingAdmin || m.editBlock?.kind === "checking") ? (
          <HeroSkel className="mt-4" />
        ) : m.canAdmin ? (
          <Hero className="mt-4" art="🎁" title="Give a Key" sub="Let another wallet edit" onClick={() => setGiving(true)} />
        ) : m.editBlock ? (
          <EditNote className="mt-4" />
        ) : !loading && m.isConnected && !m.checkingAdmin ? (
          <Note className="mt-4" art="👀" title="You can look, not change">Only a wallet that can give keys can change this.</Note>
        ) : null}

        {m.resolverRoles.isError ? (
          <Note className="mt-4" tone="err" title="Couldn't read the keys" action={<Btn size="sm" tone="white" onClick={() => m.resolverRoles.refetch()}>Try again</Btn>} />
        ) : null}

        <Shelf title="Key Holders" art="🗝️">
          {loading ? (
            <div className="grid gap-3">
              {[0, 1].map((i) => (
                <div key={i} className="card flex items-center gap-4 p-4">
                  <Skel className="!rounded-full" style={{ width: 60, height: 60 }} />
                  <div className="flex-1">
                    <Skel className="h-5 w-40" />
                    <Skel className="mt-2 h-4 w-56" />
                  </div>
                </div>
              ))}
            </div>
          ) : !indexed ? (
            <Note art="🔭" title="Can't list keys on this network">Giving and taking back keys still works.</Note>
          ) : (
            <div className="stagger grid gap-3">
              {newKeys.map((c) => (
                <NewKey key={`${c.account}:${c.resource}`} c={c} onDiscard={() => m.drafts.dropAccess(c)} />
              ))}
              {sorted.map((h, i) => (
                <HolderCard
                  key={h.address}
                  h={h}
                  tint={CYCLE[i % CYCLE.length]}
                  you={sameAddr(h.address, m.address)}
                  hcaOwner={hca.data?.[h.address.toLowerCase()]}
                  you2={m.address}
                  canAdmin={m.canAdmin}
                  revoking={(k) => revoking(h, k)}
                  onTake={(k, hcaOwner) => setTaking({ holder: h, key: k, hcaOwner })}
                  onUndo={(k) => {
                    const c = staged.find((s) => s.revoke && sameAddr(s.account, h.address) && s.resource === k.resource)
                    if (c) m.drafts.dropAccess(c)
                  }}
                />
              ))}
              {sorted.length === 0 && newKeys.length === 0 ? (
                <div className="card">
                  <Empty mood="think" title="No one holds a key yet" body={m.canAdmin ? "Give one to a wallet you trust." : undefined} />
                </div>
              ) : null}
            </div>
          )}
        </Shelf>

        <PublishDock group="access" />

        <Faq
          items={[
            { art: "🏘️", q: "Does a key work on my other names?", a: <>Yes, on every name that shares these settings{namesHere.length > 1 ? `: ${namesHere.join(", ")}` : ""}.</> },
            ...(sorted.some((h) => hca.data?.[h.address.toLowerCase()])
              ? [{ art: "📱", q: "What is the ENS App key?", a: "An account the ENS App uses to edit these names. Its card shows whose it is. Take its key back and the ENS App can't edit them." }]
              : []),
            ...(m.data?.resolver ? [{ art: "🗄️", q: "Where are keys kept?", a: <>In the contract that holds {m.name}'s records, <Addr value={m.data.resolver} explorer={m.explorer} />, on {chainName(m.recordsChain.label)}.</> }] : []),
          ]}
        />
      </div>

      <GiveKey open={giving} onOpenChange={setGiving} holders={holders} />

      <Sheet open={!!taking} onOpenChange={(o) => !o && setTaking(null)} title="Take the Key Back?" art="🔑">
        {taking ? (
          <div className="grid gap-4 pb-4">
            <div className="flex items-center gap-3 rounded-[22px] bg-paper p-3">
              <Bubble art={taking.hcaOwner ? "📱" : "🔑"} tint="rose" size={52} />
              <div className="min-w-0 flex-1">
                <div className="t-h3">{taking.hcaOwner ? "ENS App" : <HolderName address={taking.holder.address} />}</div>
                <div className="t-small">{taking.key.scope.label}</div>
              </div>
            </div>
            <p className="t-body !text-ink">
              It can no longer change {taking.key.scope.short} on any name that shares these{"\u00a0"}settings.{taking.holder.keys.length > 1 ? " Its other keys stay." : ""}
            </p>
            {taking.hcaOwner ? <Danger title={HCA_WARNING}>The ENS App made this account for <HolderName address={taking.hcaOwner} />.</Danger> : null}
            <div className="grid grid-cols-2 gap-3">
              <Btn tone="white" onClick={() => setTaking(null)}>Keep it</Btn>
              <Btn tone="danger" onClick={stageRevoke}>Take it back</Btn>
            </div>
            <p className="t-small text-center">Nothing changes until you publish.</p>
          </div>
        ) : null}
      </Sheet>
    </Screen>
  )
}

/** Keys hanging off a ring, one per key holder (up to five), gently swinging. */
function KeyRing({ count }: { count: number }) {
  const n = Math.max(1, Math.min(count, 5))
  const spread = n === 1 ? [0] : Array.from({ length: n }, (_, i) => -34 + (68 / (n - 1)) * i)
  return (
    <div aria-hidden className="relative -mb-2 h-[124px] w-[160px] shrink-0">
      <span className="absolute top-0 left-1/2 size-[64px] -translate-x-1/2 rounded-full border-[8px] border-white shadow-[0_4px_0_rgba(42,37,80,.08),inset_0_3px_0_rgba(42,37,80,.06)]" />
      {spread.map((deg, i) => (
        <span
          key={i}
          className="acc-swing absolute top-[50px] left-1/2 -ml-[30px] flex h-[96px] w-[60px] origin-top justify-center animate-[acc-swing_3.2s_ease-in-out_infinite]"
          style={{ "--rot": `${deg}deg`, transform: `rotate(${deg}deg)`, animationDelay: `${i * -0.7}s` } as React.CSSProperties}
        >
          <Art e="🔑" size={60} className="-mt-1 -rotate-45 drop-shadow-[0_3px_2px_rgba(42,37,80,.18)]" />
        </span>
      ))}
    </div>
  )
}

/** The wallet's primary ENS name when it has one, else its short address. */
function HolderName({ address }: { address: Address }) {
  const ens = useEnsName({ address, chainId: 1, query: { staleTime: 5 * 60_000 } })
  return <>{ens.data ?? shortAddr(address, 4)}</>
}

/** The powers on one key as picture chips; long lists fold behind "+N more". */
function PowerChips({ powers, admin }: { powers: Power[]; admin: Power[] }) {
  const [all, setAll] = React.useState(false)
  const list = POWERS.filter((x) => powers.includes(x.p))
  const shown = all || list.length <= 4 ? list : list.slice(0, 3)
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((x) => (
        <span key={x.p} className="chip !gap-1 !bg-paper !py-1 !pl-1.5" title={admin.includes(x.p) ? "may change it and give this key to others" : "may change it"}>
          <Art e={x.art} size={18} />
          {x.name}
          {admin.includes(x.p) ? <Art e="👑" size={15} label="can give this key to others" /> : null}
        </span>
      ))}
      {shown.length < list.length ? (
        <button type="button" className="chip press !bg-lilac !text-primary-d" onClick={() => setAll(true)}>+{list.length - shown.length} more</button>
      ) : null}
    </div>
  )
}

/** One key holder: who it is, each key it holds in plain words, and taking a key back. */
function HolderCard({ h, tint, you, hcaOwner, you2, canAdmin, revoking, onTake, onUndo }: { h: Holder; tint: (typeof CYCLE)[number]; you: boolean; hcaOwner?: Address; you2?: Address; canAdmin: boolean; revoking: (k: HeldKey) => boolean; onTake: (k: HeldKey, hcaOwner?: Address) => void; onUndo: (k: HeldKey) => void }) {
  const ens = useEnsName({ address: h.address, chainId: 1, query: { staleTime: 5 * 60_000 } })
  const ownerName = useEnsName({ address: hcaOwner, chainId: 1, query: { enabled: !!hcaOwner, staleTime: 5 * 60_000 } })
  const master = h.keys.some((k) => k.scope.root && k.powers.length === POWERS.length && k.admin.length === POWERS.length)
  const allGoing = h.keys.every(revoking)
  return (
    <article className={cn("card overflow-hidden transition-opacity", allGoing && "opacity-95")}>
      <div className="flex items-center gap-3.5 p-4 pb-3">
        <Bubble
          art={allGoing ? "🔓" : master ? "🗝️" : "🔑"}
          tint={allGoing ? "sand" : tint}
          size={60}
          artClassName={allGoing ? "grayscale" : undefined}
          badge={hcaOwner ? <Art e="📱" size={22} label="ENS App" /> : ens.data ? <Avatar name={ens.data} size={24} /> : null}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="t-h3 break-all">{hcaOwner ? "ENS App" : (ens.data ?? shortAddr(h.address, 4))}</span>
            {you ? <Chip tone="info">You</Chip> : null}
          </div>
          <div className="t-small mt-0.5">
            {hcaOwner ? (
              sameAddr(hcaOwner, you2) ? "Your ENS App account" : `${ownerName.data ?? shortAddr(hcaOwner, 4)}'s ENS App account`
            ) : master ? (
              "Can change everything"
            ) : (
              `${h.keys.some((k) => k.admin.length > 0) ? "Can change and give keys" : "Can change, can't give keys"}${h.keys.length > 1 ? ` · ${h.keys.length} keys` : ""}`
            )}
          </div>
          <Addr value={h.address} className="t-small !text-faint" />
        </div>
      </div>
      <div className="grid gap-2 px-4 pb-4">
        {h.keys.map((k) => {
          const going = revoking(k)
          const adminOnly = k.admin.filter((p) => !k.powers.includes(p))
          return (
            <div key={k.resource} className={cn("rounded-[20px] p-3", going ? "bg-err-bg" : "bg-[color-mix(in_srgb,var(--paper)_70%,#fff)]")}>
              <div className="mb-2 flex items-center gap-2">
                <Art e={going ? "🔓" : k.scope.root ? "🗃️" : "🏷️"} size={20} />
                <span className={cn("flex-1 text-[15px] font-semibold", going && "text-err")}>{going ? "Taken back when you publish" : k.scope.label}</span>
                {going ? <Btn size="sm" tone="white" onClick={() => onUndo(k)}>Undo</Btn> : null}
              </div>
              <div className={cn(going && "opacity-50")}>
                <PowerChips powers={k.powers} admin={k.admin} />
                {k.admin.length > 0 ? (
                  <p className="t-small mt-2 flex items-start gap-1.5">
                    <Art e="👑" size={16} className="mt-px" />
                    <span>
                      {adminOnly.length > 0
                        ? `Can give and take back keys for ${k.admin.map((p) => powerInfo(p).name.toLowerCase()).join(", ")}`
                        : k.admin.length === k.powers.length
                          ? "Can give and take back these\u00a0keys"
                          : "Can give and take back the 👑\u00a0ones"}
                    </span>
                  </p>
                ) : null}
              </div>
              {going && hcaOwner ? <Danger className="mt-3" title={HCA_WARNING} /> : null}
              {canAdmin && !you && !going ? (
                <div className="mt-3 flex justify-end">
                  <Btn size="sm" tone="soft-danger" onClick={() => onTake(k, hcaOwner)}>
                    <Art e="🔑" size={18} /> Take key back
                  </Btn>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </article>
  )
}

/** A key staged to be given: shown in the ring with a sparkle until it's published. */
function NewKey({ c, onDiscard }: { c: AccessChange; onDiscard: () => void }) {
  return (
    <article className="card animate-popin overflow-hidden ring-4 ring-mint">
      <div className="flex items-center gap-3.5 p-4">
        <Bubble art="🔑" tint="mint" size={60} badge={<Art e="✨" size={20} />} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="t-h3"><HolderName address={c.account} /></span>
            <Chip tone="ok">New key</Chip>
          </div>
          <div className="t-small mt-0.5">{c.scope}</div>
          <div className="t-tiny mt-0.5">Given when you publish</div>
        </div>
        <Btn size="sm" tone="white" onClick={onDiscard}>Undo</Btn>
      </div>
    </article>
  )
}
