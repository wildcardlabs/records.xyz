import * as React from "react"
import { cn } from "cn"
import { Art, Avatar, Skel, defaultBanner } from "@/kit"
import type { Profile } from "@/lib/ens/profile"
import { SocialMark, socialTint } from "./marks"
import { host, isHexColor, webHref } from "./site"

/** The wide strip across the top: the header image, else the theme colour, else the name's generated banner. */
function Banner({ src, theme, seed, className }: { src: string | null; theme: string | null; /** the name, for its generated banner */ seed?: string; className?: string }) {
  const [broken, setBroken] = React.useState<string | null>(null)
  const color = isHexColor(theme) ? theme.trim() : null
  const wash = color ? `linear-gradient(120deg, ${color}, color-mix(in srgb, ${color} 45%, var(--paper)))` : "linear-gradient(120deg, var(--lilac), var(--butter))"
  const pic = src ?? (!color && seed ? defaultBanner(seed) : null)
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: wash }}>
      {pic && broken !== pic ? <img src={pic} alt="" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" onError={() => setBroken(pic)} /> : null}
    </div>
  )
}

type CardProps = {
  name: string
  profile: Profile | undefined
  loading?: boolean
  /** urls to draw; default to the published profile's */
  avatarSrc?: string | null
  headerSrc?: string | null
  /** smaller, for the live preview while dressing up */
  compact?: boolean
  /** chips under the bio */
  chips?: React.ReactNode
  className?: string
}

/**
 * Who the name is at a glance: banner, picture, display name, name, bio, location and website.
 * The compact form (the live preview while editing) also shows each social as a round mark.
 */
function ProfileCard({ name, profile: p, loading, avatarSrc, headerSrc, compact, chips, className }: CardProps) {
  const avatar = avatarSrc !== undefined ? avatarSrc : p?.avatarUrl ?? null
  const size = compact ? 72 : 116
  return (
    <section className={cn("card relative overflow-hidden", className)}>
      {loading ? <Skel className={cn("!rounded-none", compact ? "h-24" : "h-28 sm:h-36")} /> : <Banner src={headerSrc ?? null} theme={p?.theme ?? null} seed={name} className={compact ? "h-24" : "h-28 sm:h-36"} />}
      <div className="flex flex-col items-center px-5 pb-6 text-center" style={{ marginTop: -size / 2 }}>
        {loading ? (
          <Skel className="!rounded-full" style={{ width: size, height: size }} />
        ) : (
          <Avatar key={avatar ?? "none"} src={avatar} name={name} size={size} className="animate-popin" />
        )}
        {p?.displayName && p.displayName !== name ? <div className="t-h3 mt-3 max-w-full break-words text-soft">{p.displayName}</div> : null}
        <h1 className={cn("max-w-full break-all", compact ? "t-h2 mt-1.5" : "t-title mt-2", !(p?.displayName && p.displayName !== name) && "mt-3")}>{name}</h1>
        {loading ? (
          <div className="mt-3 flex flex-col items-center gap-2">
            <Skel className="h-4 w-60 max-w-[70vw]" />
            <Skel className="h-4 w-40" />
          </div>
        ) : p?.description ? (
          <p className={cn("mt-2 max-w-[44ch] whitespace-pre-line break-words text-ink/80", compact ? "line-clamp-3 text-sub" : "text-body leading-snug")}>{p.description}</p>
        ) : null}
        {!loading && (p?.location || p?.url || chips) ? (
          <div className="mt-4 flex max-w-full flex-wrap justify-center gap-2">
            {p?.location ? (
              <span className="chip white max-w-full">
                <Art e="📍" size={16} /> <span className="truncate">{p.location}</span>
              </span>
            ) : null}
            {p?.url ? (
              <a href={webHref(p.url)} target="_blank" rel="noreferrer" className="chip white press max-w-full !text-primary">
                <Art e="🌐" size={16} /> <span className="truncate">{host(p.url)}</span>
              </a>
            ) : null}
            {chips}
          </div>
        ) : null}
        {compact && p && p.socials.length > 0 ? (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {p.socials.map((s) => (
              <span key={s.key} title={`${s.label} · ${s.value}`} className="grid size-10 place-items-center rounded-full text-title3 animate-popin" style={{ background: socialTint(s.key) }}>
                <SocialMark keyName={s.key} />
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export { ProfileCard, Banner }
