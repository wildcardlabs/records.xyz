import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { type Address, getAddress } from "viem"
import { useConnection } from "wagmi"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"
import { Art, Avatar, Btn, Chip, Note, Rail, Screen, Skel, Tile, TopBar } from "@/kit"
import { award } from "@/game"
import { primaryQueryKey, usePrimaryNames } from "@/hooks/usePrimaryNames"
import { useMyNames } from "@/hooks/useMyNames"
import { sameAddr, shortAddr } from "@/lib/format"
import type { PrimaryRow, PrimaryTarget } from "@/lib/ens/primary"
import { ConnectButton, Step } from "./bits"
import { Mission } from "./Mission"
import { Picker } from "./Picker"
import { Overview, useShown } from "./Overview"
import { PointBackButton } from "./PointBack"
import { Sky } from "./Sky"
import { DEFAULT_TARGET, PLANETS, TARGETS, cleanName, fetchPointsTo, listJoin, look, targetKey, withLanded } from "./sky"

/**
 * Primary Name: what each chain's apps call the connected wallet, then choose a name (from ?name=,
 * else the current primary) and set it chain by chain, or as the default for every other chain.
 */
export default function PrimaryApp() {
  const { address, isConnected } = useConnection()
  const [params, setParams] = useSearchParams()
  const raw = params.get("name")
  const name = cleanName(raw)
  const setName = (n: string) => setParams({ name: n }, { replace: true })
  return (
    <Screen>
      <TopBar title="Primary Name" art="⭐" sub="The name apps show for your wallet" />
      <div className="col">{isConnected && address ? <Connected key={address} address={address} name={name} raw={raw} setName={setName} /> : <Disconnected name={name} />}</div>
    </Screen>
  )
}

function Connected({ address, name: asked, raw, setName }: { address: Address; name: string | null; raw: string | null; setName: (n: string) => void }) {
  const qc = useQueryClient()
  const primary = usePrimaryNames(address, 1)
  const homeName = primary.data?.find((r) => r.target.kind === "home")?.name ?? null
  const mine = useMyNames(address)
  const [landed, setLanded] = useState<Record<string, string>>({})
  const rows = useMemo(() => (primary.data ? withLanded(primary.data, landed) : undefined), [primary.data, landed])
  const { shownOn } = useShown(address, rows)
  const homeRow = rows?.find((r) => r.target.kind === "home")
  const homeShown = !!homeRow?.name && shownOn(homeRow) === true
  const myNames = useMemo(() => {
    const list = [...new Set((mine.data?.names ?? []).filter((n) => n.chainId === 1).map((n) => n.name))]
    return homeName && list.includes(homeName) ? [homeName, ...list.filter((n) => n !== homeName)] : list
  }, [mine.data, homeName])
  // nothing asked for: start from the name Ethereum has now, if apps show it or the wallet can fix it.
  // A reverse record anyone could write (a name that doesn't point here and isn't yours) isn't a start.
  const name = asked ?? (raw ? null : homeName && (homeShown || myNames.includes(homeName)) ? homeName : null)
  const fwd = useQuery({ queryKey: ["primary-points-to", name], queryFn: () => fetchPointsTo(name!), enabled: !!name, staleTime: 60_000, retry: 1 })
  const [picker, setPicker] = useState(false)
  const [each, setEach] = useState(false)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [signing, setSigning] = useState<string | null>(null)

  // the picked name may point to another wallet on Ethereum (often the owner's other wallet, where it's
  // already the primary name): say so by name instead of only "doesn't point to your wallet"
  const homeTarget = TARGETS.find((t) => t.kind === "home")!
  const pointsTo = fwd.data?.[targetKey(homeTarget)] ?? null
  const elsewhere = pointsTo && !sameAddr(pointsTo, address) ? pointsTo : undefined
  const theirs = usePrimaryNames(elsewhere, 1)
  const elsewherePrimary = !!name && theirs.data?.find((r) => r.target.kind === "home")?.name === name
  const back = (t: PrimaryTarget): boolean | undefined => (fwd.data ? sameAddr(fwd.data[targetKey(t)], address) : undefined)
  const rowFor = (t: PrimaryTarget) => rows?.find((r) => targetKey(r.target) === targetKey(t))
  const allSet = !!name && !!rows && rows.every((r) => r.name === name && back(r.target) !== false)
  // it doesn't point here and this wallet can't change that: setting it would show nowhere
  const stuck = !!name && back(homeTarget) === false && !mine.isLoading && !myNames.includes(name)

  const landedOn = (key: string) => (n: string) => {
    setLanded((p) => ({ ...p, [key]: n }))
    award("primary")
    void qc.invalidateQueries({ queryKey: primaryQueryKey(1, address) })
    void qc.invalidateQueries({ queryKey: ["ensName"] })
    void qc.invalidateQueries({ queryKey: ["my-names", address.toLowerCase()] })
  }
  const missionProps = (t: PrimaryTarget) => {
    const key = targetKey(t)
    return {
      target: t,
      row: rowFor(t),
      rows,
      name: name!,
      address,
      pointsBack: back(t),
      pointsTo: fwd.data?.[key],
      open: openKey === key,
      onOpen: () => setOpenKey(key),
      onClose: () => setOpenKey(null),
      blocked: signing !== null && signing !== key,
      onSigning: (on: boolean) => setSigning(on ? key : null),
      onLanded: landedOn(key),
    }
  }

  return (
    <>
      <Sky address={address} rows={rows} shownOn={shownOn} loading={primary.isLoading} error={primary.isError} onRetry={() => primary.refetch()} onTap={(key) => (name && !stuck ? setOpenKey(key) : setPicker(true))} />
      <WhyWarn rows={rows} shownOn={shownOn} mine={myNames} wallet={address} />
      {/* the same, in words: each chain's name, where it comes from, and whether it shows. The
          diagram above answers it at a glance (and opens each chain), so the list waits for a tap */}
      <button type="button" onClick={() => setEach((o) => !o)} aria-expanded={each} className="hit mx-auto mt-3 flex items-center gap-1 text-sub font-semibold text-primary">
        {each ? "Hide each chain" : "See each chain"}
        <ChevronDown className={cn("size-4 transition-transform", each && "rotate-180")} strokeWidth={3} />
      </button>
      {each ? (
        <div className="mt-3 animate-rise">
          <Overview address={address} rows={rows} loading={primary.isLoading} error={primary.isError} onRetry={() => primary.refetch()} onTap={(key) => (name && !stuck ? setOpenKey(key) : setPicker(true))} />
        </div>
      ) : null}

      <Step n={1} done={!!name} title="Pick a Name" art="🏷️">
        {name ? (
          <div className="card p-4 animate-popin">
            <div className="flex items-center gap-4">
              <span className="relative shrink-0">
                <Avatar name={name} size={64} />
                {/* the star is for the name apps show now */}
                {homeShown && homeRow?.name === name ? <Art e="⭐" size={30} className="absolute -top-2 -right-2 animate-popin drop-shadow-[0_3px_3px_rgba(42,37,80,.2)]" /> : null}
              </span>
              <div className="t-h2 min-w-0 flex-1 break-all">{name}</div>
              <Btn size="sm" tone="white" className="shrink-0" onClick={() => setPicker(true)}>Change</Btn>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
              <PointsChip loading={fwd.isLoading} error={fwd.isError} back={back} />
            </div>
          </div>
        ) : (
          <>
            {raw ? (
              <Note tone="err" className="mb-3" title={`“${raw}” isn't a name`}>Pick one of yours, or type a full name like alice.eth.</Note>
            ) : null}
            {mine.isLoading ? (
              <Rail>
                {[0, 1, 2].map((i) => <Skel key={i} className="aspect-[1/1.12] !rounded-box" />)}
              </Rail>
            ) : (
              <Rail>
                {/* two full rows: 5 names + the picker on phones (3 across), 7 + the picker on wider screens (4 across) */}
                {myNames.slice(0, 7).map((n, i) => (
                  <NameTile key={n} name={n} now={n === homeName} tint={TINT_CYCLE[i % TINT_CYCLE.length]} onClick={() => setName(n)} className={i >= 5 ? "max-sm:hidden" : undefined} />
                ))}
                <Tile art={myNames.length > 5 ? "🗂️" : "✏️"} title={myNames.length > 5 ? `All ${myNames.length}` : "Type a Name"} sub={myNames.length > 5 ? "or type one" : undefined} tint="sand" onClick={() => setPicker(true)} />
              </Rail>
            )}
          </>
        )}
      </Step>

      <Step n={2} done={allSet} title="Set It" art="✍️">
        {!name ? (
          <div className="flex flex-col items-center rounded-card border-[3px] border-dashed border-sand px-6 py-8 text-center">
            <Art e="🏷️" size={56} className="opacity-50 grayscale" />
            <p className="t-h3 mt-3 text-soft">Pick a name first</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {stuck ? (
              <Stuck name={name} pointsTo={pointsTo} elsewherePrimary={elsewherePrimary} onPick={() => setPicker(true)} />
            ) : (
              <>
                {(rows ?? []).some((r) => r.name === name && shownOn(r) === false) ? null : <PointsNote name={name} wallet={address} mine={myNames.includes(name)} error={fwd.isError} onRetry={() => fwd.refetch()} back={back} elsewhere={elsewhere} elsewherePrimary={elsewherePrimary} />}
                <Mission {...missionProps(DEFAULT_TARGET)} />
                {/* each chain's own setting: tap its row in the list at the top (their sheets live here) */}
                {PLANETS.map((t) => (
                  <Mission key={targetKey(t)} {...missionProps(t)} sheetOnly />
                ))}
              </>
            )}
          </div>
        )}
      </Step>

      <Picker open={picker} onOpenChange={setPicker} names={myNames} loading={mine.isLoading} current={homeName} picked={name} onPick={setName} />
    </>
  )
}

const TINT_CYCLE = ["butter", "mint", "rose", "ice", "peach"] as const

function NameTile({ name, now, tint, onClick, className }: { name: string; now: boolean; tint: (typeof TINT_CYCLE)[number]; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn("tile", className)} style={{ "--c": `var(--${tint})` } as React.CSSProperties}>
      {now ? <span className="tile-badge !bg-white"><Art e="⭐" size="70%" /></span> : null}
      <Avatar name={name} size={64} className="!size-[46cqw]" />
      {/* long names break after a dot, not mid-label */}
      <span className="tile-title">{name.split(".").map((part, i, all) => (i < all.length - 1 ? <span key={i}>{part}.<wbr /></span> : part))}</span>
      {now ? <span className="tile-sub">Primary now</span> : null}
    </button>
  )
}

/** Where the picked name points, in one chip. */
function PointsChip({ loading, error, back }: { loading: boolean; error: boolean; back: (t: PrimaryTarget) => boolean | undefined }) {
  if (loading) return <Chip><Art e="🧭" size={15} /> Checking where it points…</Chip>
  if (error) return <Chip tone="err">Couldn't check where it points</Chip>
  const ok = TARGETS.filter((t) => back(t))
  if (ok.length === TARGETS.length) return <Chip tone="ok"><Art e="✅" size={15} /> Points to your wallet everywhere</Chip>
  // pointing nowhere is said once, by the note under step 2 (with its fix)
  if (ok.length === 0) return null
  // where it does point back is good news; the note under step 2 covers where it doesn't
  return <Chip tone="ok" className="whitespace-normal"><Art e="✅" size={15} /> Points to you on {listJoin(ok.map((t) => (t.kind === "default" ? "other chains" : look(t).title)))}</Chip>
}

/**
 * What the sky's ⚠️ means, under the picture: a primary name only shows when the name points back
 * to the wallet on that chain (apps check both ways). Names the wallet owns get a fix-it button.
 */
function WhyWarn({ rows, shownOn, mine, wallet }: { rows?: PrimaryRow[]; shownOn: (r: PrimaryRow) => boolean | undefined; mine: string[]; wallet: Address }) {
  const bad = (rows ?? []).filter((r) => r.name && shownOn(r) === false)
  if (!bad.length) return null
  const names = [...new Set(bad.map((r) => r.name!))]
  const name = names[0]
  const mine1 = bad.filter((r) => r.name === name)
  const where = listJoin([...mine1.filter((r) => r.target.kind !== "default").map((r) => look(r.target).title), ...(mine1.some((r) => r.target.kind === "default") ? ["other chains"] : [])])
  const fix = names.length === 1 && mine.includes(name) ? <PointBackButton name={name} wallet={wallet} failing={mine1.map((r) => r.target)} /> : undefined
  return (
    <Note tone="wait" art="⚠️" className="mt-3" title={names.length === 1 ? `Why apps don't show ${name}` : "Why apps don't show your names"} action={fix}>
      {names.length === 1
        ? mine.includes(name)
          ? `${name} must point to your wallet. On ${where} it doesn't yet.`
          : `${name} must point to your wallet, and on ${where} it doesn't. You don't own it, so only its owner can change that. Pick a name you own instead.`
        : "Each name must point to your wallet. On the ⚠️ chains it doesn't yet."}
    </Note>
  )
}

/** A name that doesn't point to this wallet and isn't the wallet's to change: no transaction, just why and a way out. */
function Stuck({ name, pointsTo, elsewherePrimary, onPick }: { name: string; pointsTo: Address | null; elsewherePrimary: boolean; onPick: () => void }) {
  const other = pointsTo ? shortAddr(getAddress(pointsTo)) : null
  return (
    <Note tone="err" title={`${name} can't be your primary name`} action={<Btn size="sm" tone="white" onClick={onPick}>Pick another</Btn>}>
      {other ? (elsewherePrimary ? `It's the primary name of ${other}.` : `It points to ${other}, not your wallet.`) : "It doesn't point to any wallet."} Only its owner can change that, so apps wouldn't show it for you.
    </Note>
  )
}

/** The warning when the name doesn't point back everywhere: apps only show a name that does. */
function PointsNote({ name, mine, error, onRetry, back, wallet, elsewhere, elsewherePrimary }: { name: string; mine: boolean; error: boolean; onRetry: () => void; back: (t: PrimaryTarget) => boolean | undefined; wallet: Address; elsewhere?: Address; elsewherePrimary?: boolean }) {
  if (error) return <Note tone="info" art="🔭" title={`Couldn't check where ${name} points`} action={<Btn size="sm" tone="white" onClick={onRetry}>Try again</Btn>} />
  const home = TARGETS.find((t) => t.kind === "home")!
  const fails = TARGETS.filter((t) => back(t) === false)
  if (!fails.length) return null
  // only someone who manages the name can change where it points: send them to its profile, tell everyone else who can
  const fix = mine ? <PointBackButton name={name} wallet={wallet} failing={fails} here={!!elsewhere} /> : undefined
  if (back(home) === false && elsewhere) {
    const other = shortAddr(getAddress(elsewhere))
    return (
      <Note tone="err" title={`${name} points to another wallet`} action={fix}>
        {elsewherePrimary ? `It's the primary name of ${other}. To change that, connect ${other}.` : `It points to ${other}. Apps show it only for that wallet.`}
        {mine ? " Or point it to this wallet instead." : " Its owner can change that."}
      </Note>
    )
  }
  if (back(home) === false) {
    return (
      <Note tone="err" title={`${name} doesn't point to your wallet`} action={fix}>
        Apps show it only when it does.{mine ? "" : " Its owner can change that."}
      </Note>
    )
  }
  const where = listJoin([...fails.filter((t) => t.kind !== "default").map((t) => look(t).title), ...(fails.some((t) => t.kind === "default") ? ["other chains"] : [])])
  return (
    <Note tone="wait" art="⚠️" title={`Apps on ${where} won't show it yet`} action={fix}>
      {name} doesn't point to your wallet there.{mine ? "" : " Its owner can change that."}
    </Note>
  )
}

function Disconnected({ name }: { name: string | null }) {
  return (
    <>
      <section className="card relative mt-1 flex flex-col items-center overflow-hidden px-6 pt-8 pb-7 text-center">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40" style={{ background: "linear-gradient(180deg, var(--butter), transparent)" }} />
        <Art e="⭐" size={112} className="relative animate-floaty drop-shadow-[0_10px_10px_rgba(42,37,80,.15)]" />
        <h2 className="t-title relative mt-3">Set Your Primary Name</h2>
        <p className="t-body relative mt-2 max-w-[34ch] text-balance">{name ? `Connect the wallet ${name} points to. Then set it as your primary name.` : "Apps show your primary name instead of 0x…"}</p>
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2">
          {/* the arrow stays with the address, so a narrow screen breaks before the name */}
          <span className="flex items-center gap-2">
            <span className="pill mono text-soft">0x8f3c…21ab</span>
            <span className="text-title3 font-bold text-primary">→</span>
          </span>
          <span className={cn("pill animate-popin [animation-delay:.3s]")}><Art e="⭐" size={18} /> {name ?? "you.eth"}</span>
        </div>
        <ConnectButton className="relative mt-7" />
      </section>
      <Note tone="info" art="🌐" className="mt-4" title="One name, many chains">
        Set it once for all chains, or one chain at a time. The name must point to your wallet.
      </Note>
    </>
  )
}
