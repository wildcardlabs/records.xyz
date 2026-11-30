import { Link, useSearchParams } from "react-router-dom"
import { useConnection, useEnsAvatar, useEnsName } from "wagmi"
import type { Address } from "viem"
import { ChevronRight } from "lucide-react"
import { Addr, Art, Avatar, Btn, Chip, Icon, Meter, Round, Screen, Segmented, Skel, TopBar, Mascot } from "@/kit"
import { STICKERS, useStickers } from "@/game"
import { useShell } from "@/shell/context"
import { useMyNames } from "@/hooks/useMyNames"
import { DEFAULT_RECORDS_CHAIN } from "@/lib/ens/chains"
import { shortAddr, shortName } from "@/lib/format"
import { Story } from "@/features/name/history/Story"
import { NameList } from "./NameList"

type View = "names" | "history"

/**
 * Your Names (the "You" tab): the connected wallet's names, its history and its sticker book
 * (/account, /names), or any wallet's names and history, read-only (/0x…).
 */
export default function AccountApp({ address: given }: { address?: Address }) {
  const { address: connected, isConnected } = useConnection()
  const { openWallet, openSettings } = useShell()
  const address = given ?? (isConnected ? connected : undefined)
  const yours = !!address && !!connected && address.toLowerCase() === connected.toLowerCase()
  const [params, setParams] = useSearchParams()
  const view: View = params.get("view") === "history" ? "history" : "names"
  const setView = (v: View) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (v === "history") next.set("view", "history")
        else next.delete("view")
        return next
      },
      { replace: true }
    )

  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const avatar = useEnsAvatar({ name: primary.data ?? undefined, chainId: 1, query: { enabled: !!primary.data, staleTime: 60_000 } })
  const mine = useMyNames(address)

  if (!address) return <ConnectFirst onConnect={openWallet} onSettings={openSettings} />

  const names = mine.data?.names ?? []
  const v2 = names.filter((n) => n.authority === "ens_v2").length
  const indexed = mine.data ? mine.data.indexedChains.length > 0 : true
  const short = shortAddr(address, 4)
  const who = primary.data ?? short
  const avatarSrc = avatar.data ?? (primary.data ? undefined : null)

  return (
    <Screen>
      {/* one title for the screen; the history below has its own cover */}
      <TopBar
        title={yours ? "Your Names" : `${shortTitle(who)}'s Names`}
        art="🗂️"
        right={
          yours ? (
            <Round label="Your wallet" size="sm" onClick={openWallet}>
              <Icon name="wallet" className="text-[22px]" />
            </Round>
          ) : undefined
        }
      />
      <div className="col">
        {/* who */}
        {/* the same card as a name's page */}
        <section className="card relative mt-1 overflow-hidden">
          <div className="h-24 sm:h-28" style={{ background: "linear-gradient(120deg, var(--lilac), var(--butter))" }} />
          {/* settings live on your own card, as on home's hello bar */}
          {yours ? (
            <Round label="Settings" size="sm" onClick={openSettings} className="!absolute top-3 right-3">
              <Art e="⚙️" size={24} />
            </Round>
          ) : null}
          <div className="-mt-12 flex flex-col items-center px-5 pb-6 text-center">
            <Avatar src={avatarSrc} name={primary.data ?? null} seed={address.toLowerCase()} size={96} ring />
            {primary.isLoading ? <Skel className="mt-3 h-8 w-48" /> : <h2 className="t-title mt-3 break-all">{who}</h2>}
            <Addr value={address} chars={6} className="mt-1 text-[15px] text-soft" />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {!yours ? <Chip tone="white"><Art e="👀" size={16} /> Just looking</Chip> : null}
              {mine.data ? <Chip tone="info"><Art e="🗂️" size={16} /> {names.length} {names.length === 1 ? "name" : "names"}</Chip> : null}
              {v2 > 0 ? <Chip tone="info">{v2} on ENSv2</Chip> : null}
              {yours && primary.isSuccess && !primary.data ? (
                <Link to="/primary" className="chip wait press">
                  <Art e="⭐" size={16} /> Set your primary name
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {yours ? <StickerCard /> : null}

        <Segmented
          className="mt-6"
          options={[
            { value: "names", label: "Names", art: "🗂️" },
            { value: "history", label: "History", art: "🕰️" },
          ]}
          value={view}
          onChange={setView}
        />

        <div key={view} className="screen-up">
          {view === "names" ? (
            <NameList names={names} loading={mine.isLoading} error={mine.isError} onRetry={() => mine.refetch()} indexed={indexed} yours={yours} />
          ) : (
            <div className="mt-4">
              <Story
                address={address}
                recordsChainId={DEFAULT_RECORDS_CHAIN.chain.id}
                explorer={DEFAULT_RECORDS_CHAIN.explorer}
                title={yours ? "Your History" : `${who}'s History`}
                badge={<Avatar src={avatarSrc} name={primary.data ?? null} seed={address.toLowerCase()} size={40} ring />}
              />
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}

/** a primary name kept short enough for a title ("averyvery…name.eth's Names") */
const shortTitle = (who: string) => (who.startsWith("0x") ? who : shortName(who, 18))

/** The sticker book at a glance: how full it is and how to earn the next one. */
function StickerCard() {
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id])
  const next = STICKERS.find((s) => !book[s.id])
  return (
    <Link to="/stickers" className="card press mt-4 flex items-center gap-4 p-4 pr-3 sm:p-5">
      <Art e="📒" size={56} className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="t-h3 block">Sticker Book</span>
        <Meter value={got.length} max={STICKERS.length} className="mt-2" />
        <span className="t-small mt-1.5 block">
          <b className="font-semibold text-ink">{got.length} of {STICKERS.length}</b>
          {next ? <> · Next: {next.how}</> : " · You got them all!"}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-faint" strokeWidth={2.6} />
    </Link>
  )
}

/** /account with no wallet: a warm hello and one button. */
function ConnectFirst({ onConnect, onSettings }: { onConnect: () => void; onSettings: () => void }) {
  return (
    <Screen>
      <TopBar
        title="Your Names"
        art="🗂️"
        right={
          <Round label="Settings" size="sm" onClick={onSettings}>
            <Art e="⚙️" size={24} />
          </Round>
        }
      />
      <div className="col">
        <section className="card relative isolate mt-1 flex flex-col items-center overflow-clip px-6 pt-10 pb-8 text-center">
          <span aria-hidden className="absolute -top-16 -left-14 -z-10 size-48 rounded-full bg-butter" />
          <span aria-hidden className="absolute -right-12 top-16 -z-10 size-32 rounded-full bg-lilac" />
          <span aria-hidden className="absolute -right-10 -bottom-20 -z-10 size-40 rounded-full bg-mint" />
          <Mascot size="clamp(110px, 32vw, 150px)" mood="wave" />
          <h2 className="t-title mt-3">Connect a wallet</h2>
          <p className="t-body mt-2 max-w-[30ch] !text-[17px]">See your names and your history.</p>
          <Btn size="lg" className="mt-6" onClick={onConnect}>
            <Icon name="wallet" className="text-[26px]" /> Connect wallet
          </Btn>
        </section>
      </div>
    </Screen>
  )
}
