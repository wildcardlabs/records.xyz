import { useState } from "react"
import { cn } from "cn"

const PAIRS = [
  ["#ffd23f", "#ff9f43"], ["#7c6cf0", "#4dabff"], ["#62cf5c", "#2ed3c6"], ["#ff7eb6", "#ff6b6b"],
  ["#4dabff", "#2ed3c6"], ["#ff9f43", "#ff7eb6"], ["#5b5bd6", "#ff7eb6"], ["#2ed3c6", "#ffd23f"],
]
const hash = (s: string) => [...s.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** The art behind a name or address with no avatar: a soft two-colour gradient picked from the text. */
export function avatarGradient(seed: string) {
  const [a, b] = PAIRS[hash(seed) % PAIRS.length]
  return `radial-gradient(circle at 30% 25%, ${a}, ${b})`
}

/**
 * A round avatar. `src` is the name's avatar url when known; when it's missing or fails to load the
 * avatar is a generated one for the name (DiceBear), or a gradient with its first letter if that fails too
 * (nothing for a bare address).
 * Pass `name` for ENS names so the metadata service is tried when `src` is unknown. `pending` (the
 * avatar record is still being read) holds the plain gradient rather than trying another picture
 * first, so the picture arrives once instead of one replacing another. A picture fades in as it
 * loads, unless the browser already has it. `still` is a kept copy of the picture (a data url) drawn
 * underneath from the first frame, so the real one arrives over an identical image.
 */
function Avatar({ src, name, seed, size = 48, className, ring, pending, still }: { src?: string | null; name?: string | null; seed?: string; size?: number; className?: string; ring?: boolean; pending?: boolean; still?: string }) {
  // the name's own avatar url first; if it fails (or none was given) the ENS metadata service, which
  // resolves avatar records (NFTs, ipfs, offchain names) itself; a name with no avatar at all gets a
  // generated one (DiceBear "waves", seeded with the name, so it's always the same for that name)
  const ens = name && !/^0x/i.test(name) ? name : null
  const meta = ens ? `https://metadata.ens.domains/mainnet/avatar/${ens}` : null
  const dice = ens ? `https://api.dicebear.com/11.x/waves/svg?seed=${encodeURIComponent(ens)}` : null
  const [broken, setBroken] = useState<string[]>([])
  const candidates = (src === undefined ? [meta, dice] : src === null ? [dice] : [src, meta, dice]).filter((u): u is string => !!u && !broken.includes(u))
  const url = pending ? null : (candidates[0] ?? null)
  const [shown, setShown] = useState<string | null>(null)
  const key = seed ?? name ?? "?"
  const showImg = !!url
  const letter = name && !/^0x/i.test(name) ? [...name][0]?.toUpperCase() : ""
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white", ring && "ring-2 ring-white shadow-[var(--shadow)]", className)}
      style={{ width: size, height: size, background: still ? `center / cover no-repeat url("${still}")` : avatarGradient(key), fontSize: size * 0.42 }}
    >
      {showImg ? (
        <img
          src={url!}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          // already in the browser's cache: shown as is, no fade
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0 && shown !== url) setShown(url)
          }}
          onLoad={() => setShown(url)}
          onError={() => setBroken((b) => [...b, url!])}
          className={cn("absolute inset-0 size-full object-cover transition-opacity duration-200", shown === url ? "opacity-100" : "opacity-0")}
        />
      ) : pending || still ? null : (
        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]">{letter}</span>
      )}
    </span>
  )
}

export { Avatar }
