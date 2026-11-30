import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useConnection, useEnsAvatar, useEnsName } from "wagmi"
import { Art, Avatar, Btn, Hero, Icon, Note, Rail, Round, Screen, Sheet, Shelf, Tile, TINTS, type Tint } from "@/kit"
import { STICKERS, award, useStickers } from "@/game"
import { useMute } from "@/game/useMute"
import { useShell } from "@/shell/context"
import { useMyNames } from "@/hooks/useMyNames"
import { daysUntil } from "@/lib/format"
import type { MyName } from "@/lib/ens/names"

const SURPRISE = ["vitalik.eth", "nick.eth", "ens.eth", "brantly.eth", "jesse.base.eth", "luc.eth", "dao.eth", "validator.eth", "uniswap.eth", "gregskril.eth"]

const LESSONS: { art: string; title: string; tint: "lilac" | "mint" | "butter"; body: string[] }[] = [
  { art: "⭐", title: "Primary name", tint: "butter", body: ["Your primary name is what apps show instead of 0x…", "Set it once per wallet. The name must point back at that wallet."] },
  { art: "🤝", title: "Proving a wallet", tint: "mint", body: ["A wallet signs to say it belongs to a name (ENSIP-28).", "Anyone can check it. Nothing moves, and it never makes the wallet a payment address."] },
  { art: "🐷", title: "Longer is cheaper", tint: "lilac", body: ["Extending for 2, 3 or 6 years costs less per year.", "Pick a budget and see how long it buys."] },
]

/** Home: hello, the one big thing to do, your names, every tool as a tile, and three tiny lessons. */
export default function Home() {
  const nav = useNavigate()
  const { openSearch, openWallet } = useShell()
  const { address, isConnected } = useConnection()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const avatar = useEnsAvatar({ name: primary.data ?? undefined, chainId: 1, query: { enabled: !!primary.data, staleTime: 60_000 } })
  const mine = useMyNames(address)
  const names = mine.data?.names ?? []
  const [lesson, setLesson] = useState<number | null>(null)
  const soon = useMemo(() => names.filter((n) => n.expiresAt && daysUntil(n.expiresAt) <= 30).sort((a, b) => (a.expiresAt ?? 0) - (b.expiresAt ?? 0)), [names])
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id]).length
  const [muted, setMuted] = useMute()
  const surprise = () => {
    award("lucky")
    nav(`/${SURPRISE[Math.floor(Math.random() * SURPRISE.length)]}`)
  }

  return (
    <Screen enter="up">
      {/* hello */}
      <div className="topbar">
        <div className="col topbar-in">
          <button type="button" onClick={openWallet} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label="wallet">
            <span className="grid size-[60px] shrink-0 place-items-center rounded-full bg-white shadow-[var(--shadow)]">
              {isConnected && address ? <Avatar src={avatar.data ?? (primary.data ? undefined : null)} name={primary.data ?? null} seed={address} size={52} /> : <Art e="👋" size={36} className="origin-bottom-right animate-[wobble_1.2s_ease-in-out_1]" />}
            </span>
            <span className="min-w-0">
              <span className="t-hello block truncate">Hi, {primary.data ?? "friend"}!</span>
              <span className="t-body block">What shall we do?</span>
            </span>
          </button>
          <Round label={muted ? "sound off" : "sound on"} size="sm" onClick={() => setMuted(!muted)}>
            <Icon name={muted ? "mute" : "sound"} className="text-[24px]" />
          </Round>
          {!isConnected ? <Btn size="sm" tone="white" onClick={openWallet}>Connect</Btn> : null}
        </div>
      </div>

      <div className="col">
        {/* the big thing */}
        <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
          {primary.data ? (
            <Hero visual={<Avatar src={avatar.data ?? undefined} name={primary.data} size={84} ring className="animate-floaty" />} title={primary.data} sub="Open your name" to={`/${primary.data}`} />
          ) : (
            <Hero title="Look Up a Name" sub="See its profile, wallets and history" onClick={openSearch} />
          )}
          <button type="button" onClick={surprise} className="hero sun press !min-h-0 flex-row !justify-start !gap-3 !py-3 sm:!min-h-[128px] sm:!flex-col sm:!justify-center sm:!text-center">
            <Art e="🎲" size="clamp(44px, 12vw, 72px)" />
            <b className="text-[18px] font-semibold leading-tight">Surprise me</b>
          </button>
        </div>

        {soon.length > 0 ? (
          <Note tone="wait" art="⌛" className="mt-4" title={soon.length === 1 ? `${soon[0].name} ${daysUntil(soon[0].expiresAt!) < 0 ? "has expired" : "expires soon"}` : `${soon.length} of your names need extending`} action={<Btn size="sm" tone="sun" to={`/renew/${soon[0].name}`}>Extend {soon.length === 1 ? "it" : soon[0].name}</Btn>}>
            {daysUntil(soon[0].expiresAt!) < 0 ? `Extend ${soon.length === 1 ? "it" : soon[0].name} before it's released.` : `${soon[0].name}: ${daysUntil(soon[0].expiresAt!)} days left.`}
          </Note>
        ) : null}

        {/* your names */}
        {isConnected && names.length > 0 ? (
          <Shelf title="Your Names" art="🗂️" action={<Link to="/account" className="text-primary">See all</Link>}>
            <Rail>
              {names.slice(0, names.length > 6 ? 5 : 6).map((n, i) => (
                <NameTile key={`${n.chainId}:${n.name}`} n={n} tint={NAME_TINTS[i % NAME_TINTS.length]} />
              ))}
              {names.length > 6 ? <Tile art="🗂️" title={`All ${names.length}`} tint="lilac" to="/account" /> : null}
            </Rail>
          </Shelf>
        ) : null}

        {/* every tool */}
        <Shelf title="Things to Do" art="🧰">
          <Rail three>
            <Tile art="🔍" title="Look Up" tint="lilac" onClick={openSearch} />
            <Tile art="🗓️" title="Extend a Name" tint="peach" to="/renew" />
            <Tile art="⭐" title="Primary Name" tint="butter" to="/primary" />
            <Tile art="🗂️" title="Your Names" tint="mint" to="/account" onClick={isConnected ? undefined : openWallet} />
            <Tile art="🤝" title="Prove a Wallet" tint="aqua" to={primary.data ? `/${primary.data}/wallets` : undefined} onClick={primary.data ? undefined : isConnected ? openSearch : openWallet} />
            <Tile art="✏️" title="Edit Profile" tint="rose" to={primary.data ? `/${primary.data}/profile` : isConnected ? "/account" : undefined} onClick={isConnected ? undefined : openWallet} />
            <Tile art="🏗️" title="Contract Names" tint="ice" to="/contract-names" />
            <Tile art="🕰️" title="History" tint="butter" to={isConnected ? "/account?view=history" : undefined} onClick={isConnected ? undefined : openWallet} />
            <Tile art="📒" title="Stickers" tint="lilac" to="/stickers" badge={`${got}/${STICKERS.length}`} />
          </Rail>
        </Shelf>

        {/* tiny lessons */}
        <Shelf title="Good to Know" art="💡">
          <div className="grid gap-3 sm:grid-cols-3">
            {LESSONS.map((l, i) => (
              <button key={l.title} type="button" onClick={() => setLesson(i)} className="press flex items-center gap-3 rounded-[24px] p-4 text-left" style={{ background: `var(--${l.tint})` }}>
                <Art e={l.art} size={44} />
                <span className="t-h3">{l.title}</span>
              </button>
            ))}
          </div>
        </Shelf>

        <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-[13px] font-medium text-faint">
          <span>records.xyz</span>
          <a className="hover:text-primary" href="https://docs.ens.domains" target="_blank" rel="noreferrer">ens docs</a>
          <a className="hover:text-primary" href="https://docs.ens.domains/ensip/28" target="_blank" rel="noreferrer">ensip-28</a>
          <span>© namepass llc</span>
        </footer>
      </div>

      <Sheet open={lesson !== null} onOpenChange={(o) => !o && setLesson(null)} title={lesson !== null ? LESSONS[lesson].title : ""} art={lesson !== null ? LESSONS[lesson].art : undefined}>
        {lesson !== null ? (
          <div className="pb-4">
            {LESSONS[lesson].body.map((t) => (
              <p key={t} className="t-body mb-3 !text-[17px] !text-ink">{t}</p>
            ))}
            <Btn block className="mt-2" onClick={() => setLesson(null)}>Got it</Btn>
          </div>
        ) : null}
      </Sheet>
    </Screen>
  )
}

const NAME_TINTS: Tint[] = ["butter", "mint", "rose", "ice", "peach", "aqua"]

function NameTile({ n, tint }: { n: MyName; tint: Tint }) {
  const days = n.expiresAt ? daysUntil(n.expiresAt) : null
  return (
    <Link to={`/${n.name}`} className="tile" style={{ "--c": TINTS[tint] } as React.CSSProperties}>
      {days !== null && days <= 30 ? <span className="tile-badge hot">!</span> : null}
      <Avatar name={n.name} size={64} ring className="!size-[46cqw]" />
      <span className="tile-title">{n.name}</span>
    </Link>
  )
}
