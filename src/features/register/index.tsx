import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { erc20Abi } from "viem"
import { useConnection, useReadContract } from "wagmi"
import { cn } from "cn"
import { Addr, Art, Avatar, Btn, Chip, Dots, Facts, Field, Icon, Mascot, Note, Screen, Segmented, ShareWin, Skel, TextArea, TopBar } from "@/kit"
import { shareLink } from "../../../api/_lib/meta"
import { cheer, sfx } from "@/game"
import { useRentPricing } from "@/hooks/useRenew"
import { publicClient } from "@/lib/ens/clients"
import { readTypedName } from "@/lib/ens/typedName"
import { fetchAvailability, fetchLimits, quoteRegistration } from "@/lib/ens/register"
import { PAY_TOKENS, type PayToken, YEAR, ceilToCent, fmtDuration, fmtPrice, fmtToken, parseDollars, priceFor, solveBudget, tierFor, yearsToSeconds } from "@/lib/ens/renew"
import { isoDay, shortAddr, shortName } from "@/lib/format"
import { textDef, validateValue } from "@/lib/records"
import { ConnectButton } from "@/features/primary/bits"
import { BudgetPanel, DurationPanel, DurationTipCard, Treasures } from "@/features/renew/Panels"
import { QUICK_YEARS, SAMPLE_LABEL, discountTiers, durationTip, nextOffer, niceDate, tierCosts } from "@/features/renew/logic"
import { type Flow, type Setup, type Stage, useRegister } from "./useRegister"

const MAINNET = 1
type Mode = "budget" | "duration"

/** the profile records offered while registering, all optional */
const PROFILE: { id: string; key: string; label: string; art: string; placeholder: string; area?: boolean; hint?: string }[] = [
  { id: "text:description", key: "description", label: "Bio", art: "📝", placeholder: "A line or two about you", area: true },
  { id: "text:url", key: "url", label: "Website", art: "🌐", placeholder: "https://…" },
  { id: "text:com.twitter", key: "com.twitter", label: "X", art: "🐦", placeholder: "username", hint: "Just the username, no @" },
  { id: "text:com.github", key: "com.github", label: "GitHub", art: "🐙", placeholder: "username" },
]

/**
 * Register a Name: pick a free .eth name, the years (or a budget), optionally a profile, then
 * commit, wait a minute and register. Prices are the registrar's own, and what is approved is
 * exactly what is charged.
 */
export default function RegisterApp() {
  const { name: given } = useParams<{ name?: string }>()
  const nav = useNavigate()
  const { address, isConnected } = useConnection()
  const [typed, setTyped] = useState(given ?? "")
  // read the way ENS reads it (ENSIP-15): what is registered is the normalized name, never the raw text
  const read = useMemo(() => readTypedName(typed), [typed])
  const name = read?.ok ? read.name : null
  const label = read?.ok ? read.label : null
  useEffect(() => {
    if (name && name !== given) nav(`/register/${name}`, { replace: true })
  }, [name, given, nav])

  const free = useQuery({ queryKey: ["register-free", label], queryFn: () => fetchAvailability(publicClient(MAINNET), label!), enabled: !!label, staleTime: 15_000, retry: 1 })
  const reg = useRegister(name, address)
  // the registrar's shortest term (MIN_REGISTER_DURATION, 28 days at launch), read from the contract
  const limits = useQuery({ queryKey: ["register-limits"], queryFn: () => fetchLimits(publicClient(MAINNET)), staleTime: 60 * 60_000 })
  const MIN_SECONDS = limits.data?.minDuration ?? 28n * 86_400n
  const minDays = Number(MIN_SECONDS / 86_400n)
  const busy = reg.flow.kind !== "idle"
  // a registration under way shows its own progress, whatever the name looks like now
  const open = !!free.data?.valid && (free.data.available || busy)
  // prices are asked for alongside availability, not after it: a name that turns out taken just
  // never shows them
  const pricesWanted = !!label && (open || free.isLoading)

  const [mode, setMode] = useState<Mode>("duration")
  const [token, setToken] = useState<PayToken>(PAY_TOKENS[0])
  const pricing = useRentPricing(token.address)
  const [years, setYears] = useState("1")
  const [durKind, setDurKind] = useState<"years" | "date">("years")
  const [untilDate, setUntilDate] = useState("")
  const now = BigInt(Math.floor(Date.now() / 1000))
  const [usd, setUsd] = useState<string | null>(null)

  // a different name starts from the default term (By years / By budget stays as picked)
  const termFor = useRef(name)
  useEffect(() => {
    if (termFor.current === name) return
    termFor.current = name
    setYears("1")
    setDurKind("years")
    setUntilDate("")
    setUsd(null)
  }, [name])
  const priceLabel = label && open ? label : SAMPLE_LABEL
  const tierList = useMemo(() => (pricing.data ? discountTiers(pricing.data) : []), [pricing.data])
  const costs = useMemo(() => (pricing.data ? tierCosts(pricing.data, priceLabel, token.decimals) : []), [pricing.data, priceLabel, token.decimals])
  // a recently released name carries a premium on top, the same for any term, falling every second
  // the one-year quote carries it: the same read as the term's quote while the term is a year
  const premium = useQuery({
    queryKey: ["register-quote", label, YEAR.toString(), token.address],
    queryFn: () => quoteRegistration(publicClient(MAINNET), label!, YEAR, token.address),
    select: (q) => q.premium,
    enabled: pricesWanted,
    staleTime: 30_000,
  })
  const prem = premium.data ?? 0n
  const oneYear = pricing.data ? ceilToCent(priceFor(pricing.data, priceLabel, YEAR) + prem, token.decimals) : 0n
  const usdText = usd ?? (oneYear > 0n ? fmtToken(oneYear, token.decimals) : "")
  const budgetAmount = parseDollars(usdText, token.decimals)
  const solution = useMemo(() => (mode === "budget" && pricing.data && label && budgetAmount !== null && budgetAmount > prem ? solveBudget(pricing.data, label, budgetAmount - prem) : null), [mode, pricing.data, label, budgetAmount, prem])
  const seconds = useMemo(() => {
    if (mode === "budget") return solution?.duration ?? 0n
    if (durKind === "date") {
      // until the start of that day (UTC), from now
      const target = Date.parse(`${untilDate}T00:00:00Z`)
      if (!Number.isFinite(target)) return 0n
      const s = BigInt(Math.floor(target / 1000)) - BigInt(Math.floor(Date.now() / 1000))
      return s > 0n && s <= 100n * YEAR ? s : 0n
    }
    const y = Number(years)
    return Number.isFinite(y) && y > 0 ? yearsToSeconds(Math.min(y, 100)) : 0n
  }, [mode, years, solution, durKind, untilDate])
  const tooShort = seconds > 0n && seconds < MIN_SECONDS
  const quote = useQuery({
    queryKey: ["register-quote", label, seconds.toString(), token.address],
    queryFn: () => quoteRegistration(publicClient(MAINNET), label!, seconds, token.address),
    enabled: pricesWanted && seconds >= MIN_SECONDS,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  })
  const amount = quote.data && quote.data.duration === seconds && quote.data.token === token.address ? quote.data.amount : undefined
  const tier = pricing.data && seconds > 0n ? tierFor(pricing.data, seconds) : null
  const offer = useMemo(() => (open ? nextOffer(solution, budgetAmount !== null ? budgetAmount - prem : null, pricing.data, token.decimals) : null), [open, solution, budgetAmount, prem, pricing.data, token.decimals])
  const tip = useMemo(() => (open && mode === "duration" ? durationTip(pricing.data, label ?? undefined, seconds, token.decimals) : null), [open, mode, pricing.data, label, seconds, token.decimals])
  const perYear = amount && seconds > 0n ? ((amount - prem) * YEAR) / seconds : null

  const balance = useReadContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: address ? [address] : undefined, chainId: MAINNET, query: { enabled: !!address } })
  const enough = amount !== undefined && balance.data !== undefined && balance.data >= amount

  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState<Record<string, string>>({})
  const profileErrors = useMemo(() => Object.fromEntries(PROFILE.map((f) => [f.id, profile[f.id]?.trim() ? validateValue(textDef(f.key), profile[f.id].trim()) : null]).filter(([, e]) => e)), [profile])
  const records = useMemo(() => Object.fromEntries(PROFILE.map((f) => [f.id, profile[f.id]?.trim() ?? ""]).filter(([, v]) => v)), [profile])

  const canStart = isConnected && !!address && open && !busy && amount !== undefined && enough && !tooShort && !quote.isFetching && Object.keys(profileErrors).length === 0
  const go = () => {
    if (!canStart || !name || !label || amount === undefined) return
    sfx.pop()
    void reg.start({ name, label, owner: address!, duration: seconds, token: token.address, amount, records })
  }

  return (
    <Screen>
      <TopBar title="Register a Name" art="✨" />
      <div className="col">
        {/* ------------------------------------------------------------ the name */}
        <section className="card mt-1 p-4 sm:p-5">
          <label className="flex min-h-[60px] items-center gap-2.5 rounded-inner bg-paper py-2 pr-2 pl-2.5 ring-primary/40 focus-within:ring-[3px]">
            {name ? <Avatar name={name} size={42} /> : <span className="grid size-[42px] shrink-0 place-items-center"><Art e="🔍" size={28} /></span>}
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="yourname.eth"
              aria-label="name to register"
              autoFocus={!given}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              disabled={busy}
              className="min-w-0 flex-1 bg-transparent text-title3 sm:text-title2 font-semibold outline-none placeholder:font-medium placeholder:text-faint"
            />
            {typed && !busy ? (
              <button type="button" onClick={() => setTyped("")} aria-label="clear" className="grid size-11 shrink-0 place-items-center rounded-full text-faint hover:bg-sand hover:text-ink">
                <Icon name="close" className="text-[22px]" />
              </button>
            ) : null}
          </label>
          <div className="mt-3 min-h-8 px-1">
            {!typed.trim() ? (
              <Line art="👆">Type the name you want</Line>
            ) : !read?.ok || !name ? (
              <Line art="🙅">{read && !read.ok ? read.problem : null}</Line>
            ) : free.isLoading ? (
              <Skel className="h-7 w-56 !rounded-full" />
            ) : free.isError ? (
              <Line art="⚠️" tone="err">Couldn't check {read.display}. <button type="button" className="font-semibold text-primary underline" onClick={() => free.refetch()}>Try again</button></Line>
            ) : !free.data?.valid ? (
              <Line art="🙅">{read.display} can't be registered. Names need at least 3 characters.</Line>
            ) : reg.flow.kind === "done" ? (
              <Chip tone="info" className="animate-popin"><Art e="🏠" size={16} /> Yours</Chip>
            ) : open ? (
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone="ok" className="animate-popin"><Art e="🎉" size={16} /> Available</Chip>
                {prem > 0n ? <Chip tone="wait"><Art e="📉" size={16} /> Recently released · price falling</Chip> : null}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <Chip tone="err"><Art e="🔒" size={16} /> Taken</Chip>
                <Btn size="sm" tone="white" to={`/${name}`}><Avatar name={name} size={22} /> Open {shortName(name, 18)}</Btn>
              </div>
            )}
            {read?.ok && read.changed ? (
              <p className="t-small mt-2">
                ENS reads this as <b className="font-semibold text-ink">{read.display}</b>
              </p>
            ) : null}
          </div>
        </section>

        {reg.error ? <Note tone="err" art="⚠️" className="mt-4" title={reg.error} action={<Btn size="sm" tone="white" onClick={reg.clearError}>OK</Btn>} /> : null}

        {busy && name ? (
          <Progress name={name} flow={reg.flow} setup={reg.setup} onRegister={() => void reg.register()} onRecommit={() => void reg.recommit()} onRetrySetup={reg.retrySetup} onAbandon={reg.abandon} />
        ) : open && label ? (
          <>
            {/* ------------------------------------------------------------ how long */}
            <Segmented
              className="mt-5"
              options={[
                { value: "duration", label: "By years", art: "🗓️" },
                { value: "budget", label: "By budget", art: "🐷" },
              ]}
              value={mode}
              onChange={(m) => {
                sfx.pop()
                setMode(m)
              }}
            />
            <div className="mt-4 animate-rise" key={mode}>
              {pricing.isLoading ? (
                <Skel className="h-64 !rounded-card" />
              ) : mode === "budget" ? (
                <BudgetPanel usdText={usdText} setUsd={setUsd} budget={budgetAmount} decimals={token.decimals} tiers={tierList} costs={costs.map((c) => ceilToCent(c + prem, token.decimals))} seconds={seconds} offer={offer} />
              ) : (
                <DurationPanel
                  years={years}
                  setYears={setYears}
                  durKind={durKind}
                  setDurKind={setDurKind}
                  untilDate={untilDate}
                  setUntilDate={setUntilDate}
                  seconds={seconds}
                  minDate={isoDay(now + MIN_SECONDS)}
                  derivedDate={seconds > 0n ? isoDay(now + seconds) : undefined}
                  dateError={tooShort ? `At least ${minDays} days` : durKind === "date" && untilDate && seconds === 0n ? "Pick a date in the future" : null}
                />
              )}
              {mode === "duration" ? <DurationTipCard tip={tip} decimals={token.decimals} onPick={(y) => { setDurKind("years"); setYears(String(y)) }} /> : null}
              {mode === "budget" ? (
                <Treasures items={tierList.map((t, i) => ({ years: t.years, off: t.off, sub: costs[i] ? `$${fmtPrice(costs[i] + prem, token.decimals)}` : undefined }))} active={tier?.years ?? -1} onPick={(y) => {
                  const i = tierList.findIndex((t) => t.years === y)
                  if (i >= 0) setUsd(fmtPrice(costs[i] + prem, token.decimals))
                }} />
              ) : (
                <Treasures items={QUICK_YEARS.map((y) => ({ years: y, off: pricing.data ? tierFor(pricing.data, yearsToSeconds(y)).off : 0 }))} active={QUICK_YEARS.includes(Number(years)) ? Number(years) : -1} onPick={(y) => { setDurKind("years"); setYears(String(y)) }} />
              )}
            </div>

            {/* ------------------------------------------------------------ a profile, if they like */}
            <section className="card mt-6 p-4 sm:p-5">
              <button type="button" onClick={() => { sfx.pop(); setProfileOpen((o) => !o) }} aria-expanded={profileOpen} className="flex w-full items-center gap-3 text-left">
                <Art e="🪄" size={44} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="t-h3 block">Add a profile now?</span>
                  <span className="t-small block">Optional. A bio and your links, saved with the name.</span>
                </span>
                <Icon name={profileOpen ? "close" : "arrow"} className={cn("text-[22px] text-soft", !profileOpen && "rotate-90")} />
              </button>
              {profileOpen ? (
                <div className="mt-4 grid gap-4 animate-rise">
                  {PROFILE.map((f) =>
                    f.area ? (
                      <TextArea key={f.id} label={<span className="flex items-center gap-2"><Art e={f.art} size={22} /> {f.label}</span>} rows={3} value={profile[f.id] ?? ""} placeholder={f.placeholder} onChange={(e) => setProfile((p) => ({ ...p, [f.id]: e.target.value }))} />
                    ) : (
                      <Field key={f.id} label={<span className="flex items-center gap-2"><Art e={f.art} size={22} /> {f.label}</span>} value={profile[f.id] ?? ""} placeholder={f.placeholder} hint={f.hint} error={profileErrors[f.id] ?? undefined} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setProfile((p) => ({ ...p, [f.id]: e.target.value }))} />
                    )
                  )}
                </div>
              ) : null}
            </section>

            {/* ------------------------------------------------------------ the deal */}
            <section className="card mt-6 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sub font-semibold text-soft">{name} for {seconds > 0n ? fmtDuration(seconds) : "—"}</div>
                  <div className="t-title mt-1 tabular">{amount !== undefined ? `${fmtPrice(amount, token.decimals)} ${token.symbol}` : quote.isError ? "—" : seconds >= MIN_SECONDS ? <Skel className="h-8 w-40" /> : "—"}</div>
                </div>
                {quote.isError ? <Chip tone="err">Couldn't check</Chip> : amount !== undefined && !quote.isFetching ? <Chip tone="ok" className="animate-popin"><Art e="✅" size={16} /> Checked by ENS</Chip> : null}
              </div>
              <Facts
                className="mt-5"
                items={[
                  { label: "Yours until", value: seconds > 0n ? niceDate(BigInt(Math.floor(Date.now() / 1000)) + seconds) : "—" },
                  { label: "Discount", value: tier ? (tier.off ? `${tier.off}% off` : "None") : "—" },
                  { label: "Per year", value: perYear !== null ? `${fmtPrice(perYear, token.decimals)} ${token.symbol}` : "—" },
                  ...(prem > 0n ? [{ label: "Premium", value: <span>{fmtPrice(prem, token.decimals)} {token.symbol} <span className="text-soft">· falling</span></span> }] : []),
                ]}
              />
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-sub font-semibold">Pay with</span>
                <div className="flex gap-2">
                  {PAY_TOKENS.map((t) => (
                    <button key={t.symbol} type="button" aria-pressed={token.symbol === t.symbol} onClick={() => { sfx.pop(); setToken(t); setUsd(null) }} className={cn("press flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sub font-semibold", token.symbol === t.symbol ? "bg-primary text-white shadow-[0_3px_0_var(--primary-d)]" : "bg-sand text-soft")}>
                      <Art e="🪙" size={20} /> {t.symbol}
                    </button>
                  ))}
                </div>
                {address && balance.data !== undefined ? <span className={cn("t-small tabular sm:ml-auto", amount !== undefined && !enough && "!text-err font-semibold")}>You have {fmtToken(balance.data, token.decimals)} {token.symbol}</span> : null}
              </div>
              <div className="mt-5">
                {!isConnected ? (
                  <ConnectButton />
                ) : (
                  <Btn block size="lg" disabled={!canStart} onClick={go}>
                    <Art e="✨" size={24} /> Register {shortName(name!, 16)}
                  </Btn>
                )}
                <p className="mt-3 text-center text-sub font-medium text-soft">
                  {!isConnected
                    ? "Connect the wallet that will own it"
                    : tooShort
                      ? <span className="text-err">The shortest registration is {minDays} days</span>
                    : amount !== undefined && balance.data !== undefined && !enough
                      ? <span className="text-err">Not enough {token.symbol} in {shortAddr(address!, 4)}</span>
                      : "Two steps a minute apart: reserve it, then register it. It's yours, in this wallet."}
                </p>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </Screen>
  )
}

function Line({ art, tone, children }: { art: string; tone?: "err"; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-center gap-2 text-body font-semibold", tone === "err" ? "text-err" : "text-soft")}>
      <Art e={art} size={22} /> <span>{children}</span>
    </div>
  )
}

/* ---------------------------------------------------------------------------------- the three steps */

const WHAT_SIGN: Record<Stage["what"], string> = {
  batch: "Confirm in your wallet: reserve the name and save the profile",
  approve: "Approve the payment in your wallet",
  commit: "Reserve the name in your wallet",
  setup: "Save the profile in your wallet",
  register: "Register it in your wallet",
}
const WHAT_MINING: Record<Stage["what"], string> = {
  batch: "Reserving the name…",
  approve: "Approving the payment…",
  commit: "Reserving the name…",
  setup: "Saving the profile…",
  register: "Registering…",
}

/** Reserve → wait a minute → register, with the profile saved along the way, then the celebration. */
function Progress({ name, flow, setup, onRegister, onRecommit, onRetrySetup, onAbandon }: { name: string; flow: Flow; setup: Setup; onRegister: () => void; onRecommit: () => void; onRetrySetup: () => void; onAbandon: () => void }) {
  const at = flow.kind === "committing" ? 0 : flow.kind === "waiting" ? 1 : flow.kind === "ready" || flow.kind === "registering" ? 2 : flow.kind === "done" ? 3 : 0
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (flow.kind === "done") cheer(card.current)
  }, [flow.kind])

  if (flow.kind === "done") {
    return (
      <section ref={card} className="card relative mt-5 overflow-hidden px-5 pt-7 pb-6 text-center animate-popin">
        <div aria-hidden className="pointer-events-none absolute inset-[-60%] animate-[spin_18s_linear_2] bg-[repeating-conic-gradient(var(--ok-bg)_0_15deg,var(--cloud)_15deg_30deg)] opacity-80" />
        <div className="relative">
          <Mascot size={120} mood="happy" className="mx-auto" />
          <div className="mt-3 text-body font-semibold text-purple">It's yours!</div>
          <h2 className="t-title mt-1 break-words">{name}</h2>
          <Facts className="mt-5 bg-white/85 text-left" items={[{ label: "Transaction", value: <Addr value={flow.hash} kind="tx" chars={5} /> }]} />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Btn tone="white" to={`/${name}`}>Open it</Btn>
            <Btn to={`/${name}/profile?edit=picture`}><Art e="🪄" size={22} /> Dress it up</Btn>
          </div>
          <ShareWin className="mt-3" url={shareLink(window.location.origin, name, { registered: true })} text={`I just registered ${name} 🎉`} />
        </div>
      </section>
    )
  }

  const steps = [
    { art: "🔖", title: "Reserve it", sub: "Locks the name in for you, secretly" },
    { art: "⏳", title: "Wait a minute", sub: "So nobody can jump ahead of you" },
    { art: "✨", title: "Register it", sub: "Pays and makes it yours" },
  ]
  return (
    <section className="card mt-5 p-5">
      <div className="flex items-center gap-2">
        <Dots total={3} at={Math.min(at, 2)} />
        <span className="t-tiny">Step {Math.min(at, 2) + 1} of 3</span>
      </div>
      <ol className="mt-4 grid gap-3">
        {steps.map((s, i) => {
          const done = i < at
          const now = i === at
          return (
            <li key={s.title} className={cn("flex items-center gap-3 rounded-inner p-3", now ? "bg-lilac" : "bg-paper", !done && !now && "opacity-60")}>
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-white", now && "animate-pulse-soft")}>
                {done ? <Art e="✅" size={26} /> : <Art e={s.art} size={26} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-h3 block">{s.title}</span>
                <span className="t-small block">{s.sub}</span>
              </span>
              {i === 1 && flow.kind === "waiting" ? <Countdown until={flow.readyAt} /> : null}
            </li>
          )
        })}
      </ol>

      {/* the profile and resolver, saved during the wait when the wallet didn't batch them */}
      {setup.state !== "idle" && setup.state !== "done" ? (
        <Note className="mt-4" tone={setup.state === "failed" ? "err" : "wait"} art="🪄" title={setup.state === "failed" ? "Couldn't save the profile" : setup.state === "sign" ? WHAT_SIGN.setup : WHAT_MINING.setup} action={setup.state === "failed" ? <Btn size="sm" tone="white" onClick={onRetrySetup}>Try again</Btn> : undefined}>
          {setup.state === "failed" ? setup.error : "It sets the name up to point to your wallet, while the minute passes."}
        </Note>
      ) : null}

      <div className="mt-5">
        {flow.kind === "committing" || flow.kind === "registering" ? (
          <div className="flex items-center justify-center gap-3 rounded-inner bg-paper p-4 text-body font-semibold">
            <Art e={flow.stage.state === "sign" ? "👛" : "⏳"} size={26} className="animate-pulse-soft" />
            {flow.stage.state === "sign" ? WHAT_SIGN[flow.stage.what] : WHAT_MINING[flow.stage.what]}
          </div>
        ) : flow.kind === "waiting" ? (
          <Btn block size="lg" disabled>Register in a moment…</Btn>
        ) : flow.kind === "ready" ? (
          <Btn block size="lg" tone="green" disabled={setup.state === "sign" || setup.state === "mining"} onClick={onRegister}>
            <Art e="✨" size={24} /> Register {shortName(name, 16)}
          </Btn>
        ) : flow.kind === "expired" ? (
          <Note tone="wait" art="⌛" title="The reservation ran out" action={<Btn size="sm" onClick={onRecommit}>Reserve again</Btn>}>
            It lasts a day. Nothing was paid yet.
          </Note>
        ) : null}
        {flow.kind === "ready" ? <p className="t-small mt-3 text-center">Ready. The reservation lasts a day.</p> : null}
        {flow.kind === "ready" || flow.kind === "waiting" || flow.kind === "expired" ? (
          <button type="button" className="t-small mt-3 w-full font-semibold" onClick={onAbandon}>Start over</button>
        ) : null}
      </div>
    </section>
  )
}

/** seconds left, ticking, in a ring */
function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  const share = Math.min(1, left / 61)
  return (
    <span className="relative grid size-14 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(var(--primary) ${share * 360}deg, var(--sand) 0)` }} aria-label={`${left} seconds left`}>
      <span className="grid size-11 place-items-center rounded-full bg-white text-body font-bold tabular">{left}</span>
    </span>
  )
}
