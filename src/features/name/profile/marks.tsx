import type * as React from "react"
import { cn } from "cn"
import {
  siBitcoin, siBnbchain, siCardano, siCoinbase, siDiscord, siDogecoin, siEthereum, siFarcaster, siGithub, siIpfs,
  siLitecoin, siOptimism, siPolkadot, siPolygon, siReddit, siRipple, siSolana, siSui, siSwarm, siTelegram, siTon, siTorproject, siX,
} from "simple-icons"
import { Art } from "@/kit"
import { COIN_TYPE_DEFAULT, chainIdForCoinType, coinMeta } from "@/lib/records"

type Brand = { path: string; title: string; hex: string }

/**
 * A brand's own colour from simple-icons, except near-black marks (X, GitHub, Ethereum), which
 * take the page's ink so they sit in the palette.
 */
function brandColor(hex: string): string {
  const n = parseInt(hex, 16)
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
  return lum < 70 ? "var(--ink)" : `#${hex}`
}

/** a simple-icons mark in its brand colour */
function Mark({ icon, className, color }: { icon: { path: string; title: string }; className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={icon.title} className={cn("size-[1em] shrink-0", className)} style={color ? { color } : undefined} fill="currentColor">
      <path d={icon.path} />
    </svg>
  )
}

/** Base's round mark (simple-icons has none) in Coinbase blue */
const BASE: Brand = { title: "Base", hex: siCoinbase.hex, path: "M11.986 24C18.62 24 24 18.627 24 12S18.62 0 11.986 0C5.69 0 .524 4.837 0 10.993h15.86v2.014H0C.524 19.163 5.69 24 11.986 24Z" }

/** LinkedIn's "in", drawn as an outline (simple-icons dropped it) */
function LinkedIn({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label="LinkedIn" className={cn("size-[1em] shrink-0 text-sky", className)} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  )
}

const SOCIAL: Record<string, Brand> = {
  "com.twitter": siX,
  "com.github": siGithub,
  "xyz.farcaster": siFarcaster,
  "org.telegram": siTelegram,
  "com.discord": siDiscord,
  "com.reddit": siReddit,
}

/** The mark for a social or link record key: the brand's logo, or a 3D picture for web and email. */
function SocialMark({ keyName, className }: { keyName: string; className?: string }) {
  const brand = SOCIAL[keyName]
  if (brand) return <Mark icon={brand} color={brandColor(brand.hex)} className={className} />
  if (keyName === "com.linkedin") return <LinkedIn className={className} />
  if (keyName === "email") return <Art e="✉️" className={className} />
  if (keyName === "url") return <Art e="🌐" className={className} />
  return <Art e="🔗" className={className} />
}

/** a soft tint of a social's brand colour, for the circle behind its mark */
function socialTint(keyName: string): string {
  const brand = SOCIAL[keyName]
  if (brand) return `color-mix(in srgb, ${brandColor(brand.hex)} 13%, white)`
  if (keyName === "com.linkedin") return "var(--ice)"
  if (keyName === "email") return "var(--rose)"
  return "var(--ice)"
}

const CHAIN_BRANDS: Record<number, Brand> = { 1: siEthereum, 10: siOptimism, 137: siPolygon, 8453: BASE, 56: siBnbchain }
const COIN_BRANDS: Record<string, Brand> = { btc: siBitcoin, sol: siSolana, ltc: siLitecoin, doge: siDogecoin, ada: siCardano, dot: siPolkadot, xrp: siRipple, ton: siTon, sui: siSui, bnb: siBnbchain }
const LETTER_TINTS = ["var(--lilac)", "var(--ice)", "var(--mint)", "var(--peach)", "var(--aqua)", "var(--butter)"]

/**
 * A round badge for a payment address's chain or coin: its logo where one exists, a globe for the
 * ENSIP-19 default, else the chain's first letter on a pastel.
 */
function ChainBadge({ coinType, size = 44, label }: { coinType: number; size?: number; label: string }) {
  const style: React.CSSProperties = { width: size, height: size, fontSize: size * 0.5 }
  if (coinType === COIN_TYPE_DEFAULT) {
    return (
      <span className="grid shrink-0 place-items-center rounded-full bg-aqua" style={style}>
        <Art e="🌈" size={size * 0.62} />
      </span>
    )
  }
  const chainId = chainIdForCoinType(coinType)
  const brand = (chainId !== null && CHAIN_BRANDS[chainId]) || COIN_BRANDS[coinMeta(coinType).name]
  if (brand) {
    return (
      <span className="grid shrink-0 place-items-center rounded-full" style={{ ...style, background: `color-mix(in srgb, ${brandColor(brand.hex)} 13%, white)` }}>
        <Mark icon={brand} color={brandColor(brand.hex)} />
      </span>
    )
  }
  const tint = LETTER_TINTS[[...label].reduce((h, c) => h + c.charCodeAt(0), 0) % LETTER_TINTS.length]
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-ink" style={{ ...style, background: tint, fontSize: size * 0.42 }} aria-hidden>
      {/^chain\s/i.test(label) ? "#" : [...label][0]?.toUpperCase()}
    </span>
  )
}

/** the mark for a content hash: IPFS, Swarm, Tor or TON where known, a globe otherwise */
function ContentMark({ contenthash, className }: { contenthash: string; className?: string }) {
  const scheme = contenthash.split(":")[0].toLowerCase()
  const brand = scheme === "ipfs" || scheme === "ipns" ? siIpfs : scheme === "bzz" ? siSwarm : scheme.startsWith("onion") ? siTorproject : scheme === "ton" ? siTon : null
  if (brand) return <Mark icon={brand} color={brandColor(brand.hex)} className={className} />
  return <Art e="🪐" className={className} />
}

/** the circle tint behind a content mark */
function contentTint(contenthash: string): string {
  const scheme = contenthash.split(":")[0].toLowerCase()
  const brand = scheme === "ipfs" || scheme === "ipns" ? siIpfs : scheme === "bzz" ? siSwarm : scheme.startsWith("onion") ? siTorproject : scheme === "ton" ? siTon : null
  return brand ? `color-mix(in srgb, ${brandColor(brand.hex)} 14%, white)` : "var(--aqua)"
}

export { SocialMark, socialTint, ChainBadge, ContentMark, contentTint }
