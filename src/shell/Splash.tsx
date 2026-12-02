import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { useConnection, useEnsName } from "wagmi"
import { cn } from "cn"
import { Art, Btn, EnsMark, Icon, Mascot } from "@/kit"
import { sfx } from "@/game"
import { useShell } from "./context"
import { shortName } from "@/lib/format"

const SEEN = "records.xyz:welcomed"
const ONBOARDED = "records.xyz:onboarded"
const read = (store: Storage | undefined, key: string) => {
  try {
    return store?.getItem(key) ?? null
  } catch {
    return null
  }
}
const write = (store: Storage | undefined, key: string) => {
  try {
    store?.setItem(key, "1")
  } catch {
    /* private mode: show it again next time, that's fine */
  }
}
const ls = () => (typeof window === "undefined" ? undefined : window.localStorage)
/** search engines and link previews read the page itself; a welcome screen over it hides what it's about */
const isBot = () => typeof navigator !== "undefined" && /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|lighthouse|headless/i.test(navigator.userAgent)

/** The cream page with soft coloured blobs that both screens sit on. */
function Blobs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <i className="absolute -top-[18vmin] -left-[22vmin] size-[62vmin] rounded-full bg-butter" />
      <i className="absolute top-[12vh] -right-[16vmin] size-[44vmin] rounded-full bg-lilac" />
      <i className="absolute -bottom-[16vmin] -left-[20vmin] size-[52vmin] rounded-full bg-mint" />
      <i className="absolute right-[-9vmin] bottom-[7vh] size-[30vmin] rounded-full bg-rose" />
    </div>
  )
}

/** The middle of the splash: wordmark, the big picture in a white circle, the greeting. */
function Welcome({ hello, still }: { hello: string; still?: boolean }) {
  return (
    <>
      <p className="text-body sm:text-title3 font-semibold tracking-[.02em] text-primary">records.xyz</p>
      {/* the mascot stands in the scene, its shadow on the page, rather than framed in a circle */}
      <Mascot size="min(50vmin, 260px)" mood={still ? "idle" : "wave"} still={still} className="my-[1vmin]" />
      <h1 className="text-[clamp(34px,9.5vmin,64px)] leading-[1.05] font-semibold">{hello}</h1>
      <p className="max-w-[20em] text-body sm:text-title3 leading-snug text-soft">
        Level up your <EnsMark className="mx-[0.1em]" /> name.
      </p>
    </>
  )
}

/**
 * Bazoo's opening: the splash, then (first time only) how you want to start.
 *
 * Only on someone's very first visit to this browser, and only on the home page: a shared link opens
 * straight onto what was shared, and search engines and link previews never see it. It
 * welcomes them, the tap on "Let's go" switches the app's sounds on (browsers only allow sound
 * after a tap), and then it gets out of the way of whatever page they opened. `?launch-image`
 * renders it still, without the button, for the phone launch images (scripts/launch-images.cjs).
 */
function Splash() {
  const { search, pathname } = useLocation()
  const still = search.includes("launch-image")
  // only on the home page: a shared link to a name or a page opens straight onto it
  const [stage, setStage] = useState<"splash" | "pick" | "done">(() => (still || (pathname === "/" && !read(ls(), SEEN) && !isBot()) ? "splash" : "done"))
  const [leaving, setLeaving] = useState(false)
  const { address, isConnected } = useConnection()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const { openWallet, openSearch } = useShell()

  // the page keeps room for a scrollbar; while the splash covers it, give that strip back so the blobs reach the edge
  useEffect(() => {
    if (stage === "done") return
    const html = document.documentElement
    const was = html.style.scrollbarGutter
    html.style.scrollbarGutter = "auto"
    html.style.overflow = "hidden"
    return () => {
      html.style.scrollbarGutter = was
      html.style.overflow = ""
    }
  }, [stage])

  if (stage === "done") return null

  const close = () => {
    setLeaving(true)
    setTimeout(() => setStage("done"), 280)
  }
  const start = () => {
    sfx.fanfare()
    write(ls(), SEEN)
    if (!read(ls(), ONBOARDED) && !isConnected) setStage("pick")
    else close()
  }
  const pick = (how: "wallet" | "look") => {
    write(ls(), ONBOARDED)
    sfx.pop()
    close()
    setTimeout(how === "wallet" ? openWallet : openSearch, 320)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={stage === "splash" ? "Welcome" : "How do you want to start?"}
      onClick={stage === "splash" && !still ? start : undefined}
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-[clamp(10px,2.8vmin,22px)] overflow-hidden bg-paper px-[6vmin] text-center transition-opacity duration-300",
        leaving && "opacity-0"
      )}
    >
      <Blobs />
      <div className="relative z-[1] flex w-full flex-col items-center gap-[clamp(10px,2.8vmin,22px)]">
        {stage === "splash" ? (
          <>
            <Welcome hello={primary.data ? `Hi, ${shortName(primary.data, 16)}!` : "Hi, friend!"} still={still} />
            {still ? null : (
              <Btn size="lg" className="mt-[2vmin] min-w-[min(72vw,320px)] animate-pulse-soft" onClick={(e) => { e.stopPropagation(); start() }}>
                Let's go <Icon name="arrow" className="text-[26px]" />
              </Btn>
            )}
          </>
        ) : (
          <div className="flex w-full max-w-[560px] flex-col items-center gap-6 animate-rise">
            <Mascot size="clamp(90px, 26vmin, 140px)" mood="think" />
            <h1 className="-mt-2 text-[clamp(30px,8vmin,48px)] leading-tight font-semibold">How do you want to start?</h1>
            <div className="grid w-full auto-rows-fr grid-cols-2 gap-[clamp(12px,3.4vmin,20px)]">
              <button type="button" onClick={() => pick("wallet")} className="press flex min-h-[clamp(210px,56vw,300px)] flex-col items-center justify-center gap-3 rounded-card bg-butter p-3 sm:p-4">
                <Art e="👛" size="clamp(64px, 20vmin, 110px)" />
                {/* both titles break the same way: two lines on phones, one on wider screens */}
                <span className="text-body sm:text-title3 leading-tight font-semibold">
                  <span className="block sm:inline">Connect</span> a Wallet
                </span>
                <span className="t-small whitespace-nowrap">Edit your names</span>
              </button>
              <button type="button" onClick={() => pick("look")} className="press flex min-h-[clamp(210px,56vw,300px)] flex-col items-center justify-center gap-3 rounded-card bg-lilac p-3 sm:p-4">
                <Art e="🔍" size="clamp(64px, 20vmin, 110px)" />
                <span className="text-body sm:text-title3 leading-tight font-semibold">
                  <span className="block sm:inline">Look Up</span> a Name
                </span>
                <span className="t-small whitespace-nowrap">See any name</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export { Splash }
