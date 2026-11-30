import { useState } from "react"
import { Check, ChevronRight, Copy } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Addr, Art, Btn, Chip, Row, Rows, Shelf, Skel, Icon } from "@/kit"
import type { Profile, Social } from "@/lib/ens/profile"
import { textDef } from "@/lib/records"
import type { NameModel } from "../model"
import { ChainBadge, ContentMark, SocialMark, contentTint, socialTint } from "./marks"
import { chainTitle, recordTitle, shortHash, siteFor, siteKind, targetTitle, host } from "./site"
import { Link } from "react-router-dom"
import { REDIRECT_CONTENTHASH } from "@/lib/ens/redirect"
import { contenthashDef, decodeValue } from "@/lib/records"

/** the redirect page, as the profile shows a content hash (ipfs://…) */
const REDIRECT_SITE = decodeValue(contenthashDef, REDIRECT_CONTENTHASH)

/** One social as a chunky card: its brand mark, the network, the handle. Tapping opens it (or copies a Discord name). */
function LinkCard({ s }: { s: Social }) {
  const [copied, setCopied] = useState(false)
  const inner = (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-full text-[24px]" style={{ background: socialTint(s.key) }}>
        <SocialMark keyName={s.key} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="t-small block">{recordTitle(textDef(s.key), 1)}</span>
        <span className="block truncate text-[16px] font-semibold">{s.value}</span>
      </span>
      {s.href ? <ChevronRight className="size-5 shrink-0 text-faint" strokeWidth={2.6} /> : copied ? <Check className="size-5 shrink-0 text-ok" strokeWidth={3} /> : <Copy className="size-[18px] shrink-0 text-faint" strokeWidth={2.4} />}
    </>
  )
  const cls = "press card flex min-h-[72px] min-w-0 items-center gap-3 p-3 pr-4"
  if (s.href) return <a href={s.href} target="_blank" rel="noreferrer" className={cls} title={`${s.label} · ${s.value}`}>{inner}</a>
  return (
    <button
      type="button"
      className={cls}
      onClick={() => {
        navigator.clipboard?.writeText(s.value)
        setCopied(true)
        toast.success(`${recordTitle(textDef(s.key), 1)} name copied`)
        setTimeout(() => setCopied(false), 1400)
      }}
    >
      {inner}
    </button>
  )
}

/** where to find the name around the web */
function LinksShelf({ p }: { p: Profile }) {
  if (!p.socials.length) return null
  return (
    <Shelf title="Links" art="🔗">
      <div className="stagger grid gap-3 sm:grid-cols-2">
        {p.socials.map((s) => (
          <LinkCard key={s.key} s={s} />
        ))}
      </div>
    </Shelf>
  )
}

/** the content hash: what kind of site it is, the hash to copy, and a button that opens it */
function SiteShelf({ p, name }: { p: Profile; name: string }) {
  if (!p.contenthash) return null
  const ch = p.contenthash
  if (ch === REDIRECT_SITE) {
    return (
      <Shelf title="Redirect" art="🪧">
        <Link to={`/${name}/redirect`} className="card press flex items-center gap-3 p-4 sm:p-5">
          <Art e="🪧" size={44} />
          <span className="min-w-0 flex-1">
            <span className="t-h3 block">{p.url ? `Goes to ${p.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : "Redirect on, no destination yet"}</span>
            <span className="t-small block">Visitors of {name} land there</span>
          </span>
          <Icon name="arrow" className="text-[22px] text-soft" />
        </Link>
      </Shelf>
    )
  }
  const site = siteFor(name, ch)
  return (
    <Shelf title="Onchain Site" art="🪐">
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-full text-[28px]" style={{ background: contentTint(ch) }}>
            <ContentMark contenthash={ch} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="t-h3">{siteKind(ch)}</div>
            <div className="t-small mt-0.5 min-w-0">
              <Addr value={ch} label={shortHash(ch)} explorer={false} plain />
            </div>
          </div>
        </div>
        {site ? (
          <Btn block href={site} className="sm:!w-auto">
            <Art e="🚀" size={22} /> Open {siteKind(ch).replace(/ site$/, "")} site
          </Btn>
        ) : (
          <p className="t-small">Opens in ENS-aware browsers.</p>
        )}
      </div>
    </Shelf>
  )
}

/** payment addresses per chain and coin, with proof and primary-name badges */
function PayShelf({ p, m }: { p: Profile; m: NameModel }) {
  if (!p.addresses.length) return null
  return (
    <Shelf title="Where to Pay" art="🪙">
      <Rows className="stagger">
        {p.addresses.map((a) => {
          const title = chainTitle(a.coinType, m.recordsChainId)
          const proven = a.evm && m.consented(a.coinType, a.address)
          const primary = a.evm ? m.primaryFor(a.coinType, a.address) : null
          return (
            <Row
              key={a.coinType}
              lead={<ChainBadge coinType={a.coinType} label={title} />}
              title={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {title}
                  {proven ? (
                    <Chip tone="ok" title={`This wallet signed to say it belongs to ${m.name}`}>
                      <Art e="🤝" size={14} /> Proven
                    </Chip>
                  ) : null}
                  {primary ? (
                    <Chip tone="info" title={`${m.name} is this wallet's primary name on ${primary}`}>
                      <Art e="⭐" size={14} /> Primary on {targetTitle(primary)}
                    </Chip>
                  ) : null}
                </span>
              }
              sub={
                <>
                  <Addr value={a.address} explorer={a.explorer ?? (a.evm ? m.explorer : false)} chars={a.evm ? 4 : 6} className="text-[15px] text-ink" />
                  {a.isDefault && p.fallbackChains.length ? <span className="block">Also used on {p.fallbackChains.map((c) => targetTitle(c)).join(", ")}</span> : null}
                </>
              }
            />
          )
        })}
      </Rows>
    </Shelf>
  )
}

/** text records under keys apps don't read, so nothing is lost */
function OtherShelf({ p }: { p: Profile }) {
  if (!p.other.length) return null
  return (
    <Shelf title="Other Records" art="🗃️">
      <p className="t-small -mt-1 mb-3 px-1">Keys most apps don't read.</p>
      <Rows>
        {p.other.map((o) => {
          const link = /^https?:\/\//i.test(o.value)
          return (
            <Row
              key={o.key}
              lead={<Art e="🗝️" size={28} />}
              title={<span className="mono break-all">{o.key}</span>}
              sub={<span className="line-clamp-3 break-all">{link ? host(o.value) : o.value}</span>}
              href={link ? o.value : undefined}
            />
          )
        })}
      </Rows>
    </Shelf>
  )
}

/** where the data came from */
function SourceLine({ p }: { p: Profile }) {
  if (p.source !== "bigname") return null
  return (
    <p className="t-tiny mt-6 text-center">
      Indexed by{" "}
      {p.indexer === "goldsky" ? (
        <a className="font-semibold text-soft underline decoration-faint underline-offset-2 hover:text-primary" href="https://ens-api.goldsky.com/docs" target="_blank" rel="noreferrer">
          Goldsky
        </a>
      ) : (
        <a className="font-semibold text-soft underline decoration-faint underline-offset-2 hover:text-primary" href="https://bigname.sh" target="_blank" rel="noreferrer">
          bigname
        </a>
      )}
      {p.asOfBlock ? ` · block ${p.asOfBlock.toLocaleString()}` : ""}
    </p>
  )
}

/** shimmering stand-ins for the shelves while the profile loads */
function SectionsSkeleton() {
  return (
    <div className="mt-7">
      <Skel className="mb-3 h-6 w-36" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skel className="h-[72px] !rounded-[28px]" />
        <Skel className="h-[72px] !rounded-[28px]" />
      </div>
      <Skel className="mt-7 mb-3 h-6 w-40" />
      <Skel className={cn("h-[150px] !rounded-[28px]")} />
    </div>
  )
}

export { LinksShelf, SiteShelf, PayShelf, OtherShelf, SourceLine, SectionsSkeleton }
