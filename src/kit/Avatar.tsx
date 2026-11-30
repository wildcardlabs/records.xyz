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
 * avatar becomes a gradient with the first letter of `name` (or nothing for a bare address).
 * Pass `name` for ENS names so the metadata service is tried when `src` is unknown.
 */
function Avatar({ src, name, seed, size = 48, className, ring }: { src?: string | null; name?: string | null; seed?: string; size?: number; className?: string; ring?: boolean }) {
  // the name's own avatar url first; if it fails (or none was given) the ENS metadata service, which
  // resolves avatar records (NFTs, ipfs, offchain names) itself
  const meta = name && !/^0x/i.test(name) ? `https://metadata.ens.domains/mainnet/avatar/${name}` : null
  const [broken, setBroken] = useState<string[]>([])
  const candidates = [src === undefined ? null : src, src === null ? null : meta].filter((u): u is string => !!u && !broken.includes(u))
  const url = src === undefined ? (meta && !broken.includes(meta) ? meta : null) : candidates[0] ?? null
  const key = seed ?? name ?? "?"
  const showImg = !!url
  const letter = name && !/^0x/i.test(name) ? [...name][0]?.toUpperCase() : ""
  return (
    <span
      className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white", ring && "ring-4 ring-white shadow-[var(--shadow)]", className)}
      style={{ width: size, height: size, background: avatarGradient(key), fontSize: size * 0.42 }}
    >
      {showImg ? (
        <img src={url!} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken((b) => [...b, url!])} className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]">{letter}</span>
      )}
    </span>
  )
}

export { Avatar }
