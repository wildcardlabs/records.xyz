import * as React from "react"
import { Check, ImageUp, Plus, Search, X } from "lucide-react"
import { useConnection, useSignMessage } from "wagmi"
import { cn } from "cn"
import { Art, Btn, Chip, Dots, Icon, Round, Skel, Tile, HScroll } from "@/kit"
import { sfx } from "@/game"
import { canonicalKey, withLabel } from "@/lib/ens/profile"
import { COIN_TYPE_DEFAULT, type RecordDef, addressDef, contenthashDef, isEvmCoinType, searchDefs, textDef } from "@/lib/records"
import { Link } from "react-router-dom"
import { ACCEPT, type ImageKind, fitImage, uploadImage } from "@/lib/imageUpload"
import { isRedirectSite } from "@/lib/ens/redirect"
import type { EditKind, NameModel } from "../model"
import { ProfileCard } from "./ProfileCard"
import { ChainBadge, ContentMark, SocialMark, contentTint, socialTint } from "./marks"
import { isHexColor, recordTitle, sentence, siteFor, siteKind } from "./site"
import { STEPS, type StepId, type Wardrobe, addableIds, stepOf } from "./wardrobe"
import { signedOrThrow } from "@/lib/safe"

const ART: Record<string, string> = {
  name: "🏷️", description: "📝", avatar: "🖼️", header: "🏞️", location: "📍", timezone: "🕰️", keywords: "🔖", notice: "📣",
}
const TEXTAREA = new Set(["text:description", "text:notice", "abi:1"])
const PLACEHOLDER: Record<string, string> = {
  "text:name": "How you'd like to be called",
  "text:description": "A line or two about you",
  "text:avatar": "Or paste a link: https://… or ipfs://…",
  "text:header": "Or paste a link: https://…",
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
      <span className="grid size-[30px] place-items-center rounded-full text-body" style={{ background: "var(--aqua)" }}>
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
        <span className="grid size-[30px] place-items-center rounded-full text-body" style={{ background: socialTint(key) }}>
          <SocialMark keyName={key} />
        </span>
      )
    }
    return <Art e="🗝️" size={26} />
  }
  return <Art e={def.kind === "abi" ? "📜" : "🧩"} size={26} />
}

/** One record as a big friendly field: its picture, its name, what's staged, and any problem. */
function RecordField({ def, w, m, focus, onUploaded }: { def: RecordDef; w: Wardrobe; m: NameModel; focus?: boolean; onUploaded?: (kind: ImageKind, url: string, file: File) => void }) {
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
    id === "text:avatar" ? (nft ? "NFT pictures show after you publish" : "A square picture works best. An NFT like eip155:1/erc721:0x…/1 works too.")
    : id === "text:header" ? "A wide picture for the top of your profile"
    : def.kind === "address" && def.arg === COIN_TYPE_DEFAULT ? "Used on chains with no address of their own"
    : def.kind === "address" ? (def.longName && def.longName.toLowerCase() !== title.toLowerCase() ? def.longName : undefined)
    : def.kind === "contenthash" ? (isRedirectSite(value) ? undefined : siteFor(m.name, value.trim()) ? `Opens at ${m.name}.limo` : "Opens in browsers that support ENS")
    : def.kind === "abi" ? "Hex bytes starting with 0x"
    : def.kind === "interface" ? "The contract that implements it"
    : key && ["com.twitter", "com.github", "xyz.farcaster", "org.telegram", "com.discord", "com.linkedin", "com.reddit"].includes(key) ? "Just the username, no @"
    : key && canon && canon !== key ? `Apps look for “${canon}”, not “${key}”`
    : key && def.label === key && !canon ? "Shows under Extra Info on the profile"
    : undefined
  const upload: ImageKind | null = id === "text:avatar" ? "avatar" : id === "text:header" ? "header" : null
  const mono = def.kind !== "text" || (key !== null && !canon && def.label === key)
  const wraps = def.kind === "address" || def.kind === "contenthash" || def.kind === "interface"
  const inputCls = cn("field", mono && "mono !text-body", err && "animate-[wobble_.4s]")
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
        <span className={cn("min-w-0 truncate text-body font-semibold", mono && def.kind === "text" && "mono")}>{title}</span>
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
      {err ? <p className="mt-2 px-1 text-sub font-medium text-err">{sentence(err)}</p> : hint ? <p className="t-small mt-2 px-1">{hint}</p> : null}
      {upload ? <UploadButton kind={upload} name={m.name} published={w.current[id]} onUploaded={(url, file) => {
        w.edit(def, url)
        w.stage(def, url)
        onUploaded?.(upload, url, file)
      }} /> : null}
    </div>
  )
}

/**
 * Upload a picture or banner from the device: the wallet signs a sign-in message and the picture is
 * kept at a fixed link for the name, which is then staged as the record.
 */
function UploadButton({ kind, name, published, onUploaded }: { kind: ImageKind; name: string; published?: string; onUploaded: (url: string, file: File) => void }) {
  const { address } = useConnection()
  const { signMessageAsync } = useSignMessage()
  const input = React.useRef<HTMLInputElement>(null)
  const [stage, setStage] = React.useState<null | "prep" | "sign" | "upload">(null)
  const [pct, setPct] = React.useState(0)
  const [error, setError] = React.useState<string | null>(null)
  const [done, setDone] = React.useState<string | null>(null)

  async function send(picked: File) {
    if (!address) return
    setError(null)
    setDone(null)
    setStage("prep")
    try {
      const file = await fitImage(picked, kind)
      const url = await uploadImage({
        name,
        kind,
        file,
        address,
        sign: async (message) => signedOrThrow(await signMessageAsync({ message })),
        onStage: (s, p) => {
          setStage(s)
          if (p !== undefined) setPct(Math.round(p))
        },
      })
      sfx.yay()
      onUploaded(url, file)
      // uploading again replaces the picture behind the same link
      setDone(published?.trim() === url ? "Uploaded. Your name already uses this link, so it's live. Apps may take a while to show it." : "Uploaded. Publish to put it on your name.")
    } catch (e) {
      sfx.oops()
      setError((e as Error).message)
    } finally {
      setStage(null)
    }
  }

  const status = stage === "sign" ? "Sign in your wallet to upload" : stage === "upload" ? `Uploading… ${pct}%` : stage === "prep" ? "Getting it ready…" : null
  return (
    <div className="mt-3 px-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Btn tone="white" size="sm" disabled={!!stage || !address} onClick={() => input.current?.click()}>
          <ImageUp className="size-[18px]" strokeWidth={2.6} /> {kind === "avatar" ? "Upload a picture" : "Upload a banner"}
        </Btn>
        {status ? <span className="t-small animate-pulse">{status}</span> : null}
      </div>
      {error ? <p className="mt-2 text-sub font-medium text-err">{error}</p> : done ? <p className="t-small mt-2">{done}</p> : null}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) void send(f)
        }}
      />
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
        <span className="text-body font-semibold">Banner colour</span>
        {def.id in w.records ? <Chip tone={w.records[def.id] ? "ok" : "err"} className="ml-auto">{w.records[def.id] ? "Ready" : "Removing"}</Chip> : null}
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => pick(null)} aria-pressed={!value} className={cn("press h-11 rounded-full bg-white px-4 text-sub font-semibold text-soft shadow-[var(--shadow)]", !value && "ring-4 ring-primary text-ink")}>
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
      .filter((d) => !shown.has(d.id) && d.id !== "text:theme" && m.mayEdit(d.id))
      .slice(0, 6)
  }, [q, only, w, m])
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
                      <span className="block truncate text-body font-semibold">{title}</span>
                      <span className="t-small block truncate">
                        {d.kind === "address" ? d.longName ?? "" : d.kind === "text" ? (d.label === d.arg && !canonicalKey(d.arg as string) ? "New text key" : `Text · ${d.arg}`) : d.longName ?? d.kind}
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
          <button key={id} type="button" onClick={() => onAdd(id)} className="press flex min-h-11 items-center gap-2 rounded-full bg-paper py-1.5 pr-4 pl-2 text-sub font-semibold">
            <span className="grid size-8 place-items-center rounded-full bg-white text-body"><FieldMarkInline id={id} /></span>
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

/** the live preview: the profile card as it will look, with a label so it isn't mistaken for the real one */
function LivePreview({ w, name, local, className }: { w: Wardrobe; name: string; local: Local; className?: string }) {
  const pv = w.preview
  // a picture just uploaded shows from the device: its link may still serve the one it replaced
  const mine = (kind: ImageKind) => {
    const l = local[kind]
    return l && (w.values[`text:${kind}`] ?? "").trim() === l.url ? l.blob : null
  }
  return (
    <div className={cn("relative", className)}>
      <span className="chip info absolute top-3 left-3 z-10 shadow-[var(--shadow)]"><Art e="👀" size={16} /> Live preview</span>
      <ProfileCard compact name={name} profile={pv?.profile} loading={!w.ready} avatarSrc={mine("avatar") ?? pv?.avatarSrc ?? null} headerSrc={mine("header") ?? pv?.headerSrc ?? null} />
    </div>
  )
}

/** pictures uploaded on this visit: their link and a copy of the file to show meanwhile */
type Local = Partial<Record<ImageKind, { url: string; blob: string }>>

/**
 * Dress Up: the live preview, a strip of six steps and the open step's fields. Each step can be
 * reached by tapping its tile; Next stages what was typed and moves on.
 */
function DressUp({ m, w, step, setStep, onDone }: { m: NameModel; w: Wardrobe; step: StepId; setStep: (s: StepId) => void; onDone: () => void }) {
  // a key holder gets only the steps holding what its keys open
  const scope = m.keyScope
  const steps = scope ? STEPS.filter((x) => w.idsFor(x.id).length > 0) : STEPS
  // a step a key holder sees only some of is named by the records in it; one its keys open whole keeps its name
  const named = (id: StepId) => w.idsFor(id).map((d) => { const n = recordTitle(d, m.recordsChainId); return n.charAt(0).toUpperCase() + n.slice(1) })
  const partial = (id: StepId) => !!scope && w.idsFor(id).some((d) => !(scope.whole as string[]).includes(d.kind))
  const shortTile = (names: string[]) => (names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0] ?? "")
  const tileOf = (x: (typeof STEPS)[number]) => (partial(x.id) ? shortTile(named(x.id)) : x.tile)
  const at = Math.max(0, steps.findIndex((s) => s.id === step))
  const s = steps[at] ?? STEPS[0]
  React.useEffect(() => {
    if (steps.length && !steps.some((x) => x.id === step)) setStep(steps[0].id)
  }, [steps, step, setStep])
  const [focusId, setFocusId] = React.useState<string | null>(null)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const defs = w.idsFor(step)
  const shown = new Set(defs.map((d) => d.id))
  const addable = addableIds(step).filter((id) => !shown.has(id) && m.mayEdit(id))
  const [local, setLocal] = React.useState<Local>({})
  const blobs = React.useRef<string[]>([])
  React.useEffect(() => () => blobs.current.forEach((u) => URL.revokeObjectURL(u)), [])
  const uploaded = (kind: ImageKind, url: string, file: File) => {
    const blob = URL.createObjectURL(file)
    blobs.current.push(blob)
    setLocal((l) => ({ ...l, [kind]: { url, blob } }))
  }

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
      {/* the live preview (the picture step shows it inside its card, next to the picture fields) */}
      {step === "picture" ? null : <LivePreview w={w} name={m.name} local={local} />}

      {/* the six steps */}
      <HScroll role="tablist" aria-label="steps" className={cn("sm:!mx-0 sm:!mb-0 sm:!grid sm:grid-cols-6 sm:!overflow-visible sm:!px-0 sm:!pb-0 sm:![mask-image:none] sm:after:!hidden !pt-2", step === "picture" ? "mt-0" : "mt-3 sm:!mt-4")}>
        {steps.map((x) => {
          const n = w.stagedPer[x.id] ?? 0
          const on = x.id === step
          return (
            <Tile
              key={x.id}
              art={x.art}
              title={tileOf(x)}
              tint={x.tint}
              badge={n || undefined}
              hot={n > 0}
              onClick={() => go(x.id)}
              className={cn("w-[clamp(84px,23vw,106px)] shrink-0 sm:w-auto transition-[transform,box-shadow]", on ? "ring-4 ring-primary ring-offset-2 ring-offset-paper" : "opacity-80")}
            />
          )
        })}
      </HScroll>

      {/* the open step */}
      <section ref={cardRef} key={step} className="card mt-3 scroll-mt-24 animate-rise p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-inner" style={{ background: `var(--${s.tint})` }}>
            <Art e={s.art} size={40} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="t-h2">{partial(step) ? named(step).join(", ") : s.title}</h2>
            {partial(step) ? null : <p className="t-small mt-0.5">{s.sub}</p>}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 pl-1">
          <Dots total={steps.length} at={at} />
          <span className="t-tiny">Step {at + 1} of {steps.length}</span>
        </div>

        <div className="mt-5 grid gap-5">
          {!w.ready ? (
            <>
              <Skel className="h-[86px]" />
              <Skel className="h-[86px]" />
            </>
          ) : (
            <>
              {step === "picture" ? <LivePreview w={w} name={m.name} local={local} className="[&_.card]:!shadow-none [&_.card]:border [&_.card]:border-sand" /> : null}
              {defs.map((d) => (
                <RecordField key={d.id} def={d} w={w} m={m} focus={focusId === d.id} onUploaded={uploaded} />
              ))}
              {step === "picture" && m.mayEdit("text:theme") ? <Swatches w={w} /> : null}
              {step === "site" && m.mayEdit(contenthashDef.id) ? <SchemePicks w={w} name={m.name} /> : null}
              {addable.length ? (
                <div>
                  <p className="mb-2 px-1 text-sub font-semibold">Add more</p>
                  <AddChips ids={addable} m={m} onAdd={(id) => addHere(textDef(id.slice(5)))} />
                </div>
              ) : null}
              {step === "pay" && (!scope || scope.whole.includes("address")) ? <RecordSearch m={m} w={w} only="address" placeholder="Find a coin or chain" onPick={addHere} /> : null}
              {step === "more" && (!scope || scope.whole.length > 0) ? (
                <div>
                  <p className="mb-2 px-1 text-sub font-semibold">Add any record</p>
                  <RecordSearch m={m} w={w} placeholder="A key, a coin, or “abi”" onPick={addHere} />
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-7 flex items-center gap-3">
          {at > 0 ? (
            <Round label="Previous step" onClick={() => go(steps[at - 1].id)}>
              <Icon name="back" className="text-[26px]" />
            </Round>
          ) : null}
          {at < steps.length - 1 ? (
            <Btn block className="flex-1" onClick={() => go(steps[at + 1].id)}>
              Next: {tileOf(steps[at + 1])} <Art e={steps[at + 1].art} size={24} />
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

/** the kinds a key can open whole, as they read after "all of its" */
const WHOLE_NAMES: Partial<Record<EditKind, string>> = { text: "text records", address: "payment addresses", abi: "contract ABIs", interface: "contract interfaces" }

/** "a", "a and b", "a, b and c" */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`)

/** a record's name mid-sentence: plain words stay lowercase ("display name"), names keep their capital ("X", "Ethereum address") */
const inSentence = (name: string, def: RecordDef) => (def.kind === "text" && (def.section === "profile" || def.arg === "url" || def.arg === "email") ? name.toLowerCase() : name)

/**
 * What a key holder can edit, as a sentence: "You can edit its display name and Ethereum address".
 * Kinds held whole are named ("all of its text records"), with any single records on top counted;
 * single records alone are named up to three, then counted.
 */
export function scopeLine(scope: { whole: EditKind[]; textKeys: string[]; coins: number[] }, chainId: number): string {
  const defs = [...scope.textKeys.map((k) => textDef(k)), ...scope.coins.map((c) => addressDef(c))]
  const singles = keyNames(scope, chainId).map((n, i) => inSentence(n, defs[i]))
  if (scope.whole.length) {
    const all = scope.whole.flatMap((k) => WHOLE_NAMES[k] ?? [])
    const parts = [...(scope.whole.includes("contenthash") ? ["its website"] : []), ...(all.length ? [`all of its ${andList(all)}`] : [])]
    const more = singles.length ? `, plus ${singles.length} other ${singles.length === 1 ? "record" : "records"}` : ""
    return `You can edit ${andList(parts)}${more}`
  }
  return singles.length <= 3 ? `You can edit its ${andList(singles)}` : `You can edit ${singles.length} of its records`
}

/** the records keys for single records open, as people say them: "Display name", "Ethereum address" */
export function keyNames(keys: { textKeys: string[]; coins: number[] }, chainId: number): string[] {
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
  return [
    ...keys.textKeys.map((k) => cap(withLabel(textDef(k), chainId).label)),
    ...keys.coins.map((c) => {
      const d = withLabel(addressDef(c), chainId)
      return `${cap(d.longName ?? d.label)} address`
    }),
  ]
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
function SchemePicks({ w, name }: { w: Wardrobe; name: string }) {
  const value = (w.values.contenthash ?? "").trim()
  if (isRedirectSite(value)) {
    const to = (w.values["text:url"] ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/$/, "")
    return (
      <Link to={`/${name}/redirect`} className="press flex items-center gap-3 rounded-inner bg-paper p-4">
        <Art e="🪧" size={40} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="t-h3 block">It's a redirect</span>
          <span className="t-small block truncate">{to ? `Goes to ${to}` : "No destination yet"}</span>
        </span>
        <Icon name="arrow" className="text-[22px] text-soft" />
      </Link>
    )
  }
  return (
    <div>
      <p className="mb-2 px-1 text-sub font-semibold">{value ? "It's a…" : "Start with"}</p>
      {value && /^[a-z0-9]+:\/\//i.test(value) ? (
        <span className="chip !py-1.5 !pr-3 !pl-1.5 !text-sub" style={{ background: contentTint(value) }}>
          <span className="grid size-7 place-items-center rounded-full bg-white text-body"><ContentMark contenthash={value} /></span>
          {siteKind(value)}
        </span>
      ) : (
        <div className="flex flex-wrap gap-2">
          {SCHEMES.map((x) => (
            <button
              key={x.s}
              type="button"
              className="press flex min-h-11 items-center gap-2 rounded-full bg-paper py-1.5 pr-4 pl-2 text-sub font-semibold"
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
              <span className="grid size-8 place-items-center rounded-full bg-white text-body" style={{ background: contentTint(x.s) }}><ContentMark contenthash={x.s} /></span>
              {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}


export { DressUp }
