import { useMemo, useState } from "react"
import { cn } from "cn"
import { Link } from "react-router-dom"
import { useConnection, useEnsAvatar, useEnsName } from "wagmi"
import { Art, Avatar, Btn, HScroll, Hero, HeroSkel, Icon, Mascot, MascotCircle, Meter, NameText, Rail, Round, Row, Rows, Screen, Sheet, Shelf, Tile } from "@/kit"
import { STICKERS, sfx, useStickers } from "@/game"
import { useShell } from "@/shell/context"
import { useMyNames } from "@/hooks/useMyNames"
import { useAvatarThumb } from "@/lib/thumb"
import { SOON_DAYS, daysUntil, fmtDate, isSoon, shortName } from "@/lib/format"
import type { MyName } from "@/lib/ens/names"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { bySoonest } from "@/features/account/sort"
import { NameRow } from "@/features/account/NameList"
import { type Pending, usePendingRegistrations } from "@/features/register/store"
import { type InstallWay, installQuiet, promptInstall, useInstall } from "@/lib/install"
import { toast } from "sonner"


/** Home: hello, the one big thing to do, your names, and every tool as a tile. */
export default function Home() {
  const { openSearch, openWallet, openSettings } = useShell()
  const { address, isConnected } = useConnection()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const avatar = useEnsAvatar({ name: primary.data ?? undefined, chainId: 1, query: { enabled: !!primary.data, staleTime: 60_000 } })
  const mine = useMyNames(address)
  // soonest expiry first, the same order as the Your Names list
  const names = useMemo(() => bySoonest(mine.data?.names ?? []), [mine.data])
  const [bell, setBell] = useState(false)
  // names that can still be extended here and run out soon (already in soonest-first order)
  const soon = useMemo(() => names.filter((n) => n.expiresAt !== null && isEthSecondLevel(n.name) && isSoon(daysUntil(n.expiresAt)) && !(n.renewBy !== null && daysUntil(n.renewBy) < 0)), [names])
  // registrations started on this device and not finished
  const registering = usePendingRegistrations(isConnected ? address : undefined)
  // not on the home screen yet, where this browser can put it there: the bell's first item
  const install = useInstall()
  // "Not now" takes it off the count; it stays in the list
  const alerts = soon.length + registering.length + (install.way && !install.quiet ? 1 : 0)
  // the big card: your name if you have one, else picking one (when you own names), else looking one up
  // while a connected wallet's primary name (or its names) is first being read there is nothing to
  // say yet: hold the hero's place rather than show "Look Up a Name" and swap it out. On a return
  // visit last time's answers are already here (lib/persist), so this is the first visit only.
  const heroIs: "name" | "primary" | "lookup" | "wait" = primary.data
    ? "name"
    : isConnected && (primary.isLoading || (primary.data === null && mine.isLoading))
      ? "wait"
      : isConnected && names.length > 0
        ? "primary"
        : "lookup"
  // the name, then its avatar record, are read first: hold the placeholder until both are known, so
  // only the final picture is fetched and it comes in once
  const avatarPending = (!!address && primary.isLoading) || (!!primary.data && avatar.isLoading)
  // last visit's copy of your picture, drawn at once under the real one (lib/thumb)
  const still = useAvatarThumb(primary.data, avatar.data)
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id]).length

  return (
    <Screen enter="up">
      {/* hello */}
      <div className="topbar">
        <div className="col topbar-in">
          <button type="button" onClick={openWallet} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={isConnected ? "Your wallet" : "Connect wallet"}>
            {isConnected && address ? (
              <Avatar src={avatar.data ?? (primary.data ? undefined : null)} pending={avatarPending} still={still} name={primary.data ?? null} seed={address} size={56} ring />
            ) : (
              <MascotCircle size={60} mood="wave" />
            )}
            <span className="min-w-0">
              <span className="t-hello block truncate">Hi, {primary.data ? shortName(primary.data, 18) : "friend"}!</span>
              {/* signed out, the greeting is the way in */}
              {isConnected ? (
                <span className="t-body block">What do you want to do?</span>
              ) : (
                <span className="flex items-center gap-1 text-body font-semibold text-primary">
                  <Icon name="wallet" className="text-[20px]" /> Connect wallet
                </span>
              )}
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-2">
            {/* adding the app, and names running out, live behind the bell, with a count */}
            {isConnected || install.way ? (
              <Round label={alerts ? `Notifications: ${alerts}` : "Notifications"} size="sm" onClick={() => { sfx.pop(); setBell(true) }}>
                <Art e="🔔" size={24} />
                {alerts ? (
                  <span className="absolute -top-1 -right-1 grid h-5 min-w-5 animate-popin place-items-center rounded-full bg-alert px-1 text-caption font-bold text-white">{alerts}</span>
                ) : null}
              </Round>
            ) : null}
            <Round label="Settings" size="sm" onClick={openSettings}>
              <Art e="⚙️" size={26} />
            </Round>
          </div>
        </div>
      </div>

      <div className="col">
        {/* the big thing */}
        <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
          {heroIs === "name" ? (
            <Hero visual={<Avatar src={avatar.data ?? undefined} pending={avatarPending} still={still} name={primary.data} size={84} ring className="!size-[clamp(64px,21vw,84px)] animate-floaty" />} title={<NameText name={primary.data ?? ""} />} sub="Your primary name" to={`/${primary.data}`} />
          ) : heroIs === "wait" ? (
            <HeroSkel />
          ) : heroIs === "primary" ? (
            <Hero title="Set Your Primary Name" sub="Apps show it instead of 0x…" to="/primary" />
          ) : (
            <Hero title="Look Up a Name" sub="See its profile, wallets and history" onClick={openSearch} />
          )}
          <Link to="/stickers" onClick={() => sfx.pop()} className="hero sun press !min-h-0 flex-row !justify-start !gap-3 !py-3 sm:!min-h-[128px] sm:!flex-col sm:!justify-center sm:!gap-2 sm:!text-center">
            <Art e="📒" size="clamp(44px, 12vw, 64px)" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:w-full sm:flex-none">
              <b className="text-body font-semibold leading-tight">Sticker Book <span className="font-medium whitespace-nowrap text-soft">{got} of {STICKERS.length}</span></b>
              <Meter value={got} max={STICKERS.length} />
            </span>
          </Link>
        </div>

        {/* your names */}
        {isConnected && names.length > 0 ? (
          <Shelf title="Your Names" art="🗂️" action={<Link to="/account" className="text-primary">See all{names.length > SHELF_MAX ? ` ${names.length}` : ""}</Link>}>
            <NameShelf names={names} />
          </Shelf>
        ) : isConnected && mine.isLoading ? (
          // first visit with this wallet: the shelf's place, so Quick Actions doesn't jump down
          <Shelf title="Your Names" art="🗂️">
            <ShelfSkel />
          </Shelf>
        ) : null}

        {/* every tool */}
        <Shelf title="Quick Actions" art="🕹️">
          <Rail three>
            {/* the same six tools in the same order for everyone, signed in or not */}
            <Tile art="🔍" title="Look Up" tint="lilac" onClick={openSearch} />
            <Tile art="🗂️" title="Your Names" tint="mint" to="/account" />
            <Tile art="⭐" title="Primary Name" tint="butter" to="/primary" />
            <Tile art="✨" title="Register a Name" tint="aqua" to="/register" />
            <Tile art="🗓️" title="Extend a Name" tint="peach" to="/renew" />
            <Tile art="🏗️" title="Contract Names" tint="ice" to="/contract-names" />
          </Rail>
        </Shelf>
      </div>

      <Sheet open={bell} onOpenChange={setBell} title="Notifications" art="🔔">
        <Notifications names={soon} registering={registering} install={install.way} quiet={install.quiet} onDone={() => setBell(false)} />
      </Sheet>

    </Screen>
  )
}

/** What the bell holds: names that have expired (and can still be extended), then names running out soon. */
function Notifications({ names, registering, install, quiet, onDone }: { names: MyName[]; registering: Pending[]; install: InstallWay; quiet: boolean; onDone: () => void }) {
  if (!names.length && !registering.length && !install) {
    return (
      <div className="flex flex-col items-center pt-2 pb-6 text-center">
        <Mascot size={110} mood="happy" />
        <p className="t-h3 mt-3">You're all caught up</p>
        <p className="t-small mt-1">None of your names run out in the next {SOON_DAYS} days.</p>
      </div>
    )
  }
  const expired = names.filter((n) => daysUntil(n.expiresAt!) < 0)
  const expiring = names.filter((n) => daysUntil(n.expiresAt!) >= 0)
  const group = (title: string, art: string, list: MyName[]) =>
    list.length ? (
      <div>
        <p className="mb-2 flex items-center gap-2 px-1 text-sub font-semibold"><Art e={art} size="1.3em" /> {title}</p>
        <Rows className="!shadow-none !bg-paper">
          {list.map((n) => (
            <Row key={`${n.chainId}:${n.name}`} lead={<Avatar name={n.name} size={44} />} title={<NameText name={shortName(n.name, 24)} />} sub={lifeLine(n)} end={<Btn size="sm" tone="sun" to={`/renew/${n.name}`}>Extend</Btn>} />
          ))}
        </Rows>
      </div>
    ) : null
  return (
    <div className="grid gap-5 pb-4">
      {install ? <AddToHome way={install} quiet={quiet} onDone={onDone} /> : null}
      {registering.length ? (
        <div>
          <p className="mb-2 flex items-center gap-2 px-1 text-sub font-semibold"><Art e="✨" size="1.3em" /> Finish registering</p>
          <Rows className="!shadow-none !bg-paper">
            {registering.map((p) => (
              <Row key={p.name} lead={<Avatar name={p.name} size={44} />} title={<NameText name={shortName(p.name, 24)} />} sub={reservedLine(p)} end={<Btn size="sm" tone="green" to={`/register/${p.name}`}>Finish</Btn>} />
            ))}
          </Rows>
        </div>
      ) : null}
      {group("Expired", "⌛", expired)}
      {group("Expiring soon", "⏰", expiring)}
    </div>
  )
}

/**
 * Putting records.xyz on the home screen (lib/install). Where the browser offers an install dialog,
 * "Add" opens it; on iPhone and iPad, where only Share does it, "How" shows the three taps.
 */
function AddToHome({ way, quiet, onDone }: { way: NonNullable<InstallWay>; quiet: boolean; onDone: () => void }) {
  const [steps, setSteps] = useState(false)
  const phone = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches
  const add = async () => {
    sfx.pop()
    if (way === "ios") return setSteps((s) => !s)
    if (await promptInstall()) {
      sfx.yay()
      toast.success("Added! Open records.xyz from your home screen.")
      onDone()
    }
  }
  return (
    <div>
      <Rows className="!shadow-none !bg-paper">
        <Row
          lead={<img src="/icons/icon-192.png" alt="" className="size-11 rounded-[11px]" />}
          title={phone ? "Add to Home Screen" : "Install the app"}
          sub="Opens full screen in one tap, like an app"
          end={<Btn size="sm" tone={steps ? "white" : "primary"} onClick={() => void add()}>{way === "ios" ? (steps ? "Hide" : "How") : "Add"}</Btn>}
        />
      </Rows>
      {steps ? (
        <ol className="mt-3 grid gap-2.5 rounded-inner bg-paper p-4 text-sub font-medium animate-rise">
          <li className="flex items-center gap-3">
            <Step n={1} />
            <span>
              Tap <Icon name="share" className="-mt-1 inline text-[20px] text-primary" /> <b className="font-semibold">Share</b>
              <span className="block text-small text-soft">In Safari, it may be under •••</span>
            </span>
          </li>
          <li className="flex items-center gap-3">
            <Step n={2} />
            <span>Choose <Icon name="add-home" className="-mt-1 inline text-[20px] text-primary" /> <b className="font-semibold">Add to Home Screen</b></span>
          </li>
          <li className="flex items-center gap-3">
            <Step n={3} />
            <span>Tap <b className="font-semibold">Add</b></span>
          </li>
        </ol>
      ) : null}
      {/* off the bell's count only: it stays here for whenever they want it */}
      {quiet ? null : (
        <button type="button" className="hit mt-2 px-1 text-small font-semibold text-soft" onClick={() => { sfx.pop(); installQuiet(); onDone() }}>
          Not now
        </button>
      )}
    </div>
  )
}

const Step = ({ n }: { n: number }) => <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lilac text-small font-bold text-primary-d">{n}</span>

/** a reservation lasts a day from its commit (the registrar's MAX_COMMITMENT_AGE) */
function reservedLine(p: Pending) {
  if (!p.committedAt) return "Started on this device. Pick it up where you left off."
  const left = Number(p.committedAt) + 86_400 - Date.now() / 1000
  if (left <= 0) return "The reservation ran out. Reserve it again; nothing was paid."
  const h = Math.floor(left / 3600)
  return h >= 1 ? `Reserved. Register it in the next ${h} ${h === 1 ? "hour" : "hours"}.` : "Reserved. Register it within the hour."
}

/** How long a name has left, the same words as its row in Your Names. */
function lifeLine(n: MyName) {
  const days = daysUntil(n.expiresAt!)
  // the date never splits over two lines
  if (days < 0) return n.renewBy !== null ? `Expired · extend by ${fmtDate(n.renewBy).replace(/ /g, "\u00a0")}` : "Expired"
  if (days === 0) return "Expires today"
  return `${days} ${days === 1 ? "day" : "days"} left`
}

/**
 * How many names the home shelf carries: four pages of three on a phone, two views of two columns
 * on a wide screen. Few people swipe past the first pages of a carousel, and past this a list is
 * better: the rest are a tap away in Your Names, which searches and sorts.
 */
const SHELF_MAX = 12
const PER_PAGE = 3

/**
 * Your names as a paged shelf, the way app stores list apps: columns of three rows that swipe
 * sideways, the next column peeking in so there is plainly more. Soonest to run out first.
 */
/** three rows where the names will be, the height of one shelf page */
function ShelfSkel() {
  return (
    <ul aria-hidden className="rows !shadow-none">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <span className="skel size-11 !rounded-full" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="skel h-4 w-2/5" />
            <span className="skel h-3 w-1/4" />
          </span>
        </li>
      ))}
    </ul>
  )
}

function NameShelf({ names }: { names: MyName[] }) {
  const shown = names.slice(0, SHELF_MAX)
  const pages: MyName[][] = []
  for (let i = 0; i < shown.length; i += PER_PAGE) pages.push(shown.slice(i, i + PER_PAGE))
  // a single page needs no carousel: it takes the full width
  const one = pages.length === 1
  return (
    <HScroll className="[--gap:12px]" aria-label="your names">
      {pages.map((page, i) => (
        <ul key={i} className={cn("rows self-start !shadow-none", one ? "w-full" : "w-[min(86%,400px)] sm:w-[calc((100%-12px)/2)]")}>
          {page.map((n) => (
            <NameRow key={`${n.chainId}:${n.name}`} n={n} onlyWhenDue />
          ))}
        </ul>
      ))}
    </HScroll>
  )
}

