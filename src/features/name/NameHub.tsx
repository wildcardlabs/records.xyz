import { useConnection } from "wagmi"
import { Art, Avatar, Btn, Chip, Empty, Hero, Mascot, NameText, Rail, Screen, Shelf, Skel, Tile, TopBar, ShareButton, HScroll } from "@/kit"
import { daysUntil, fmtDate, shortName } from "@/lib/format"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { hasBigName } from "@/lib/ens/bigname"
import { useName } from "./model"
import { useQuests } from "./quests"
import { CONTENTHASH_ID, isRedirect } from "@/lib/ens/redirect"
import { Link } from "react-router-dom"
import { cn } from "cn"

/** A `theme` record is only used when it is a plain colour. */
const themeColour = (t: string | null | undefined) => (t && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i.test(t.trim()) ? t.trim() : null)

/** The name's home: who it is at a glance, the one thing to do next, and a tile per mini app. */
export default function NameHub() {
  const m = useName()
  const { address } = useConnection()
  const p = m.profile.data
  const loading = m.record.isLoading || m.profile.isLoading
  const renew = m.renewInfo.data
  const days = renew?.expiry ? daysUntil(renew.expiry) : null
  const eth2ld = isEthSecondLevel(m.name)
  const counts = { records: m.pending.records.length, accounts: m.pending.accounts.length, access: m.pending.access.length, links: m.pending.links.length }
  const staged = counts.records + counts.accounts + counts.access + counts.links
  const mine = m.isOwnerOrManager
  const walletOnRecord = !!address && m.onChain.some((a) => a.account.toLowerCase() === address.toLowerCase())
  // the name points at the connected wallet (so it can be that wallet's primary), and whether it already is
  const isMyAddress = !!address && m.cardAddresses.includes(address.toLowerCase() as `0x${string}`)
  const alreadyPrimary = !!address && (m.primaryFor(60, address) !== null || m.primaryFor(0x80000000, address) !== null)
  const { quests, stars, ready } = useQuests(m)
  // how many tiles the Explore shelf will show (keep in step with the tiles below)
  const canRedirect = m.name.endsWith(".eth") && !m.basename
  const redirectOn = isRedirect(m.profile.set?.values?.[CONTENTHASH_ID])
  const exploreCount = 2 + (canRedirect ? 1 : 0) + (hasBigName(m.recordsChainId) ? 1 : 0) + (eth2ld ? 1 : 0) + (m.hasRoles ? 1 : 0) + (m.hasLinks ? 1 : 0) + (isMyAddress && !alreadyPrimary ? 1 : 0)
  const nextQuest = mine ? quests.find((q) => !q.done) : undefined

  // the one thing to do next, most urgent first
  const hero = m.expired
    ? { tone: "sun" as const, art: "⌛", title: `Extend ${m.name}`, sub: m.expired.status === "grace" ? `Expired · keep it by ${fmtDate(m.expired.graceEnds!)}` : "It expired and is past its grace period", to: `/renew/${m.name}` }
    : staged > 0
      ? { tone: "sun" as const, art: "📝", title: `${staged} ${staged === 1 ? "Change" : "Changes"} to Publish`, sub: "Review and publish them", to: `/${m.name}/${counts.records ? "profile" : counts.accounts ? "wallets" : counts.access ? "access" : "shared"}` }
      : nextQuest && ready
        ? { tone: "primary" as const, art: nextQuest.art, title: nextQuest.title, sub: `Next quest · ${stars} of ${quests.length} stars`, to: nextQuest.to, quest: true }
        : address && (mine || isMyAddress) && m.canAddAccount && !walletOnRecord && !m.record.isLoading
          ? { tone: "mint" as const, art: "🤝", title: "Prove Your Wallet", sub: `Sign to show it belongs to ${m.name}`, to: `/${m.name}/wallets` }
          : null

  // nobody owns it: no owner, no resolver and (for .eth) not registered. Nothing to show but how to get it.
  const available = !m.record.isLoading && m.owner.data !== undefined && !m.owner.data.owner && !!m.data?.noResolver && (!eth2ld || m.renewInfo.data?.status === "unregistered")
  if (available) {
    return (
      <Screen>
        <TopBar title={m.name} back="/" />
        <div className="col">
          <Empty
            mood="wave"
            title={`Nobody owns ${m.name} yet`}
            body={eth2ld ? "It's up for grabs. Register it in the ENS app, then come back to dress it up." : "Its parent name hasn't created it."}
            action={eth2ld ? <Btn href={`https://app.ens.domains/${m.name}/register`}>Register in the ENS app</Btn> : <Btn tone="white" to={`/${m.name.split(".").slice(1).join(".")}`}>Open {m.name.split(".").slice(1).join(".")}</Btn>}
          />
        </div>
      </Screen>
    )
  }

  return (
    <Screen>
      <TopBar
        title={shortName(m.name, 26)}
        back="/"
        right={
          <ShareButton path={`/${m.name}`} title={m.name} />
        }
      />
      <div className="col">
        {/* who it is */}
        <section className="card relative mt-1 overflow-hidden">
          <div
            className="h-24 sm:h-28"
            style={{
              // the header picture over a soft gradient, so a broken picture still leaves a banner
              backgroundImage: [p?.header ? `url("${/^https?:\/\//.test(p.header) ? p.header : `https://metadata.ens.domains/mainnet/header/${m.name}`}")` : null, `linear-gradient(120deg, ${themeColour(p?.theme) ?? "var(--lilac)"}, var(--butter))`].filter(Boolean).join(", "),
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <div className="-mt-12 flex flex-col items-center px-5 pb-6 text-center">
            {loading ? <Skel className="!rounded-full ring-4 ring-white" style={{ width: 96, height: 96 }} /> : <Avatar src={p?.avatarUrl ?? null} name={m.name} size={96} ring />}
            {p?.displayName && p.displayName !== m.name ? <div className="t-small mt-3 font-semibold">{p.displayName}</div> : null}
            <h1 className="t-title mt-1">
              <NameText name={m.name} />
            </h1>
            {loading ? (
              <Skel className="mt-3 h-4 w-56" />
            ) : p?.description ? (
              <p className="t-body mt-2 line-clamp-3 max-w-[40ch]">{p.description}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {mine ? <Chip tone="info"><Art e="⭐" size={16} /> Yours</Chip> : null}
              {m.isV2 ? <Chip tone="info">ENSv2</Chip> : null}
              {m.expired ? (
                <Chip tone="err"><Art e="⌛" size={16} /> Expired</Chip>
              ) : days !== null ? (
                <Chip tone={days < 30 ? "wait" : "ok"}><Art e="🗓️" size={16} /> {days < 1 ? "Expires today" : `${days.toLocaleString()} days left`}</Chip>
              ) : null}
              {m.summary ? (
                <Chip tone={m.summary === "verified" ? "ok" : m.summary === "expiring" ? "wait" : "err"}>
                  <Art e="🤝" size={16} /> {m.verified.length} {m.verified.length === 1 ? "wallet" : "wallets"} proven
                </Chip>
              ) : null}
            </div>
          </div>
        </section>

        {m.record.isError ? (
          <div className="mt-4 rounded-[22px] bg-err-bg p-4 text-[15px] font-medium">
            Couldn't reach {m.recordsChain.label} to read this name.{" "}
            <button type="button" className="font-semibold text-primary underline" onClick={() => m.record.refetch()}>Try again</button>
          </div>
        ) : null}

        {hero ? (
          <Hero
            className="mt-5"
            tone={hero.tone}
            art={hero.art}
            // the next quest: the mascot points at it
            visual={"quest" in hero ? <Mascot size="clamp(64px, 18vw, 92px)" mood="point" className="shrink-0" /> : undefined}
            title={hero.title}
            sub={hero.sub}
            to={hero.to}
          />
        ) : null}

        {ready ? (
          <Shelf title={mine ? "Your Quests" : "Name Power"} art="🏆" action={<span className="flex items-center gap-0.5">{/* a score, so the earned stars fill from the left */}
              {quests.map((q, i) => <Art key={q.id} e="⭐" size={20} className={cn(i >= stars && "grayscale opacity-30")} />)}</span>}>
            <HScroll wrapWide>
              {/* the quest the big card already offers isn't repeated here */}
              {quests.filter((q) => !(hero && nextQuest && q.id === nextQuest.id && hero.title === nextQuest.title)).map((q) => (
                <Link key={q.id} to={q.to} className={cn("press flex shrink-0 items-center gap-2 rounded-full py-2 pr-4 pl-2.5 text-[15px] font-semibold", q.done ? "bg-ok-bg text-ok" : mine ? "bg-white text-ink shadow-[var(--shadow)]" : "bg-sand text-faint")}>
                  <Art e={q.done ? "✅" : q.art} size={24} className={cn(!q.done && !mine && "grayscale opacity-50")} />
                  {q.done ? q.doneTitle : mine ? q.title : q.missingTitle}
                </Link>
              ))}
            </HScroll>
          </Shelf>
        ) : null}

        <Shelf title="Explore" art="🧭">
          {/* never leave one tile alone on a row: four tiles sit two by two on phones */}
          <Rail pairs={exploreCount === 4}>
            <Tile art="😎" title="Profile" tint="lilac" to={`/${m.name}/profile`} badge={counts.records || undefined} hot={counts.records > 0} />
            <Tile art="🤝" title="Proven Wallets" tint="mint" to={`/${m.name}/wallets`} badge={counts.accounts || (m.onChain.length ? m.onChain.length : undefined)} hot={counts.accounts > 0} />
            {canRedirect ? <Tile art="🪧" title="Redirect" tint="sand" to={`/${m.name}/redirect`} sub={m.profile.isLoading ? undefined : redirectOn ? "On" : "Off"} /> : null}
            {hasBigName(m.recordsChainId) ? <Tile art="🕰️" title="History" tint="butter" to={`/${m.name}/history`} /> : null}
            {eth2ld ? <Tile art="🗓️" title="Extend" tint="peach" to={`/renew/${m.name}`} sub={days !== null && !m.expired ? `${days.toLocaleString()} days` : undefined} /> : null}
            {m.hasRoles ? <Tile art="🔑" title="Who Can Edit" tint="ice" to={`/${m.name}/access`} badge={counts.access || undefined} hot={counts.access > 0} /> : null}
            {m.hasLinks ? <Tile art="🔗" title="Shared Profile" tint="aqua" to={`/${m.name}/shared`} badge={counts.links || undefined} hot={counts.links > 0} /> : null}
            {isMyAddress && !alreadyPrimary ? <Tile art="⭐" title="Make Primary" tint="rose" to={`/primary?name=${encodeURIComponent(m.name)}`} /> : null}
          </Rail>
        </Shelf>
      </div>
    </Screen>
  )
}
