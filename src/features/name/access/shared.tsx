import { shortName } from "@/lib/format"
import * as React from "react"
import { Link } from "react-router-dom"
import { cn } from "cn"
import { Addr, Art, Avatar, Btn, Chip, Empty, Faq, Hero, HeroSkel, Note, Screen, Shelf, Skel, TopBar } from "@/kit"
import { sfx } from "@/game"
import { type LinkChange, ROOT_NAME, type ResolverLink } from "@/lib/ens/links"
import { EditNote } from "../EditNote"
import { chainName } from "../profile/site"
import { SHARED_WALLETS_FAQ } from "./faq"
import { PublishDock } from "../PublishDock"
import { useName } from "../model"
import { ShareSheet } from "./ShareSheet"

/** What a name actually reads: its own card, else the default card ("0" when neither). */
const effectiveRecord = (row: ResolverLink | undefined, defaultId: string) => (row && row.recordId !== "0" ? row.recordId : defaultId)

/**
 * Shared Profile: on ENSv2 several names can show one profile card. This shows the team of names
 * holding this name's card, whether it is the resolver's default card, the other names on the
 * resolver, and stages joining, leaving and default changes. Wallet proofs stay per name.
 */
export default function SharedProfile() {
  const m = useName()
  const [sheet, setSheet] = React.useState<{ open: boolean; other: string }>({ open: false, other: "" })
  const rows = m.links.data?.rows
  const loading = m.record.isLoading || (m.hasLinks && m.links.isLoading)
  const list = rows ?? []
  const defaultId = m.defaultRecordId
  const myId = m.myRecordId
  const me = list.find((r) => !r.isDefault && r.name === m.name)
  const names = list.filter((r) => !r.isDefault)
  const team = myId === "0" ? [] : names.filter((r) => effectiveRecord(r, defaultId) === myId).sort((a, b) => (a.name === m.name ? -1 : b.name === m.name ? 1 : a.name.localeCompare(b.name)))
  const others = team.filter((r) => r.name !== m.name).length
  const isDefault = defaultId !== "0" && defaultId === myId
  const viaDefault = !me || me.recordId === "0"
  const defaultOwners = names.filter((r) => r.recordId !== "0" && r.recordId === defaultId).map((r) => r.name)
  const staged = m.drafts.links
  const stagedFor = (source: string) => staged.find((s) => s.sourceName === source)
  const joining = staged.filter((s) => s.sourceName !== ROOT_NAME && s.sourceName !== m.name && s.recordId === myId && myId !== "0" && !team.some((t) => t.name === s.sourceName))
  const outside = names.filter((r) => r.name !== m.name && effectiveRecord(r, defaultId) !== myId && !joining.some((j) => j.sourceName === r.name))
  const foreign = m.onChain.filter((a) => a.check.status === "other-name")
  const canLink = m.canLink
  const stage = (c: LinkChange) => {
    m.drafts.addLink(c)
    sfx.pop()
  }
  const openShare = (other = "") => setSheet({ open: true, other })

  if (!m.record.isLoading && !m.hasLinks) {
    return (
      <Screen>
        <TopBar title="Shared Profile" art="🧩" sub={m.name} back={`/${m.name}`} />
        <div className="col">
          <Empty mood="think" title="Can't share here" body={`${m.name} can't share a profile with other names.`} action={<Btn to={`/${m.name}`}>Open {m.name}</Btn>} />
        </div>
      </Screen>
    )
  }

  const headline = myId === "0" ? `${m.name} has no profile yet` : others === 0 ? `Only ${m.name} uses this profile` : `${others + 1} names share one profile`

  return (
    <Screen>
      <TopBar title="Shared Profile" art="🧩" sub={m.name} back={`/${m.name}`} />
      <div className="col">
        {/* the names holding one profile */}
        <section className="card-tint relative mt-1 overflow-hidden p-5 text-center sm:p-6" style={{ "--c": "var(--aqua)" } as React.CSSProperties}>
          <span aria-hidden className="pointer-events-none absolute -top-16 -left-12 size-44 rounded-full bg-white/35" />
          <span aria-hidden className="pointer-events-none absolute -right-10 -bottom-20 size-44 rounded-full bg-white/30" />
          {loading ? (
            <div className="relative flex flex-col items-center gap-3 py-2">
              <Skel className="!rounded-inner" style={{ width: 200, height: 120 }} />
              <Skel className="h-7 w-56" />
            </div>
          ) : (
            <div className="relative flex flex-col items-center">
              <TeamCard names={team.map((t) => t.name)} me={m.name} avatar={m.profile.data?.avatarUrl} empty={myId === "0"} />
              <h2 className="t-title mt-8 break-words">{headline}</h2>
              {others > 0 || canLink ? (
                <p className="t-body mt-1.5 max-w-[40ch] !text-ink/75">
                  {myId === "0"
                    ? "Write a profile first, or show another name's profile."
                    : others === 0
                      ? "Link another name to show the same profile."
                      : "Edit it from any of them."}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {myId !== "0" ? <Chip tone="white">Profile #{myId}</Chip> : null}
                {isDefault ? <Chip tone="white"><Art e="🏠" size={16} /> Default profile</Chip> : null}
                {myId !== "0" && viaDefault ? <Chip tone="white"><Art e="🏠" size={16} /> {shortName(m.name, 18)} uses the default</Chip> : null}
              </div>
            </div>
          )}
        </section>

        {/* until the links and the wallet's rights are known, hold the button's place */}
        {m.isConnected && (loading || m.checkingLink || m.editBlock?.kind === "checking") ? (
          <HeroSkel className="mt-4" />
        ) : canLink ? (
          <Hero className="mt-4" art="🧩" title={myId === "0" ? "Use Another Profile" : "Share the Profile"} sub={myId === "0" ? `Show another name's profile on ${m.name}` : "Link it with another name"} onClick={() => openShare()} />
        ) : m.editBlock ? (
          <EditNote className="mt-4" />
        ) : !loading && m.isConnected && !m.checkingLink ? (
          <Note className="mt-4" art="👀" title="You can look, not change">Only a wallet with the shared profile key can link names.</Note>
        ) : null}

        {m.links.isError ? (
          <Note className="mt-4" tone="err" title="Couldn't read the links" action={<Btn size="sm" tone="white" onClick={() => m.links.refetch()}>Try again</Btn>}>
            {chainName(m.recordsChain.label)} didn't answer.
          </Note>
        ) : null}

        {/* the names sharing it */}
        {myId !== "0" || loading ? (
          <Shelf title="Names Sharing It" art="👥">
            {loading ? (
              <div className="rows">
                {[0, 1].map((i) => (
                  <div key={i} className="row">
                    <Skel className="!rounded-full" style={{ width: 48, height: 48 }} />
                    <Skel className="h-5 w-40" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rows stagger">
                {team.map((r) => (
                  <Member key={r.node} r={r} isMe={r.name === m.name} pending={stagedFor(r.name)} canLink={canLink} othersCount={others}
                    onLeave={() => stage({ sourceName: m.name, recordId: "0", scope: defaultId !== "0" && !isDefault ? `${m.name} leaves this profile · shows the default` : `${m.name} leaves this profile · starts blank` })}
                    onDetach={() => stage({ sourceName: r.name, recordId: "0", scope: defaultId !== "0" && !isDefault ? `${r.name} stops using ${m.name}'s profile · shows the default` : `${r.name} stops using ${m.name}'s profile · starts blank` })}
                    onDiscard={(c) => m.drafts.dropLink(c)}
                  />
                ))}
                {joining.map((s) => (
                  <div key={s.sourceName} className="row animate-popin !bg-ok-bg/60">
                    <Avatar name={s.sourceName} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="t-h3 block break-all">{s.sourceName}</span>
                      <span className="t-small block">Joins when you publish</span>
                    </span>
                    <Btn size="sm" tone="white" onClick={() => m.drafts.dropLink(s)}>Undo</Btn>
                  </div>
                ))}
              </div>
            )}
          </Shelf>
        ) : null}

        {/* the default profile */}
        {!loading ? (
          <Shelf title="Default Profile" art="🏠">
            <div className={cn("card p-4", stagedFor(ROOT_NAME) && "ring-4 ring-butter")}>
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-butter"><Art e="🏠" size={28} /></span>
                <div className="min-w-0 flex-1">
                  <div className="t-h3">
                    {defaultId === "0" ? "No default profile" : isDefault ? `${m.name}'s profile is the default` : defaultOwners.length ? `${defaultOwners[0]}'s profile is the default` : `Profile #${defaultId} is the default`}
                  </div>
                  <div className="t-small mt-0.5">Names without their own profile show it.</div>
                </div>
              </div>
              {stagedFor(ROOT_NAME) ? (
                <div className="mt-3 flex items-center gap-2 rounded-inner bg-butter/60 p-3 text-sub font-semibold">
                  <Art e="📝" size={22} />
                  <span className="flex-1">{stagedFor(ROOT_NAME)!.scope} (on publish)</span>
                  <Btn size="sm" tone="white" onClick={() => m.drafts.dropLink(stagedFor(ROOT_NAME)!)}>Undo</Btn>
                </div>
              ) : canLink && myId !== "0" ? (
                <div className="mt-3 flex justify-end">
                  {isDefault ? (
                    <Btn size="sm" tone="white" onClick={() => stage({ sourceName: ROOT_NAME, recordId: "0", scope: "No default profile" })}>Clear the default</Btn>
                  ) : (
                    <Btn size="sm" tone="butter" onClick={() => stage({ sourceName: ROOT_NAME, recordId: myId, scope: `Names without a profile show ${m.name}'s` })}>Make this the default</Btn>
                  )}
                </div>
              ) : null}
            </div>
          </Shelf>
        ) : null}

        {/* the neighbours */}
        {!loading && outside.length > 0 ? (
          <Shelf title="Other Names" art="🏘️">
            <div className="flex flex-wrap gap-2">
              {outside.map((r) => {
                const own = r.recordId !== "0"
                const body = (
                  <>
                    <Avatar name={r.name} size={30} />
                    <span className="min-w-0">
                      <span className="block truncate text-sub font-semibold leading-tight">{r.name}</span>
                      <span className="block text-caption leading-tight text-soft">{own ? `Profile #${r.recordId}` : defaultId !== "0" ? "Shows the default" : "No profile"}</span>
                    </span>
                  </>
                )
                return canLink ? (
                  <button key={r.node} type="button" onClick={() => openShare(r.name)} className="press flex max-w-full items-center gap-2 rounded-full bg-white py-1.5 pr-4 pl-1.5 text-left shadow-[var(--shadow)]">
                    {body}
                    <Art e="🧩" size={18} className="ml-1 shrink-0" />
                  </button>
                ) : (
                  <Link key={r.node} to={`/${r.name}`} className="press flex max-w-full items-center gap-2 rounded-full bg-white py-1.5 pr-4 pl-1.5 shadow-[var(--shadow)]">{body}</Link>
                )
              })}
            </div>
            <p className="t-small mt-2.5 px-1">{canLink ? "They use the same resolver. Tap one to share this profile with it." : "They use the same resolver, but not this profile."}</p>
          </Shelf>
        ) : null}

        {!loading && m.links.data && !m.links.data.indexed ? <Note className="mt-4" art="🔭" title="Can't list the other names">Linking still works.</Note> : null}

        {/* wallet proofs are per name */}
        {!loading && foreign.length > 0 ? (
          <Shelf title="Signed for Another Name" art="✍️">
            <div className="card p-4">
              <p className="text-sub leading-snug">These wallets show here, but only count for the name they signed for.</p>
              {foreign.length > 0 ? (
                <ul className="mt-3 grid gap-2">
                  {foreign.map((a) => (
                    <li key={`${a.chainId}:${a.account}`} className="flex flex-wrap items-center gap-2 rounded-inner bg-wait-bg px-3 py-2 text-sub">
                      <Art e="🤝" size={22} />
                      <Addr value={a.account} explorer={m.explorer} />
                      <span className="font-semibold text-wait">{a.check.reason ? `${a.check.reason[0].toUpperCase()}${a.check.reason.slice(1)}` : "Signed for another name"}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Shelf>
        ) : null}

        <PublishDock group="links" />

        <Faq
          items={[
            { art: "👋", q: "What happens to the profile a name leaves?", a: "It stays saved. The name then shows the default profile, or nothing." },
            SHARED_WALLETS_FAQ,
            { art: "🔑", q: "Who can link names?", a: <>A wallet with the shared profile key.{m.hasRoles ? <> See <Link className="font-semibold text-primary" to={`/${m.name}/access`}>Who Can Edit</Link>.</> : null}</> },
          ]}
        />
      </div>

      {m.data?.resolver ? <ShareSheet open={sheet.open} initial={sheet.other} onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))} /> : null}
    </Screen>
  )
}

/** The profile card in the middle with the names holding it gathered around, like a puzzle. */
function TeamCard({ names, me, avatar, empty }: { names: string[]; me: string; avatar?: string | null; empty: boolean }) {
  const shown = names.slice(0, 5)
  return (
    <div className="relative flex items-center justify-center">
      <div className={cn("relative z-[1] flex h-[118px] w-[190px] -rotate-3 flex-col items-center justify-center gap-1.5 rounded-box bg-white shadow-[0_6px_0_rgba(42,37,80,.06),0_14px_30px_rgba(42,37,80,.14)]", empty && "border-[3px] border-dashed border-faint/50 !bg-white/60 shadow-none")}>
        {empty ? (
          <Art e="🧩" size={52} className="animate-floaty opacity-70" />
        ) : (
          <>
            <Avatar src={avatar ?? undefined} name={me} size={52} />
            <span className="h-2 w-24 rounded-full bg-sand" />
            <span className="h-2 w-16 rounded-full bg-sand" />
          </>
        )}
      </div>
      {!empty && shown.length > 0 ? (
        <div className="absolute -bottom-4 left-1/2 z-[2] flex -translate-x-1/2 items-center">
          {shown.map((n, i) => (
            <span key={n} className={cn("animate-popin", i > 0 && "-ml-2.5")} style={{ animationDelay: `${120 + i * 70}ms` }} title={n}>
              <Avatar name={n} size={36} className={cn(n === me && "outline-3 outline-primary")} />
            </span>
          ))}
          {names.length > 5 ? <span className="-ml-2.5 grid size-9 place-items-center rounded-full bg-primary text-footnote font-bold text-white ring-4 ring-white">+{names.length - 5}</span> : null}
        </div>
      ) : null}
    </div>
  )
}

/** One name on the team: who it is, how it gets the card, and leaving or unlinking it. */
function Member({ r, isMe, pending, canLink, othersCount, onLeave, onDetach, onDiscard }: { r: ResolverLink; isMe: boolean; pending?: LinkChange; canLink: boolean; othersCount: number; onLeave: () => void; onDetach: () => void; onDiscard: (c: LinkChange) => void }) {
  const viaDefault = r.recordId === "0"
  return (
    <div className={cn("row", pending && "!bg-err-bg/50")}>
      <Avatar name={r.name} size={48} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          {isMe ? <span className="t-h3 break-all">{r.name}</span> : <Link to={`/${r.name}`} className="t-h3 break-all hover:text-primary">{r.name}</Link>}
          {isMe ? <Chip tone="info">This name</Chip> : null}
        </span>
        {pending || viaDefault ? <span className="t-small mt-0.5 block">{pending ? `${pending.recordId === "0" ? "Leaves" : "Switches profiles"} when you publish` : "Shows the default profile"}</span> : null}
      </span>
      {pending ? (
        <Btn size="sm" tone="white" onClick={() => onDiscard(pending)}>Undo</Btn>
      ) : canLink && !viaDefault && (!isMe || othersCount > 0) ? (
        <Btn size="sm" tone="soft-danger" onClick={isMe ? onLeave : onDetach}>Unlink</Btn>
      ) : null}
    </div>
  )
}
