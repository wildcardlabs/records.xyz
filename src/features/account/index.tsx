import { Link, useSearchParams } from "react-router-dom"
import { useConnection, useEnsAvatar, useEnsName } from "wagmi"
import type { Address } from "viem"
import { ChevronRight } from "lucide-react"
import { Addr, Art, Avatar, Btn, Chip, Icon, Screen, Segmented, Skel, TopBar } from "@/kit"
import { STICKERS, useStickers } from "@/game"
import { useShell } from "@/shell/context"
import { useMyNames } from "@/hooks/useMyNames"
import { DEFAULT_RECORDS_CHAIN } from "@/lib/ens/chains"
import { shortAddr } from "@/lib/format"
import { Story } from "@/features/name/history/Story"
import { NameList } from "./NameList"

type View = "names" | "history"

/**
 * "You": the connected wallet's names, its story and its sticker book (/account, /names), or any
 * wallet's names and story, read-only (/0x…).
 */
export default function AccountApp({ address: given }: { address?: Address }) {
  const { address: connected, isConnected } = useConnection()
  const { openWallet } = useShell()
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

  if (!address) return <ConnectFirst onConnect={openWallet} />

  const names = mine.data?.names ?? []
  const v2 = names.filter((n) => n.authority === "ens_v2").length
  const indexed = mine.data ? mine.data.indexedChains.length > 0 : true
  const short = shortAddr(address, 4)
  const who = primary.data ?? short
  const avatarSrc = avatar.data ?? (primary.data ? undefined : null)

  return (
    <Screen>
      <TopBar
        // the same pictures as the home tiles: 🗂️ names, 🕰️ history
        title={view === "history" ? (yours ? "Your History" : `History of ${short}`) : yours ? "Your Names" : `Names of ${short}`}
        art={view === "history" ? "🕰️" : "🗂️"}
        back={yours ? "/" : undefined}
        right={
          yours ? (
            <Btn tone="white" size="sm" onClick={openWallet}>
              <Icon name="wallet" className="text-[20px]" /> Wallet
            </Btn>
          ) : undefined
        }
      />
      <div className="col">
        {/* who */}
        <section className="card relative mt-1 overflow-clip">
          <div className="h-20 sm:h-24" style={{ background: yours ? "linear-gradient(120deg, var(--lilac), var(--mint))" : "linear-gradient(120deg, var(--ice), var(--lilac))" }} />
          <div className="-mt-12 flex flex-col items-center px-5 pb-6 text-center">
            <Avatar src={avatarSrc} name={primary.data ?? null} seed={address.toLowerCase()} size={96} ring />
            {primary.isLoading ? <Skel className="mt-3 h-8 w-48" /> : <h1 className="t-title mt-3 break-all">{who}</h1>}
            <Addr value={address} chars={6} className="mt-1 text-[15px] text-soft" />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {!yours ? <Chip tone="white"><Art e="👀" size={16} /> Just looking</Chip> : null}
              {mine.data ? <Chip tone="info"><Art e="🗂️" size={16} /> {names.length} {names.length === 1 ? "name" : "names"}</Chip> : null}
              {v2 > 0 ? <Chip tone="info"><Art e="🌟" size={16} /> {v2} on ENSv2</Chip> : null}
              {yours && primary.isSuccess && !primary.data ? (
                <Link to="/primary" className="chip wait press">
                  <Art e="⭐" size={16} /> Pick a primary name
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
                title={yours ? "Your Story So Far" : "This Wallet's Story"}
                badge={<Avatar src={avatarSrc} name={primary.data ?? null} seed={address.toLowerCase()} size={40} ring />}
              />
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}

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
        <span className="mt-2 block h-3 overflow-hidden rounded-full bg-sand">
          <span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.max(4, (got.length / STICKERS.length) * 100)}%` }} />
        </span>
        <span className="t-small mt-1.5 block">
          <b className="font-semibold text-ink">{got.length} of {STICKERS.length}</b>
          {next ? <> · next: {next.how.toLowerCase()}</> : " · you got them all!"}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-faint" strokeWidth={2.6} />
    </Link>
  )
}

/** /account with no wallet: a warm hello and one button. */
function ConnectFirst({ onConnect }: { onConnect: () => void }) {
  return (
    <Screen>
      <TopBar title="Your Names" art="🗂️" back="/" />
      <div className="col">
        <section className="card relative isolate mt-1 flex flex-col items-center overflow-clip px-6 pt-10 pb-8 text-center">
          <span aria-hidden className="absolute -top-16 -left-14 -z-10 size-48 rounded-full bg-butter" />
          <span aria-hidden className="absolute -right-12 top-16 -z-10 size-32 rounded-full bg-lilac" />
          <span aria-hidden className="absolute -right-10 -bottom-20 -z-10 size-40 rounded-full bg-mint" />
          <Art e="👛" size="clamp(96px, 28vw, 128px)" className="animate-floaty" />
          <h1 className="t-title mt-4">Connect Your Wallet</h1>
          <p className="t-body mt-2 max-w-[30ch] !text-[17px]">See your names, your story and your stickers.</p>
          <Btn size="lg" className="mt-6" onClick={onConnect}>
            <Icon name="wallet" className="text-[26px]" /> Connect
          </Btn>
        </section>
      </div>
    </Screen>
  )
}
