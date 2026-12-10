import { useConnection } from "wagmi"
import { Art, Avatar, avatarKnown, defaultBanner, Btn, Chip, Empty, Hero, Mascot, NameText, Rail, Screen, Shelf, Skel, Tile, TopBar, ShareButton, HScroll } from "@/kit"
import { daysUntil, fmtDate, isSoon, shortName } from "@/lib/format"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { hasBigName } from "@/lib/ens/bigname"
import { useName } from "./model"
import { Holders } from "./Holders"
import { chainName } from "./profile/site"
import { questHeadline, useQuests } from "./quests"
import { Link } from "react-router-dom"
import { cn } from "cn"

/** A `theme` record is only used when it is a plain colour. */
const themeColour = (t: string | null | undefined) => (t && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i.test(t.trim()) ? t.trim() : null)

/** The name's home: who it is at a glance, the one thing to do next, and a tile per mini app. */
export default function NameHub() {
  const m = useName()
  const { address } = useConnection()
  const p = m.profile.data
  // the picture and bio come from the profile alone; the wallet checks fill in their chip when they land
  const loading = m.profile.isLoading
  const renew = m.renewInfo.data
  // only a registered name has days left (an unregistered one can carry a placeholder expiry)
  const days = renew?.expiry && renew.status === "registered" ? daysUntil(renew.expiry) : null
  const eth2ld = isEthSecondLevel(m.name)
  const counts = { records: m.pending.records.length, accounts: m.pending.accounts.length, access: m.pending.access.length, links: m.pending.links.length }
  const staged = counts.records + counts.accounts + counts.access + counts.links
  const mine = m.isOwnerOrManager
  const walletOnRecord = !!address && m.onChain.some((a) => a.account.toLowerCase() === address.toLowerCase())
  // the name points at the connected wallet (so it can be that wallet's primary), and whether it already is
  const isMyAddress = !!address && m.cardAddresses.includes(address.toLowerCase() as `0x${string}`)
  const alreadyPrimary = !!address && (m.primaryFor(60, address) !== null || m.primaryFor(0x80000000, address) !== null)
  const { quests, stars, ready } = useQuests(m)
  const canRedirect = m.name.endsWith(".eth") && !m.basename
  // a name whose records can't hold wallet proofs gets no Proven Wallets tile (it would lead nowhere)
  const canHoldProofs = !m.basename && (!m.data || m.canAddAccount)
  const nextQuest = mine ? quests.find((q) => !q.done) : undefined
  // the tiles that depend on the resolver (and, connected, on your primary names) can be decided
  const exploreKnown = !m.record.isLoading && !(address && m.primaryLoading)

  // still on ENSv1, live, and yours: it can move to ENSv2 (the upgrade screen checks the rest)
  const v1Upgradable = mine && eth2ld && m.renewInfo.data?.status === "registered" && m.renewInfo.data.v2 === false
  // the one thing to do next, most urgent first
  const hero = m.expired
    ? m.expired.status === "grace"
      ? { tone: "sun" as const, art: "⌛", title: `Extend ${m.name}`, sub: `Grace period · extend by ${fmtDate(m.expired.graceEnds!).replace(/ /g, "\u00a0")}`, to: `/renew/${m.name}` }
      : { tone: "sun" as const, art: "⌛", title: `${m.name} Has Expired`, to: `/renew/${m.name}` }
    : staged > 0
      ? { tone: "sun" as const, art: "📝", title: `${staged} ${staged === 1 ? "Change" : "Changes"} to Publish`, to: `/${m.name}/${counts.records ? "profile" : counts.accounts ? "wallets" : counts.access ? "access" : "shared"}` }
      : v1Upgradable
        ? { tone: "primary" as const, art: "🌟", title: "Upgrade to ENSv2", to: `/${m.name}/upgrade` }
      : nextQuest && ready
        ? { tone: "primary" as const, art: nextQuest.art, title: questHeadline(nextQuest.title), sub: `Next quest · ${stars} of ${quests.length} stars`, to: nextQuest.to, quest: true }
        : address && (mine || isMyAddress) && m.canAddAccount && !walletOnRecord && !m.record.isLoading
          ? { tone: "mint" as const, art: "🤝", title: "Prove Your Wallet", to: `/${m.name}/wallets` }
          : null

  // nobody owns it: a .eth name that isn't registered (the old registry may still list a holder,
  // such as ENSv2's placeholder), or another name with no owner and no resolver. Nothing to show but how to get it.
  const available = eth2ld
    ? m.renewInfo.data?.status === "unregistered"
    : !m.record.isLoading && m.owner.data !== undefined && !m.owner.data.owner && !!m.data?.noResolver
  if (available) {
    return (
      <Screen>
        <TopBar title={m.name} />
        <div className="col">
          <Empty
            mood="wave"
            title={`Nobody owns ${m.name} yet`}
            body={eth2ld ? undefined : "Its parent name hasn't created it."}
            action={eth2ld ? <Btn to={`/register/${m.name}`}><Art e="✨" size={22} /> Register it</Btn> : <Btn tone="white" to={`/${m.name.split(".").slice(1).join(".")}`}>Open {m.name.split(".").slice(1).join(".")}</Btn>}
          />
        </div>
      </Screen>
    )
  }

  return (
    <Screen>
      <TopBar
        title={shortName(m.name, 26)}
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
              // the header picture (or, with no header and no banner colour, the name's generated one)
              // over a soft gradient, so a broken picture still leaves a banner
              backgroundImage: [
                p?.header ? `url("${/^https?:\/\//.test(p.header) ? p.header : `https://metadata.ens.domains/mainnet/header/${m.name}`}")` : p && !themeColour(p.theme) ? `url("${defaultBanner(m.name)}")` : null,
                `linear-gradient(120deg, ${themeColour(p?.theme) ?? "var(--lilac)"}, var(--butter))`,
              ].filter(Boolean).join(", "),
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <div className="-mt-12 flex flex-col items-center px-5 pb-6 text-center">
            {/* a picture this name already showed (in a list, say) stays up while the profile is read */}
            {loading && !avatarKnown(m.name) ? <Skel className="!rounded-full" style={{ width: 96, height: 96 }} /> : <Avatar src={loading ? undefined : (p?.avatarUrl ?? null)} pending={loading} name={m.name} size={96} />}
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
              {mine ? <Chip tone="info">Yours</Chip> : null}
              {m.isV2 ? <Chip tone="info">ENSv2</Chip> : null}
              {m.expired ? (
                <Chip tone="err"><Art e="⌛" size={16} /> {m.expired.status === "grace" ? "Grace period" : "Expired"}</Chip>
              ) : days !== null ? (
                <Chip tone={isSoon(days) ? "wait" : "ok"}><Art e="🗓️" size={16} /> {days < 1 ? "Expires today" : `${days.toLocaleString()} days left`}</Chip>
              ) : null}
              {m.summary ? (
                <Chip tone={m.summary === "verified" ? "ok" : m.summary === "expiring" ? "wait" : "err"}>
                  <Art e="🤝" size={16} /> {m.verified.length} {m.verified.length === 1 ? "wallet" : "wallets"} proven
                </Chip>
              ) : null}
            </div>
            {/* someone else's name: who holds it, one tap away */}
            {mine ? null : <Holders m={m} className="mt-3" />}
          </div>
        </section>

        {m.record.isError ? (
          <div className="mt-4 rounded-inner bg-err-bg p-4 text-sub font-medium">
            Couldn't reach {chainName(m.recordsChain.label)} to read this name.{" "}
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
            sub={"sub" in hero ? hero.sub : undefined}
            to={hero.to}
          />
        ) : null}

        {ready ? (
          <Shelf title="Quests" art="🏆" action={<span className="flex items-center gap-0.5">{/* a score, so the earned stars fill from the left */}
              {quests.map((q, i) => <Art key={q.id} e="⭐" size={20} className={cn(i >= stars && "grayscale opacity-30")} />)}</span>}>
            <HScroll wrapWide track>
              {/* every quest, so the row matches the stars */}
              {quests.map((q) => (
                <Link key={q.id} to={q.to} className={cn("hit press flex shrink-0 items-center gap-2 rounded-full py-2 pr-4 pl-2.5 text-sub font-semibold", q.done ? "bg-ok-bg text-ok" : mine ? "bg-white text-ink" : "bg-white/50 text-soft")}>
                  <Art e={q.done ? "✅" : q.art} size={24} className={cn(!q.done && !mine && "grayscale opacity-50")} />
                  {q.done ? q.doneTitle : mine ? q.title : q.missingTitle}
                </Link>
              ))}
            </HScroll>
          </Shelf>
        ) : null}

        <Shelf title="Explore" art="🧭">
          {/* Proven Wallets, Who Can Edit, Shared Profile and Set as Primary depend on the name's
              resolver and your wallet: until those are known, placeholders for the tiles every name
              of this kind has, so the row shows its real tiles once instead of adding or dropping one */}
          {!exploreKnown ? (
            <Rail>
              {/* an ENSv2 name (known early, from its expiry check) usually has the resolver tiles too */}
              {Array.from({ length: 1 + (canRedirect ? 1 : 0) + (hasBigName(m.recordsChainId) ? 1 : 0) + (eth2ld ? 1 : 0) + (m.renewInfo.data?.v2 ? 3 : 0) }, (_, i) => (
                <div key={i} aria-hidden className="tile skel !rounded-box" />
              ))}
            </Rail>
          ) : (
          <Rail>
            <Tile art="😎" title="Profile" tint="lilac" to={`/${m.name}/profile`} badge={counts.records || undefined} hot={counts.records > 0} />
            {canHoldProofs ? <Tile art="🤝" title="Proven Wallets" tint="mint" to={`/${m.name}/wallets`} badge={counts.accounts || undefined} hot={counts.accounts > 0} /> : null}
            {canRedirect ? <Tile art="🪧" title="Redirect" tint="sand" to={`/${m.name}/redirect`} /> : null}
            {hasBigName(m.recordsChainId) ? <Tile art="🕰️" title="History" tint="butter" to={`/${m.name}/history`} /> : null}
            {eth2ld ? <Tile art="🗓️" title="Extend" tint="peach" to={`/renew/${m.name}`} /> : null}
            {m.hasRoles ? <Tile art="🔑" title="Who Can Edit" tint="ice" to={`/${m.name}/access`} badge={counts.access || undefined} hot={counts.access > 0} /> : null}
            {m.hasLinks ? <Tile art="🧩" title="Shared Profile" tint="aqua" to={`/${m.name}/shared`} badge={counts.links || undefined} hot={counts.links > 0} /> : null}
            {isMyAddress && !alreadyPrimary ? <Tile art="⭐" title="Set as Primary" tint="rose" to={`/primary?name=${encodeURIComponent(m.name)}`} /> : null}
          </Rail>
          )}
        </Shelf>
      </div>
    </Screen>
  )
}
