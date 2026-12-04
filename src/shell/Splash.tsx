import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { useConnection, useEnsName } from "wagmi"
import { cn } from "cn"
import { Btn, Icon, Mascot } from "@/kit"
import { sfx } from "@/game"
import { shortName } from "@/lib/format"
import { MARK_PARTS, MARK_SOFT, MARK_VIEWBOX, partTransform } from "../../api/_lib/brand"

const SEEN = "records.xyz:welcomed"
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

/** the stage's middle colour and the world's indigo, for the phone's status bar while the film plays */
const STAGE = "#221d4d"
const WORLD = "#5b5bd6"
/** on the dark stage and the indigo world the mark is white, with a sun-yellow bowl */
const FILM_FILL = ["#ffffff", "#ffd23f", "#ffffff", "#ffffff"]
/** where each piece pulls out to before the snap, in the mark's own 32-unit grid */
const PULL = [
  { x: -7, y: -7, r: -28 },
  { x: 8, y: -6, r: 24 },
  { x: -6, y: 8, r: 22 },
  { x: 7, y: 7, r: -26 },
]

/** The R, piece by piece, so the film can pull it apart and snap it back. */
function FilmMark() {
  return (
    <svg viewBox={MARK_VIEWBOX} aria-hidden className="size-full overflow-visible">
      {MARK_PARTS.map((p, i) => (
        <g key={p.d} className="film-piece f-in" style={{ "--px": `${PULL[i].x}px`, "--py": `${PULL[i].y}px`, "--pr": `${PULL[i].r}deg` } as CSSProperties}>
          <path d={p.d} fill={FILM_FILL[i]} stroke={FILM_FILL[i]} strokeWidth={MARK_SOFT} strokeLinejoin="round" transform={partTransform(p.cx, p.cy)} />
        </g>
      ))}
    </svg>
  )
}

/** The big brand shapes around the edges of the indigo world, the same family as the share cards. */
function Shapes() {
  return (
    <div aria-hidden className="film-shapes f-in pointer-events-none absolute inset-0 overflow-hidden">
      <i className="film-drift absolute -top-[12vmin] -left-[16vmin] size-[min(64vmin,30vh)] rounded-br-full bg-sun" style={{ "--d": "9s" } as CSSProperties} />
      <i className="film-drift absolute top-[14vh] -right-[20vmin] h-[60vmin] w-[30vmin] rounded-l-full bg-pink" style={{ "--d": "11s" } as CSSProperties} />
      <i className="film-drift absolute -bottom-[6vmin] -left-[10vmin] size-[46vmin] bg-teal [clip-path:polygon(0_0,0_100%,100%_100%)]" style={{ "--d": "10s" } as CSSProperties} />
      <i className="film-drift absolute -right-[14vmin] -bottom-[14vmin] size-[58vmin] rounded-tl-full bg-primary-d" style={{ "--d": "12s" } as CSSProperties} />
      <i className="film-drift absolute top-[9vh] right-[22vw] size-[7vmin] rounded-full bg-white/90" style={{ "--d": "7s" } as CSSProperties} />
      <i className="film-drift absolute bottom-[5vh] left-[38vw] size-[5vmin] rounded-full border-[1.4vmin] border-sun sm:top-[30vh] sm:bottom-auto sm:left-[22vw]" style={{ "--d": "8s" } as CSSProperties} />
    </div>
  )
}

/**
 * The opening film, on someone's very first visit to this browser, on the home page only: a shared
 * link opens straight onto what was shared, and search engines and link previews never see it.
 *
 * The R sits on a dark stage (the same frame as the phone's launch image), its four pieces pull apart
 * and snap back together, and the snap opens the indigo world through a growing circle. The mark
 * rises into the logo, the mascot springs up to wave, the line arrives, then one button: Let's go.
 * Nothing asks for a wallet. A tap skips to the end; reduced motion shows the end at once. The tap on
 * "Let's go" also switches the app's sounds on (browsers only allow sound after a tap).
 * `?launch-image` renders the first frame, still, for the launch images (scripts/launch-images.cjs).
 */
function Splash() {
  const { search, pathname } = useLocation()
  const still = search.includes("launch-image")
  const [open, setOpen] = useState(() => still || (pathname === "/" && !read(ls(), SEEN) && !isBot()))
  const [skipped, setSkipped] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { address } = useConnection()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const mark = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLSpanElement>(null)

  // the page keeps room for a scrollbar; while the film covers it, give that strip back so the world reaches the edge
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    const was = html.style.scrollbarGutter
    html.style.scrollbarGutter = "auto"
    html.style.overflow = "hidden"
    return () => {
      html.style.scrollbarGutter = was
      html.style.overflow = ""
    }
  }, [open])

  // the phone's status bar follows the film: the dark stage, then the indigo world once the snap opens
  // it (at once when skipped), then the app's cream again
  useEffect(() => {
    if (!open || still) return
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const was = meta.content
    meta.content = skipped || matchMedia("(prefers-reduced-motion: reduce)").matches ? WORLD : STAGE
    const t = setTimeout(() => (meta.content = WORLD), 1100)
    return () => {
      clearTimeout(t)
      meta.content = was
    }
  }, [open, still, skipped])

  // the mark starts in the middle of the stage and ends as the logo's mark: measure the way there
  useLayoutEffect(() => {
    if (!open || still) return
    const place = () => {
      const from = mark.current
      const to = target.current
      const stage = from?.offsetParent as HTMLElement | null
      if (!from || !to || !stage) return
      // from the middle of the stage (where the mark sits before it travels) to the logo's spot
      const s = stage.getBoundingClientRect()
      const b = to.getBoundingClientRect()
      from.style.setProperty("--tx", `${b.left + b.width / 2 - (s.left + s.width / 2)}px`)
      from.style.setProperty("--ty", `${b.top + b.height / 2 - (s.top + s.height / 2)}px`)
      from.style.setProperty("--ts", String(b.width / from.offsetWidth))
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [open, still])

  // past the film, the button pulses now and then
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!open || still) return
    const t = setTimeout(() => setSettled(true), skipped ? 0 : 3100)
    return () => clearTimeout(t)
  }, [open, still, skipped])

  if (!open) return null

  const go = () => {
    sfx.fanfare()
    write(ls(), SEEN)
    setLeaving(true)
    setTimeout(() => setOpen(false), 420)
  }
  // a tap during the film skips to its end; once it has ended, a tap anywhere goes
  const tap = () => (settled ? go() : setSkipped(true))
  const hello = primary.data ? `Hi, ${shortName(primary.data, 16)}!` : "Hi, friend!"

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to records.xyz"
      onClick={still ? undefined : tap}
      className={cn("film fixed inset-0 z-[100] overflow-hidden text-center select-none", still && "film-still", skipped && "film-skip", leaving && "film-leave")}
    >
      {/* the dark stage the film opens on */}
      <div aria-hidden className="film-stage absolute inset-0" />

      {/* the indigo world the snap opens */}
      <div className="film-world f-in absolute inset-0 bg-primary">
        <Shapes />
        <div className="relative z-[1] mx-auto flex h-full w-full max-w-[560px] flex-col items-center justify-center gap-[clamp(10px,2.6vmin,22px)] px-[6vmin] pt-[max(env(safe-area-inset-top),5vh)] pb-[max(env(safe-area-inset-bottom),5vh)]">
          <span role="img" aria-label="records.xyz" className="inline-flex items-center gap-[0.28em] text-[clamp(26px,7.4vmin,40px)] font-semibold leading-none tracking-[-0.01em] text-white">
            {/* where the film's mark lands */}
            <span ref={target} className="inline-block size-[1.15em] shrink-0" />
            <span aria-hidden className="film-word f-in">
              records<span className="text-sun">.xyz</span>
            </span>
          </span>
          <div className="film-mascot f-in my-[1vmin]">
            <Mascot size="min(56vmin, 280px, 28vh)" mood="wave" />
          </div>
          <p className="film-rise f-in text-body font-semibold text-sun sm:text-title3" style={{ "--at": "2.15s" } as CSSProperties}>
            {hello}
          </p>
          <h1 className="text-[clamp(30px,min(9.6vmin,7.4vh),62px)] leading-[1.04] font-semibold text-white">
            {["Level up", "your ENS name."].map((line, i) => (
              <span key={line} className="film-rise f-in block" style={{ "--at": `${2.25 + i * 0.12}s` } as CSSProperties}>
                {line}
              </span>
            ))}
          </h1>
          <div className={cn("film-cta f-in mt-[clamp(18px,5.5vmin,36px)]", !settled && "pointer-events-none")}>
            <Btn size="lg" tone="sun" className={cn("min-w-[min(72vw,320px)]", settled && "animate-pulse-soft")} onClick={(e) => { e.stopPropagation(); go() }}>
              Let's go <Icon name="arrow" className="text-[26px]" />
            </Btn>
          </div>
        </div>
      </div>

      {/* the snap's shockwave, then the mark itself, above both */}
      <i aria-hidden className="film-ring f-in pointer-events-none absolute top-1/2 left-1/2 size-[min(34vmin,150px)] rounded-full border-[3px] border-white" />
      <div ref={mark} aria-hidden className="film-mark f-in pointer-events-none absolute top-1/2 left-1/2 size-[min(34vmin,150px)]">
        <div className="film-punch f-in size-full">
          <FilmMark />
        </div>
      </div>
    </div>
  )
}

export { Splash }
