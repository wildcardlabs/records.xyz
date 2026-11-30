import { useMemo, useState } from "react"
import { cn } from "cn"
import { Link } from "react-router-dom"
import { useConnection, useEnsAvatar, useEnsName } from "wagmi"
import { Art, Avatar, Btn, Hero, Icon, MascotCircle, Meter, NameText, Note, Rail, Round, Screen, Sheet, Shelf, Tile, TINTS, type Tint } from "@/kit"
import { STICKERS, sfx, useStickers } from "@/game"
import { useShell } from "@/shell/context"
import { useMyNames } from "@/hooks/useMyNames"
import { daysUntil, fmtDate, isSoon, shortName } from "@/lib/format"
import type { MyName } from "@/lib/ens/names"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { bySoonest } from "@/features/account/sort"

const LESSONS: { art: string; title: string; tint: "lilac" | "mint" | "butter"; body: string[] }[] = [
  { art: "⭐", title: "Primary Name", tint: "butter", body: ["Apps show your primary name instead of 0x…", "Each wallet sets its own. The name must point to that wallet."] },
  { art: "🤝", title: "Proven Wallets", tint: "mint", body: ["A wallet signs to show it belongs to a name.", "Anyone can check it. No money moves.", "It doesn't change where payments to the name go."] },
  { art: "🐷", title: "Longer Is Cheaper", tint: "lilac", body: ["Extending for 2, 3 or 6 years costs less per year.", "Pick an amount to see how many years it pays for."] },
]

/** Home: hello, the one big thing to do, your names, every tool as a tile, and three tiny lessons. */
export default function Home() {
  const { openSearch, openWallet, openSettings } = useShell()
  const { address, isConnected } = useConnection()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const avatar = useEnsAvatar({ name: primary.data ?? undefined, chainId: 1, query: { enabled: !!primary.data, staleTime: 60_000 } })
  const mine = useMyNames(address)
  // soonest expiry first, the same order as the Your Names list
  const names = useMemo(() => bySoonest(mine.data?.names ?? []), [mine.data])
  const [lesson, setLesson] = useState<number | null>(null)
  // names that can still be extended here and run out soon (already in soonest-first order)
  const soon = useMemo(() => names.filter((n) => n.expiresAt !== null && isEthSecondLevel(n.name) && isSoon(daysUntil(n.expiresAt)) && !(n.renewBy !== null && daysUntil(n.renewBy) < 0)), [names])
  // the big card: your name if you have one, else picking one (when you own names), else looking one up
  const heroIs: "name" | "primary" | "lookup" = primary.data ? "name" : isConnected && !primary.isLoading && names.length > 0 ? "primary" : "lookup"
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id]).length

  return (
    <Screen enter="up">
      {/* hello */}
      <div className="topbar">
        <div className="col topbar-in">
          <button type="button" onClick={openWallet} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={isConnected ? "Your wallet" : "Connect wallet"}>
            {isConnected && address ? (
              <span className="grid size-[60px] shrink-0 place-items-center rounded-full bg-white shadow-[var(--shadow)]">
                <Avatar src={avatar.data ?? (primary.data ? undefined : null)} name={primary.data ?? null} seed={address} size={52} />
              </span>
            ) : (
              <MascotCircle size={60} mood="wave" />
            )}
            <span className="min-w-0">
              <span className="t-hello block truncate">Hi, {primary.data ? shortName(primary.data, 18) : "friend"}!</span>
              {/* signed out, the greeting is the way in */}
              {isConnected ? (
                <span className="t-body block">What do you want to do?</span>
              ) : (
                <span className="flex items-center gap-1 text-[17px] font-semibold text-primary">
                  <Icon name="wallet" className="text-[20px]" /> Connect wallet
                </span>
              )}
            </span>
          </button>
          <Round label="Settings" size="sm" onClick={openSettings}>
            <Art e="⚙️" size={26} />
          </Round>
        </div>
      </div>

      <div className="col">
        {/* the big thing */}
        <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
          {heroIs === "name" ? (
            <Hero visual={<Avatar src={avatar.data ?? undefined} name={primary.data} size={84} ring className="!size-[clamp(64px,21vw,84px)] animate-floaty" />} title={<NameText name={primary.data ?? ""} />} sub="Your primary name" to={`/${primary.data}`} />
          ) : heroIs === "primary" ? (
            <Hero title="Set Your Primary Name" sub="Apps show it instead of 0x…" to="/primary" />
          ) : (
            <Hero title="Look Up a Name" sub="See its profile, wallets and history" onClick={openSearch} />
          )}
          <Link to="/stickers" onClick={() => sfx.pop()} className="hero sun press !min-h-0 flex-row !justify-start !gap-3 !py-3 sm:!min-h-[128px] sm:!flex-col sm:!justify-center sm:!gap-2 sm:!text-center">
            <Art e="📒" size="clamp(44px, 12vw, 64px)" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-full sm:flex-none">
              <b className="text-[18px] font-semibold leading-tight">Sticker Book <span className="font-medium whitespace-nowrap text-soft">{got} of {STICKERS.length}</span></b>
              <Meter value={got} max={STICKERS.length} />
            </span>
          </Link>
        </div>

        {soon.length > 0 ? (
          soon.length === 1 ? (
            <Note side tone="wait" art="⌛" className="mt-4" title={soon[0].name} action={<Btn size="sm" tone="sun" to={`/renew/${soon[0].name}`}>Extend it</Btn>}>
              {lifeLine(soon[0])}
            </Note>
          ) : (
            <Note side tone="wait" art="⌛" className="mt-4" title={`${soon.length} names need extending`} action={<Btn size="sm" tone="sun" to="/account">See them</Btn>}>
              {soon.length === 2 ? `${soon[0].name} and ${soon[1].name}` : `${soon[0].name}, ${soon[1].name} and ${soon.length - 2} more`}
            </Note>
          )
        ) : null}

        {/* your names */}
        {isConnected && names.length > 0 ? (
          <Shelf title="Your Names" art="🗂️" action={<Link to="/account" className="text-primary">See all</Link>}>
            <Rail>
              {/* two full rows: 6 names on phones (3 across), 8 on wider screens (4 across) */}
              {names.slice(0, 8).map((n, i) => (
                <NameTile key={`${n.chainId}:${n.name}`} n={n} tint={NAME_TINTS[i % NAME_TINTS.length]} className={i >= 6 ? "max-sm:hidden" : undefined} />
              ))}
            </Rail>
          </Shelf>
        ) : null}

        {/* every tool */}
        <Shelf title="Things to Do" art="🧰">
          <Rail three>
            {/* the same six tools in the same order for everyone, signed in or not */}
            <Tile art="🔍" title="Look Up" tint="lilac" onClick={openSearch} />
            <Tile art="🗂️" title="Your Names" tint="mint" to="/account" />
            <Tile art="⭐" title="Primary Name" tint="butter" to="/primary" />
            <Tile art="🗓️" title="Extend a Name" tint="peach" to="/renew" />
            <Tile art="🏗️" title="Contract Names" tint="ice" to="/contract-names" />
            <Tile art="💡" title="Learn" tint="aqua" onClick={() => setLesson(-1)} />
          </Rail>
        </Shelf>


        <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-[13px] font-medium text-faint">
          <span>records.xyz</span>
          <a className="hover:text-primary" href="https://docs.ens.domains" target="_blank" rel="noreferrer">ENS Docs</a>
          <span>© NamePass LLC</span>
        </footer>
      </div>

      <Sheet open={lesson !== null} onOpenChange={(o) => !o && setLesson(null)} title={lesson !== null && lesson >= 0 ? LESSONS[lesson].title : "Learn"} art={lesson !== null && lesson >= 0 ? LESSONS[lesson].art : "💡"}>
        {lesson === -1 ? (
          <div className="grid gap-3 pb-4">
            {LESSONS.map((l, i) => (
              <button key={l.title} type="button" onClick={() => { sfx.pop(); setLesson(i) }} className="press flex items-center gap-3 rounded-[24px] p-4 text-left" style={{ background: `var(--${l.tint})` }}>
                <Art e={l.art} size={44} />
                <span className="t-h3 flex-1">{l.title}</span>
                <Icon name="arrow" className="text-[22px] text-soft" />
              </button>
            ))}
          </div>
        ) : lesson !== null ? (
          <div className="pb-4">
            {LESSONS[lesson].body.map((t) => (
              <p key={t} className="t-body mb-3 !text-[17px] !text-ink">{t}</p>
            ))}
            <Btn block className="mt-2" onClick={() => setLesson(null)}>Got it</Btn>
            <button type="button" className="t-small mt-3 w-full font-semibold" onClick={() => setLesson(-1)}>More lessons</button>
          </div>
        ) : null}
      </Sheet>
    </Screen>
  )
}

/** How long a name has left, the same words as its row in Your Names. */
function lifeLine(n: MyName) {
  const days = daysUntil(n.expiresAt!)
  // the date never splits over two lines
  if (days < 0) return n.renewBy !== null ? `Expired · extend by ${fmtDate(n.renewBy).replace(/ /g, "\u00a0")}` : "Expired"
  if (days === 0) return "Expires today"
  return `${days} ${days === 1 ? "day" : "days"} left`
}

const NAME_TINTS: Tint[] = ["butter", "mint", "rose", "ice", "peach", "aqua"]

function NameTile({ n, tint, className }: { n: MyName; tint: Tint; className?: string }) {
  const days = n.expiresAt ? daysUntil(n.expiresAt) : null
  return (
    <Link to={`/${n.name}`} className={cn("tile", className)} style={{ "--c": TINTS[tint] } as React.CSSProperties}>
      {days !== null && isSoon(days) ? <span className="tile-badge hot">!</span> : null}
      <Avatar name={n.name} size={64} ring className="!size-[46cqw]" />
      {/* two lines, wrapping after a dot; only really long names are shortened */}
      <span className="tile-title" title={n.name}>
        <NameText name={shortName(n.name, 22)} />
      </span>
    </Link>
  )
}
