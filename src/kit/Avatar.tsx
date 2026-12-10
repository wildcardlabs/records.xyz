import { useState } from "react"
import { cn } from "cn"

const PAIRS = [
  ["#ffd23f", "#ff9f43"], ["#7c6cf0", "#4dabff"], ["#62cf5c", "#2ed3c6"], ["#ff7eb6", "#ff6b6b"],
  ["#4dabff", "#2ed3c6"], ["#ff9f43", "#ff7eb6"], ["#5b5bd6", "#ff7eb6"], ["#2ed3c6", "#ffd23f"],
]
/** the placeholder circle's colour (the same as .skel's), behind a picture while it fades in */
const PLACEHOLDER = "#efe9f7"
const hash = (s: string) => [...s.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** The art behind a name or address with no avatar: a soft two-colour gradient picked from the text. */
export function avatarGradient(seed: string) {
  const [a, b] = PAIRS[hash(seed) % PAIRS.length]
  return `radial-gradient(circle at 30% 25%, ${a}, ${b})`
}

/**
 * What each name's avatar turned out to be this session (the url that loaded, and the record url it
 * was asked for as, if one was given), and the urls that failed. Every avatar of a name shares them,
 * so opening a name from a list shows the same picture at once rather than fetching it again, and a
 * missing picture is asked for once, not per avatar.
 */
const seen = new Map<string, { url: string; asked: string | null | undefined }>()
const failed = new Set<string>()
/** every picture url that has loaded this session: it shows at once, with no fade */
const loaded = new Set<string>()
/** a picture for this name has already shown this session */
export const avatarKnown = (name: string | null | undefined) => !!name && seen.has(name.toLowerCase())

/**
 * The banner a name shows when it has no header picture (and no banner colour): DiceBear "glass",
 * gently animated, seeded with the name (or address) so it's always the same for that name.
 */
export const defaultBanner = (seed: string) => `https://api.dicebear.com/11.x/glass/svg?animation=true&animationSpeed=2&seed=${encodeURIComponent(seed.toLowerCase())}`

/**
 * A round avatar. `src` is the name's avatar url when known; when it's missing or fails to load the
 * avatar is a generated one for the name (DiceBear), or a gradient with its first letter if that fails too.
 * A bare address (as `name` or `seed`, with no name) gets a DiceBear one seeded with the address. While the picture is on its way it's a placeholder circle, and the
 * picture fades in once; attempts that fail on the way never show.
 * Pass `name` for ENS names so the metadata service is tried when `src` is unknown. `pending` (the
 * avatar record is still being read) holds the placeholder rather than trying another picture
 * first. A picture fades in as it loads, unless the browser already has it. `still` is a kept copy of the picture (a data url) drawn
 * underneath from the first frame, so the real one arrives over an identical image. A picture this
 * name already showed (see `seen`) is reused as is when nothing newer is asked for; when a different
 * record url is asked for, it loads over the remembered one, so a changed picture fades in and an
 * unchanged one shows no change.
 */
function Avatar({ src, name, seed, size = 48, className, ring, pending, still }: { src?: string | null; name?: string | null; seed?: string; size?: number; className?: string; ring?: boolean; pending?: boolean; still?: string }) {
  // the name's own avatar url first; if it fails (or none was given) the ENS metadata service, which
  // resolves avatar records (NFTs, ipfs, offchain names) itself; a name with no avatar at all gets a
  // generated one (DiceBear "waves", seeded with the name, so it's always the same for that name)
  const ens = name && !/^0x/i.test(name) ? name : null
  const meta = ens ? `https://metadata.ens.domains/mainnet/avatar/${ens}` : null
  // a bare address (no name) gets one too, seeded with the address
  const addr = !ens ? [name, seed].find((s): s is string => !!s && /^0x[0-9a-fA-F]{40}$/.test(s))?.toLowerCase() : undefined
  const diceSeed = ens ?? addr
  const dice = diceSeed ? `https://api.dicebear.com/11.x/waves/svg?seed=${encodeURIComponent(diceSeed)}` : null
  const [broken, setBroken] = useState<string[]>([])
  const candidates = (src === undefined ? [meta, dice] : src === null ? [dice] : [src, meta, dice]).filter((u): u is string => !!u && !broken.includes(u) && !failed.has(u))
  const known = ens ? seen.get(ens.toLowerCase()) : undefined
  // reuse what showed before unless a different picture is asked for: a record url other than the
  // one it showed for, or no picture (null) where it showed a real one
  const reuse = !!known && (src === undefined || src === known.asked || (src === null && known.url === dice))
  const url = reuse ? known!.url : pending ? (known?.url ?? null) : (candidates[0] ?? null)
  // the remembered picture underneath while another one loads over it
  const under = known && known.url !== url ? known.url : undefined
  const [shown, setShown] = useState<string | null>(() => (url && loaded.has(url) ? url : null))
  const key = seed ?? name ?? "?"
  const showImg = !!url
  const letter = name && !/^0x/i.test(name) ? [...name][0]?.toUpperCase() : ""
  // until the final picture is in, a placeholder: no stand-in picture or letter that then gets
  // replaced (a kept copy or a remembered picture is the same picture, so it shows at once)
  const waiting = !still && !under && (!!pending || (showImg && shown !== url))
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white", waiting && "skel !rounded-full", ring && "ring-2 ring-white shadow-[var(--shadow)]", className)}
      style={{
        width: size,
        height: size,
        // behind a picture: the kept copy, the remembered picture, or the placeholder's own colour while
        // the picture fades in. The coloured circle is only for when there is no picture at all.
        background: waiting ? undefined : still ? `center / cover no-repeat url("${still}")` : under ? `center / cover no-repeat url("${under}"), ${PLACEHOLDER}` : showImg ? PLACEHOLDER : avatarGradient(key),
        fontSize: size * 0.42,
      }}
    >
      {showImg ? (
        <img
          src={url!}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          // already in the browser's cache: shown as is, no fade
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0 && shown !== url) {
              loaded.add(url!)
              setShown(url)
            }
          }}
          onLoad={() => {
            loaded.add(url!)
            setShown(url)
            // remember which record url this picture answers for (kept when this avatar didn't say)
            if (ens) seen.set(ens.toLowerCase(), { url: url!, asked: src !== undefined ? src : known?.url === url ? known.asked : undefined })
          }}
          onError={() => {
            failed.add(url!)
            setBroken((b) => [...b, url!])
          }}
          className={cn("absolute inset-0 size-full object-cover transition-opacity duration-200", shown === url ? "opacity-100" : "opacity-0")}
        />
      ) : pending || still || under ? null : (
        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]">{letter}</span>
      )}
    </span>
  )
}

export { Avatar }
