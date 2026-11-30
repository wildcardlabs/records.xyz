import * as React from "react"
import { Check, Plus, Search, X } from "lucide-react"
import { cn } from "cn"
import { Art, Avatar, Btn, Chip, Dots, Icon, Round, Skel, Tile } from "@/kit"
import { sfx } from "@/game"
import { canonicalKey, withLabel } from "@/lib/ens/profile"
import { COIN_TYPE_DEFAULT, type RecordDef, addressDef, contenthashDef, isEvmCoinType, searchDefs, textDef } from "@/lib/records"
import type { NameModel } from "../model"
import { ProfileCard, Banner } from "./ProfileCard"
import { ChainBadge, ContentMark, SocialMark, contentTint, socialTint } from "./marks"
import { isHexColor, recordTitle, sentence, siteFor, siteKind } from "./site"
import { STEPS, type StepId, type Wardrobe, addableIds, stepOf } from "./wardrobe"

const ART: Record<string, string> = {
  name: "🏷️", description: "📝", avatar: "🖼️", header: "🏞️", location: "📍", timezone: "🕰️", keywords: "🔖", notice: "📣",
}
const TEXTAREA = new Set(["text:description", "text:notice", "abi:1"])
const PLACEHOLDER: Record<string, string> = {
  "text:name": "How you'd like to be called",
  "text:description": "A line or two about you",
  "text:avatar": "https://… or ipfs://…",
  "text:header": "https://… a wide picture",
  "text:location": "Lisbon",
  "text:url": "https://…",
  "text:keywords": "design, music, ethereum",
  "text:notice": "A note shown with the name",
  "contenthash": "ipfs://…",
  "abi:1": "0x…",
}

/** the round picture in front of a field: a brand mark, a chain badge or a 3D picture */
function FieldMark({ def, title }: { def: RecordDef; title: string }) {
  if (def.kind === "address") return <ChainBadge coinType={def.arg as number} size={30} label={title} />
  if (def.kind === "contenthash") {
    return (
      <span className="grid size-[30px] place-items-center rounded-full text-[16px]" style={{ background: "var(--aqua)" }}>
        <Art e="🪐" />
      </span>
    )
  }
  if (def.kind === "text") {
    const key = def.arg as string
    const art = ART[key]
    if (art) return <Art e={art} size={28} />
    if (["url", "email"].includes(key) || key.includes(".")) {
      return (
        <span className="grid size-[30px] place-items-center rounded-full text-[16px]" style={{ background: socialTint(key) }}>
          <SocialMark keyName={key} />
        </span>
      )
    }
    return <Art e="🗝️" size={26} />
  }
  return <Art e={def.kind === "abi" ? "📜" : "🧩"} size={26} />
}

/** One record as a big friendly field: its picture, its name, what's staged, and any problem. */
function RecordField({ def, w, m, focus }: { def: RecordDef; w: Wardrobe; m: NameModel; focus?: boolean }) {
  const id = def.id
  const title = recordTitle(def, m.recordsChainId)
  const value = w.values[id] ?? ""
  const staged = id in w.records
  const clearing = staged && (w.records[id] === "" || w.records[id] === "0x")
  const err = w.errors[id]
  const ref = React.useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  React.useEffect(() => {
    if (focus) {
      ref.current?.focus({ preventScroll: true })
      ref.current?.scrollIntoView({ block: "center", behavior: "smooth" })
    }
  }, [focus])

  const key = def.kind === "text" ? (def.arg as string) : null
  const canon = key ? canonicalKey(key) : null
  const defaultAddr = (w.values[addressDef(COIN_TYPE_DEFAULT).id] ?? "").trim()
  const placeholder =
    def.kind === "address" && def.arg !== COIN_TYPE_DEFAULT && isEvmCoinType(def.arg as number) && defaultAddr
      ? `Same as any EVM chain · ${defaultAddr.slice(0, 8)}…`
      : PLACEHOLDER[id] ?? (def.kind === "text" && def.placeholder ? sentence(def.placeholder) : def.placeholder)
  const nft = id === "text:avatar" && /^eip155:/i.test(value.trim())
  const hint =
    id === "text:avatar" ? (nft ? "NFT pictures show up once published" : "An image link, or an NFT like eip155:1/erc721:0x…/1")
    : id === "text:header" ? "A wide picture for the top of your card"
    : def.kind === "address" && def.arg === COIN_TYPE_DEFAULT ? "Every EVM chain without its own address uses this one"
    : def.kind === "address" ? (def.longName && def.longName.toLowerCase() !== title.toLowerCase() ? def.longName : undefined)
    : def.kind === "contenthash" ? (siteFor(m.name, value.trim()) ? `Opens at ${m.name}.limo` : "Opens in ENS-aware browsers and gateways")
    : def.kind === "abi" ? "Hex bytes starting with 0x"
    : def.kind === "interface" ? "The contract that implements it"
    : key && ["com.twitter", "com.github", "xyz.farcaster", "org.telegram", "com.discord", "com.linkedin", "com.reddit"].includes(key) ? "Just the username, no @"
    : key && canon && canon !== key ? `Apps look for “${canon}”, not “${key}”`
    : key && def.label === key && !canon ? "A custom key. Most apps won't read it."
    : undefined
  const mono = def.kind !== "text" || (key !== null && !canon && def.label === key)
  const wraps = def.kind === "address" || def.kind === "contenthash" || def.kind === "interface"
  const inputCls = cn("field", mono && "mono !text-[16px]", err && "animate-[wobble_.4s]")
  const common = {
    id: `rec-${id}`,
    value,
    placeholder,
    "aria-invalid": err ? true : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => w.edit(def, e.target.value),
    onBlur: () => w.flush([id]),
    spellCheck: def.kind === "text" && !mono,
    autoComplete: "off",
  }
  return (
    <div className="animate-rise">
      <label htmlFor={`rec-${id}`} className="mb-2 flex min-h-[30px] items-center gap-2.5 px-1">
        <FieldMark def={def} title={title} />
        <span className={cn("min-w-0 truncate text-[16px] font-semibold", mono && def.kind === "text" && "mono")}>{title}</span>
        {staged ? (
          clearing ? (
            <Chip tone="err" className="ml-auto">Removing</Chip>
          ) : (
            <Chip tone="ok" className="ml-auto animate-popin"><Check className="size-3.5" strokeWidth={3.4} /> Ready</Chip>
          )
        ) : null}
      </label>
      <div className="relative">
        {TEXTAREA.has(id) ? (
          <textarea ref={ref} rows={3} className={inputCls} {...common} />
        ) : wraps ? (
          // long addresses and hashes wrap onto a second line instead of hiding behind the clear button
          <textarea
            ref={ref}
            rows={1}
            className={cn(inputCls, "!min-h-[56px] resize-none break-all !py-[14px] [field-sizing:content]", value && "pr-12")}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            {...common}
          />
        ) : (
          <input ref={ref} className={cn(inputCls, value && "pr-12")} {...common} />
        )}
        {value && !TEXTAREA.has(id) ? (
          <button type="button" aria-label={`clear ${title}`} onClick={() => w.edit(def, "")} className={cn("absolute right-3 grid size-8 place-items-center rounded-full bg-sand text-soft", wraps ? "top-3" : "top-1/2 -translate-y-1/2")}>
            <X className="size-4" strokeWidth={3} />
          </button>
        ) : null}
      </div>
      {err ? <p className="mt-2 px-1 text-[14px] font-medium text-err">{sentence(err)}</p> : hint ? <p className="t-small mt-2 px-1">{hint}</p> : null}
    </div>
  )
}

const SWATCHES = ["primary", "purple", "sky", "teal", "grass", "sun", "orange", "pink", "red"] as const

/** banner colours from the palette: tap one to stage it as the `theme` record */
function Swatches({ w }: { w: Wardrobe }) {
  const def = React.useMemo(() => textDef("theme"), [])
  const value = (w.values[def.id] ?? "").trim().toLowerCase()
  const pick = (token: string | null) => {
    const hex = token ? getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim() : ""
    sfx.pop()
    w.edit(def, hex)
    w.stage(def, hex)
  }
  const hexOf = (token: string) => (typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim().toLowerCase())
  const custom = value && !SWATCHES.some((t) => hexOf(t) === value)
  return (
    <div>
      <div className="mb-2 flex min-h-[30px] items-center gap-2.5 px-1">
        <Art e="🎨" size={28} />
        <span className="text-[16px] font-semibold">Banner colour</span>
        {def.id in w.records ? <Chip tone={w.records[def.id] ? "ok" : "err"} className="ml-auto">{w.records[def.id] ? "Ready" : "Removing"}</Chip> : null}
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => pick(null)} aria-pressed={!value} className={cn("press h-11 rounded-full bg-white px-4 text-[15px] font-semibold text-soft shadow-[var(--shadow)]", !value && "ring-4 ring-primary text-ink")}>
          None
        </button>
        {SWATCHES.map((t) => {
          const on = value !== "" && hexOf(t) === value
          return (
            <button key={t} type="button" onClick={() => pick(t)} aria-label={t} aria-pressed={on} className={cn("press grid size-11 place-items-center rounded-full shadow-[inset_0_-4px_0_rgba(0,0,0,.12)]", on && "ring-4 ring-primary ring-offset-2")} style={{ background: `var(--${t})` }}>
              {on ? <Check className="size-5 text-white" strokeWidth={4} /> : null}
            </button>
          )
        })}
        {custom && isHexColor(value) ? <span className="grid size-11 place-items-center rounded-full ring-4 ring-primary ring-offset-2" style={{ background: value }} title={value} /> : null}
      </div>
      <p className="t-small mt-2 px-1">Shows when there's no banner picture</p>
    </div>
  )
}

/** a search box over every record the app knows: keys, every coin, content hash, ABI */
function RecordSearch({ m, w, only, placeholder, onPick }: { m: NameModel; w: Wardrobe; only?: "address"; placeholder: string; onPick: (def: RecordDef) => void }) {
  const [q, setQ] = React.useState("")
  const results = React.useMemo(() => {
    if (!q.trim()) return []
    const shown = new Set(STEPS.flatMap((s) => w.idsFor(s.id).map((d) => d.id)))
    return searchDefs(q, 24)
      .filter((d) => (only ? d.kind === only : true) && d.kind !== "data")
      .map((d) => withLabel(d, m.recordsChainId))
      .filter((d) => !shown.has(d.id) && d.id !== "text:theme")
      .slice(0, 6)
  }, [q, only, w, m.recordsChainId])
  const pick = (d: RecordDef) => {
    setQ("")
    sfx.pop()
    onPick(d)
  }
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-faint" strokeWidth={2.6} />
        <input
          className="field !pl-13"
          value={q}
          placeholder={placeholder}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) pick(results[0])
            if (e.key === "Escape") setQ("")
          }}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      {q.trim() ? (
        results.length ? (
          <ul className="rows mt-2 animate-rise">
            {results.map((d) => {
              const title = recordTitle(d, m.recordsChainId)
              return (
                <li key={d.id}>
                  <button type="button" className="row !min-h-[56px] !py-2.5" onClick={() => pick(d)}>
                    <FieldMark def={d} title={title} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold">{title}</span>
                      <span className="t-small block truncate">
                        {d.kind === "address" ? `${d.longName ?? ""} · coin ${d.arg}` : d.kind === "text" ? (d.label === d.arg && !canonicalKey(d.arg as string) ? "New text key" : `Text · ${d.arg}`) : d.longName ?? d.kind}
                      </span>
                    </span>
                    <span className="grid size-9 place-items-center rounded-full bg-lilac text-primary"><Plus className="size-5" strokeWidth={3} /></span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="t-small mt-2 px-1">Nothing called “{q.trim()}”. Keys use letters, numbers, dots and dashes.</p>
        )
      ) : null}
    </div>
  )
}

/** "+ Farcaster" style buttons for records a step offers but doesn't show yet */
function AddChips({ ids, m, onAdd }: { ids: string[]; m: NameModel; onAdd: (id: string) => void }) {
  if (!ids.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => {
        const def = textDef(id.slice(5))
        const title = recordTitle(def, m.recordsChainId)
        return (
          <button key={id} type="button" onClick={() => onAdd(id)} className="press flex min-h-11 items-center gap-2 rounded-full bg-paper py-1.5 pr-4 pl-2 text-[15px] font-semibold">
            <span className="grid size-8 place-items-center rounded-full bg-white text-[16px]"><FieldMarkInline id={id} /></span>
            {title}
            <Plus className="size-4 text-primary" strokeWidth={3} />
          </button>
        )
      })}
    </div>
  )
}
function FieldMarkInline({ id }: { id: string }) {
  const key = id.slice(5)
  return ART[key] ? <Art e={ART[key]} size={20} /> : <SocialMark keyName={key} />
}

/** the picture step's own little mirror: banner and face as they will look */
function PictureMirror({ w, name }: { w: Wardrobe; name: string }) {
  const pv = w.preview
  return (
    <div className="relative mb-1 overflow-hidden rounded-[22px] bg-paper">
      <span className="chip info absolute top-2.5 left-2.5 z-10 shadow-[var(--shadow)]"><Art e="👀" size={16} /> Live preview</span>
      <Banner src={pv?.headerSrc ?? null} theme={pv?.profile.theme ?? null} className="h-24" />
      <div className="-mt-10 flex items-end gap-3 px-4 pb-3">
        <Avatar key={pv?.avatarSrc ?? "none"} src={pv?.avatarSrc ?? null} name={name} size={80} ring className="animate-popin" />
        <span className="t-h3 mb-1 min-w-0 truncate">{pv?.profile.displayName || name}</span>
      </div>
    </div>
  )
}

/**
 * Dress Up: the live preview, a strip of six steps and the open step's fields. Each step can be
 * reached by tapping its tile; Next stages what was typed and moves on.
 */
function DressUp({ m, w, step, setStep, onDone }: { m: NameModel; w: Wardrobe; step: StepId; setStep: (s: StepId) => void; onDone: () => void }) {
  const at = STEPS.findIndex((s) => s.id === step)
  const s = STEPS[at]
  const [focusId, setFocusId] = React.useState<string | null>(null)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const defs = w.idsFor(step)
  const shown = new Set(defs.map((d) => d.id))
  const addable = addableIds(step).filter((id) => !shown.has(id))
  const pv = w.preview

  const go = (next: StepId) => {
    const bad = w.flush(defs.map((d) => d.id))
    if (bad && next !== step) {
      sfx.oops()
      setFocusId(null)
      requestAnimationFrame(() => setFocusId(bad.id))
      return
    }
    sfx.pop()
    setStep(next)
    requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
  }
  const finish = () => {
    const bad = w.flush()
    if (bad) {
      sfx.oops()
      setStep(stepOf(bad))
      requestAnimationFrame(() => setFocusId(bad.id))
      return
    }
    onDone()
  }
  const addHere = (def: RecordDef) => {
    w.add(def.id)
    const target = stepOf(def)
    if (target !== step) setStep(target)
    requestAnimationFrame(() => setFocusId(def.id))
  }

  return (
    <>
      {/* the live preview */}
      <div className={cn("relative", step === "picture" && "hidden")}>
        <span className="chip info absolute top-3 left-3 z-10 shadow-[var(--shadow)]"><Art e="👀" size={16} /> Live preview</span>
        <ProfileCard compact name={m.name} profile={pv?.profile} loading={!w.ready} avatarSrc={pv?.avatarSrc ?? null} headerSrc={pv?.headerSrc ?? null} />
      </div>

      {/* the six steps */}
      <div role="tablist" aria-label="steps" className={cn("no-scrollbar -mx-[var(--gut)] flex gap-2.5 overflow-x-auto px-[var(--gut)] pt-2 pb-2 sm:mx-0 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0", step === "picture" ? "mt-0" : "mt-4")}>
        {STEPS.map((x) => {
          const n = w.stagedPer[x.id] ?? 0
          const on = x.id === step
          return (
            <Tile
              key={x.id}
              art={x.art}
              title={x.tile}
              tint={x.tint}
              badge={n || undefined}
              hot={n > 0}
              onClick={() => go(x.id)}
              className={cn("w-[clamp(84px,23vw,106px)] shrink-0 sm:w-auto transition-[transform,box-shadow]", on ? "ring-4 ring-primary ring-offset-2 ring-offset-paper" : "opacity-80")}
            />
          )
        })}
      </div>

      {/* the open step */}
      <section ref={cardRef} key={step} className="card mt-3 scroll-mt-24 animate-rise p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-[22px]" style={{ background: `var(--${s.tint})` }}>
            <Art e={s.art} size={42} className="animate-floaty" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="t-h2">{s.title}</h2>
            <p className="t-small mt-0.5">{s.sub}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 pl-1">
          <Dots total={STEPS.length} at={at} />
          <span className="t-tiny">Step {at + 1} of {STEPS.length}</span>
        </div>

        <div className="mt-5 grid gap-5">
          {!w.ready ? (
            <>
              <Skel className="h-[86px]" />
              <Skel className="h-[86px]" />
            </>
          ) : (
            <>
              {step === "picture" ? <PictureMirror w={w} name={m.name} /> : null}
              {defs.map((d) => (
                <RecordField key={d.id} def={d} w={w} m={m} focus={focusId === d.id} />
              ))}
              {step === "picture" ? <Swatches w={w} /> : null}
              {step === "site" ? <SchemePicks w={w} /> : null}
              {addable.length ? (
                <div>
                  <p className="mb-2 px-1 text-[15px] font-semibold">Add more</p>
                  <AddChips ids={addable} m={m} onAdd={(id) => addHere(textDef(id.slice(5)))} />
                </div>
              ) : null}
              {step === "pay" ? <RecordSearch m={m} w={w} only="address" placeholder="Find a coin or chain" onPick={addHere} /> : null}
              {step === "more" ? (
                <div>
                  <p className="mb-2 px-1 text-[15px] font-semibold">Add any record</p>
                  <RecordSearch m={m} w={w} placeholder="A key, a coin, or “abi”" onPick={addHere} />
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-7 flex items-center gap-3">
          {at > 0 ? (
            <Round label="Previous step" onClick={() => go(STEPS[at - 1].id)}>
              <Icon name="back" className="text-[26px]" />
            </Round>
          ) : null}
          {at < STEPS.length - 1 ? (
            <Btn block className="flex-1" onClick={() => go(STEPS[at + 1].id)}>
              Next: {STEPS[at + 1].tile} <Art e={STEPS[at + 1].art} size={24} />
            </Btn>
          ) : (
            <Btn block tone="green" className="flex-1" onClick={finish}>
              <Art e="🎉" size={24} /> All done
            </Btn>
          )}
        </div>
      </section>
    </>
  )
}

const SCHEMES = [
  { s: "ipfs://", label: "IPFS" },
  { s: "ipns://", label: "IPNS" },
  { s: "ar://", label: "Arweave" },
  { s: "bzz://", label: "Swarm" },
  { s: "onion3://", label: "Onion" },
  { s: "ton://", label: "TON" },
]

/** the content hash kinds as tappable starters, and what the typed one is */
function SchemePicks({ w }: { w: Wardrobe }) {
  const value = (w.values.contenthash ?? "").trim()
  return (
    <div>
      <p className="mb-2 px-1 text-[15px] font-semibold">{value ? "It's a…" : "Start with"}</p>
      {value && /^[a-z0-9]+:\/\//i.test(value) ? (
        <span className="chip !py-1.5 !pr-3 !pl-1.5 !text-[15px]" style={{ background: contentTint(value) }}>
          <span className="grid size-7 place-items-center rounded-full bg-white text-[16px]"><ContentMark contenthash={value} /></span>
          {siteKind(value)}
        </span>
      ) : (
        <div className="flex flex-wrap gap-2">
          {SCHEMES.map((x) => (
            <button
              key={x.s}
              type="button"
              className="press flex min-h-11 items-center gap-2 rounded-full bg-paper py-1.5 pr-4 pl-2 text-[15px] font-semibold"
              onClick={() => {
                sfx.pop()
                const el = document.getElementById("rec-contenthash") as HTMLInputElement | null
                w.edit(contenthashDef, x.s)
                requestAnimationFrame(() => {
                  el?.focus()
                  el?.setSelectionRange(x.s.length, x.s.length)
                })
              }}
            >
              <span className="grid size-8 place-items-center rounded-full bg-white text-[16px]" style={{ background: contentTint(x.s) }}><ContentMark contenthash={x.s} /></span>
              {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}


export { DressUp }
