import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { erc20Abi } from "viem"
import { normalize } from "viem/ens"
import { useConnection, useReadContract } from "wagmi"
import { cn } from "cn"
import { Addr, Art, Avatar, Btn, Chip, Dots, Facts, Icon, Row, Rows, Screen, Segmented, Sheet, Shelf, Skel, TopBar, TxSteps, type TxPhase, ShareButton } from "@/kit"
import { award, cheer, sfx } from "@/game"
import { useShell } from "@/shell/context"
import { useRenewInfo, useRenewQuote, useRentPricing } from "@/hooks/useRenew"
import { PAY_TOKENS, type PayToken, RENEW, type Tier, YEAR, ceilToCent, fmtDuration, fmtToken, isEthSecondLevel, parseDollars, priceFor, solveBudget, tierFor, yearsToSeconds } from "@/lib/ens/renew"
import { daysUntil, fmtDate, shortAddr } from "@/lib/format"
import { Extensions } from "./Extensions"
import { MAINNET, QUICK_YEARS, SAMPLE_LABEL, discountTiers, nextOffer, niceDate, tierCosts, durationTip } from "./logic"
import { BudgetPanel, DurationPanel, DurationTipCard, Treasures } from "./Panels"
import { Piggy } from "./Piggy"
import { type Done, type Step, useExtend } from "./useExtend"
import { YearsTrack } from "./YearsTrack"
import { YourNames, useEthNames } from "./YourNames"

type Mode = "budget" | "duration"
type DurationKind = "years" | "date"

/**
 * Extend a Name: pick a name, then feed the piggy bank (a budget buys the longest term) or pick
 * the years (the price follows), pay in USDC or DAI. Every price is confirmed by the registrar
 * before anything is signed, so what is shown is what is charged.
 */
export default function RenewApp() {
  const { name: given } = useParams<{ name?: string }>()
  const nav = useNavigate()
  const { openWallet } = useShell()
  const { address, isConnected, chainId: walletChainId } = useConnection()
  const [typed, setTyped] = useState(given ?? "")
  const name = useMemo(() => {
    const raw = typed.trim().toLowerCase()
    if (!raw.includes(".")) return null
    try {
      return normalize(raw)
    } catch {
      return null
    }
  }, [typed])

  // the address bar follows the name, and a link to another name fills the field
  useEffect(() => {
    if (name && name !== given) nav(`/renew/${name}`, { replace: true })
  }, [name, given, nav])
  const lastGiven = useRef(given)
  useEffect(() => {
    if (given !== lastGiven.current) {
      lastGiven.current = given
      if (given && given !== name) setTyped(given)
    }
  }, [given, name])

  const info = useRenewInfo(name)
  const label = info.data?.label
  const renewable = !!info.data?.renewer && (info.data.status === "registered" || info.data.status === "grace")
  const [mode, setMode] = useState<Mode>("budget")
  const [token, setToken] = useState<PayToken>(PAY_TOKENS[0])
  const pricing = useRentPricing(token.address)
  const [years, setYears] = useState("1")
  const [untilDate, setUntilDate] = useState("")
  const [durKind, setDurKind] = useState<DurationKind>("years")
  const [usd, setUsd] = useState<string | null>(null)

  const priceLabel = label && renewable ? label : SAMPLE_LABEL
  const tierList = useMemo(() => (pricing.data ? discountTiers(pricing.data) : []), [pricing.data])
  const costs = useMemo(() => (pricing.data ? tierCosts(pricing.data, priceLabel, token.decimals) : []), [pricing.data, priceLabel, token.decimals])
  // the budget starts at one year for this name, the usual ask; the nudge under the slider offers the bigger tiers
  const oneYear = pricing.data ? ceilToCent(priceFor(pricing.data, priceLabel, YEAR), token.decimals) : 0n
  const defaultUsd = oneYear > 0n ? fmtToken(oneYear, token.decimals) : ""
  const usdText = usd ?? defaultUsd
  const budgetAmount = parseDollars(usdText, token.decimals)
  // ens-budget's solver, run locally on every change so the pig and the cards answer at once
  const solution = useMemo(() => (mode === "budget" && pricing.data && label && budgetAmount !== null ? solveBudget(pricing.data, label, budgetAmount) : null), [mode, pricing.data, label, budgetAmount])

  const wantedSeconds = useMemo(() => {
    if (mode === "duration") {
      if (durKind === "date") {
        const target = Date.parse(`${untilDate}T00:00:00Z`)
        if (!Number.isFinite(target) || !info.data?.expiry) return 0n
        const s = BigInt(Math.floor(target / 1000)) - info.data.expiry
        return s > 0n && s <= 100n * YEAR ? s : 0n
      }
      const y = Number(years)
      return Number.isFinite(y) && y > 0 ? yearsToSeconds(Math.min(y, 100)) : 0n
    }
    return solution?.duration ?? 0n
  }, [mode, years, durKind, untilDate, info.data?.expiry, solution])
  // the contract-confirmed quote: ens-budget's quoteRenewal for a budget, getRenewPrice for a term
  const quote = useRenewQuote(
    mode === "budget" ? { mode, label, token: token.address, budget: budgetAmount } : { mode, label, token: token.address, renewer: info.data?.renewer ?? null, duration: wantedSeconds, pricing: pricing.data },
    renewable
  )
  const seconds = quote.data?.duration ?? wantedSeconds
  const amount = quote.data?.amount
  const tier = pricing.data && seconds > 0n ? tierFor(pricing.data, seconds) : null
  const offer = useMemo(() => (renewable ? nextOffer(solution, budgetAmount, pricing.data, token.decimals) : null), [renewable, solution, budgetAmount, pricing.data, token.decimals])
  // by years or by date: is a longer term cheaper, or a discount a small top-up away? (ens-budget's solver)
  const tip = useMemo(() => (renewable && mode === "duration" ? durationTip(pricing.data, label, wantedSeconds, token.decimals) : null), [renewable, mode, pricing.data, label, wantedSeconds, token.decimals])
  const perYear = amount && seconds > 0n ? (amount * YEAR) / seconds : null
  const confirmed = !!quote.data && !quote.isFetching && !quote.isError && quote.data.label === label && quote.data.token === token.address

  // wallet side: balance and allowance for the chosen token
  const balance = useReadContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: address ? [address] : undefined, chainId: MAINNET, query: { enabled: !!address } })
  const allowance = useReadContract({ address: token.address, abi: erc20Abi, functionName: "allowance", args: address && info.data?.renewer ? [address, info.data.renewer] : undefined, chainId: MAINNET, query: { enabled: !!address && !!info.data?.renewer } })
  const enough = amount !== undefined && balance.data !== undefined && balance.data >= amount
  const approved = amount !== undefined && allowance.data !== undefined && allowance.data >= amount

  const [done, setDone] = useState<Done | null>(null)
  const [sheet, setSheet] = useState(false)
  const flow = useExtend({
    onApproved: () => allowance.refetch(),
    onDone: (d) => {
      setDone(d)
      setSheet(false)
      balance.refetch()
      allowance.refetch()
    },
  })
  const busy = flow.busy
  const canPay = renewable && !!amount && amount > 0n && isConnected && enough && !busy && !quote.isFetching
  const go = () => {
    if (!quote.data || !address || !name) return
    sfx.pop()
    setSheet(true)
    void flow.extend({ quote: quote.data, name, address, token, walletChainId, from: info.data?.expiry ?? null })
  }

  const [picking, setPicking] = useState(false)
  const { all: myNames } = useEthNames()
  const yours = !!name && myNames.some((n) => n.name === name)
  const showDone = done && done.name === name ? done : null
  const dateError = mode === "duration" && durKind === "date" && untilDate && wantedSeconds === 0n && info.data?.expiry ? `Pick a day after ${niceDate(info.data.expiry)}` : null
  const pickYears = (y: number) => {
    sfx.pop()
    if (mode === "duration") {
      setDurKind("years")
      setYears(String(y))
    } else if (pricing.data && label) {
      setUsd(fmtToken(ceilToCent(priceFor(pricing.data, label, BigInt(y) * YEAR), token.decimals), token.decimals))
    }
  }

  return (
    <Screen>
      <TopBar
        title="Extend a Name"
        art="🗓️"
        right={
          name ? (
            <ShareButton path={`/renew/${name}`} title={`Extend ${name}`} />
          ) : undefined
        }
      />
      <div className="col">
        {/* ------------------------------------------------------------ the name */}
        <section className="card mt-1 p-4 sm:p-5">
          <label className="flex min-h-[60px] items-center gap-2.5 rounded-[20px] bg-paper py-2 pr-2 pl-2.5 ring-primary/40 focus-within:ring-[3px]">
            {name && isEthSecondLevel(name) ? <Avatar name={name} size={42} /> : <span className="grid size-[42px] shrink-0 place-items-center"><Art e="🔍" size={28} /></span>}
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="alice.eth"
              aria-label="name to extend"
              autoFocus={!given}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              className="min-w-0 flex-1 bg-transparent text-[clamp(19px,5.4vw,24px)] font-semibold outline-none placeholder:font-medium placeholder:text-faint"
            />
            {typed ? (
              <button type="button" onClick={() => setTyped("")} aria-label="clear" className="grid size-10 shrink-0 place-items-center rounded-full text-faint hover:bg-sand hover:text-ink">
                <Icon name="close" className="text-[22px]" />
              </button>
            ) : null}
          </label>
          <div className="mt-3 min-h-8 px-1">
            <NameStatus typed={typed} name={name} info={info} canPick={isConnected && myNames.length > 0} yours={yours} />
            {name && renewable && isConnected && !yours ? (
              <div className="mt-2 flex items-center gap-2 text-[14px] font-medium text-soft">
                <Art e="🤝" size={20} /> Not yours. Anyone can extend it; it stays theirs.
              </div>
            ) : null}
          </div>
          {(isConnected && myNames.length > 0) || (name && info.data?.status !== "unregistered") ? (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {isConnected && myNames.length > 0 ? (
                <Btn size="sm" tone="white" onClick={() => setPicking(true)}>
                  <Art e="🗂️" size={20} /> Your names
                </Btn>
              ) : null}
              {name && info.data?.status !== "unregistered" ? (
                <Btn size="sm" tone="white" to={`/${name}`}>
                  <Art e="🏷️" size={20} /> Open record
                </Btn>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* ------------------------------------------------------------ the game */}
        {!renewable ? (
          info.isLoading ? (
            <div className="mt-5 grid gap-4">
              <Skel className="h-12 !rounded-full" />
              <Skel className="h-56 !rounded-[28px]" />
            </div>
          ) : (
            info.isError ? null : <Sleeping name={name} status={info.data?.status} onPick={isConnected && myNames.length ? () => setPicking(true) : undefined} />
          )
        ) : showDone ? (
          <Receipt done={showDone} onAgain={() => setDone(null)} />
        ) : (
          <>
            <Segmented
              className="mt-5"
              options={[
                { value: "budget", label: "By budget", art: "🐷" },
                { value: "duration", label: "By duration", art: "🗓️" },
              ]}
              value={mode}
              onChange={(m) => {
                sfx.pop()
                setMode(m)
              }}
            />

            <div className="mt-4 animate-rise" key={mode}>
              {pricing.isLoading ? (
                <Skel className="h-64 !rounded-[28px]" />
              ) : mode === "budget" ? (
                <BudgetPanel usdText={usdText} setUsd={setUsd} budget={budgetAmount} decimals={token.decimals} tiers={tierList} costs={costs} seconds={seconds} offer={offer} busy={busy} />
              ) : (
                <DurationPanel
                  years={years}
                  setYears={setYears}
                  durKind={durKind}
                  setDurKind={setDurKind}
                  untilDate={untilDate}
                  setUntilDate={setUntilDate}
                  seconds={seconds}
                  minDate={info.data?.expiry ? fmtDate(info.data.expiry + 86_400n) : undefined}
                  derivedDate={info.data?.expiry && seconds > 0n ? fmtDate(info.data.expiry + seconds) : undefined}
                  dateError={dateError}
                  busy={busy}
                />
              )}
              {mode === "duration" ? (
                <DurationTipCard
                  tip={tip}
                  decimals={token.decimals}
                  busy={busy}
                  onPick={(y) => {
                    setDurKind("years")
                    setYears(String(y))
                  }}
                />
              ) : null}
              {mode === "budget" ? (
                <Treasures items={tierList.map((t, i) => ({ years: t.years, off: t.off, sub: fmtToken(costs[i] ?? 0n, token.decimals) === "0.00" ? undefined : `$${fmtToken(costs[i], token.decimals)}` }))} active={tier?.years ?? -1} busy={busy} onPick={(y) => {
                  const i = tierList.findIndex((t) => t.years === y)
                  if (i >= 0) setUsd(fmtToken(costs[i], token.decimals))
                }} />
              ) : (
                <Treasures
                  items={QUICK_YEARS.map((y) => ({ years: y, off: pricing.data ? tierFor(pricing.data, yearsToSeconds(y)).off : 0 }))}
                  active={durKind === "years" && QUICK_YEARS.includes(Number(years)) ? Number(years) : -1}
                  busy={busy}
                  onPick={(y) => {
                    setDurKind("years")
                    setYears(String(y))
                  }}
                />
              )}
            </div>

            {/* ------------------------------------------------------------ the deal */}
            <section className="card mt-6 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-soft">{mode === "budget" ? "Your budget buys" : "That costs"}</div>
                  <div className={cn("mt-1 tabular", mode === "budget" && fmtDuration(seconds).length > 14 ? "t-h2" : "t-title")}>
                    {mode === "budget" ? (seconds > 0n ? fmtDuration(seconds) : "—") : amount !== undefined ? `${fmtToken(amount, token.decimals)} ${token.symbol}` : quote.isError ? "—" : <Skel className="h-8 w-40" />}
                  </div>
                </div>
                {quote.isError ? (
                  <Chip tone="err">Couldn't check</Chip>
                ) : confirmed ? (
                  <Chip tone="ok" className="animate-popin"><Art e="✅" size={16} /> Checked by ENS</Chip>
                ) : seconds > 0n || (budgetAmount ?? 0n) > 0n ? (
                  <Chip tone="wait"><Art e="⏳" size={16} /> Checking</Chip>
                ) : null}
              </div>

              <YearsTrack seconds={seconds} from={info.data?.expiry ?? null} tiers={tierList} onPick={busy ? undefined : pickYears} className="mt-4" />

              <Facts
                className="mt-5"
                items={[
                  { label: "New expiry", value: info.data?.expiry && seconds > 0n ? niceDate(info.data.expiry + seconds) : "—" },
                  mode === "budget" ? { label: "Price", value: amount !== undefined ? `${fmtToken(amount, token.decimals)} ${token.symbol}` : "—" } : { label: "Term", value: seconds > 0n ? fmtDuration(seconds) : "—" },
                  { label: "Rate", value: tier ? (tier.off ? `${tier.off}% off · ${tier.years}+ years` : "Standard") : "—" },
                  { label: "Per year", value: perYear !== null ? `${fmtToken(perYear, token.decimals)} ${token.symbol}` : "—" },
                  ...(mode === "budget" && budgetAmount !== null && amount !== undefined && budgetAmount - amount >= 10n ** BigInt(token.decimals) / 100n ? [{ label: "Left over", value: <span className="text-soft">{fmtToken(budgetAmount - amount, token.decimals)} {token.symbol}</span> }] : []),
                  { label: "Seconds", value: <span className="font-medium text-faint tabular">{seconds > 0n ? seconds.toLocaleString("en-US") : "—"}</span> },
                ]}
              />

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-[15px] font-semibold">Pay with</span>
                <div className="flex gap-2">
                  {PAY_TOKENS.map((t) => (
                    <button
                      key={t.symbol}
                      type="button"
                      disabled={busy}
                      aria-pressed={token.symbol === t.symbol}
                      onClick={() => {
                        sfx.pop()
                        setToken(t)
                        setUsd(null)
                      }}
                      className={cn("press flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold", token.symbol === t.symbol ? "bg-primary text-white shadow-[0_3px_0_var(--primary-d)]" : "bg-sand text-soft")}
                    >
                      <Art e="🪙" size={20} /> {t.symbol}
                    </button>
                  ))}
                </div>
                {address && balance.data !== undefined ? (
                  <span className={cn("t-small tabular sm:ml-auto", amount !== undefined && !enough && "!text-err font-semibold")}>You have {fmtToken(balance.data, token.decimals)} {token.symbol}</span>
                ) : null}
              </div>

              <div className="mt-5">
                {!isConnected ? (
                  <Btn block size="lg" onClick={openWallet}>
                    <Art e="👛" size={28} /> Connect a wallet
                  </Btn>
                ) : (
                  <Btn block size="lg" disabled={!canPay} onClick={go}>
                    {!approved && amount ? `Approve ${token.symbol} and extend` : "Extend it"}
                  </Btn>
                )}
                <div className="mt-3 flex min-h-6 items-center justify-center gap-2 text-center text-[14px] font-medium text-soft">
                  {!isConnected ? (
                    "Anyone can extend any .eth name"
                  ) : quote.isError ? (
                    <span className="text-err">{(quote.error as Error).message.split("\n")[0].slice(0, 140)}</span>
                  ) : amount !== undefined && balance.data !== undefined && !enough ? (
                    <span className="text-err">Not enough {token.symbol} in {shortAddr(address!, 4)}</span>
                  ) : amount !== undefined && allowance.data !== undefined ? (
                    approved ? (
                      <>
                        <Dots total={1} at={0} /> 1 step
                      </>
                    ) : (
                      <>
                        <Dots total={2} at={0} /> 2 steps: approve {token.symbol}, then extend
                      </>
                    )
                  ) : null}
                </div>
              </div>
            </section>
          </>
        )}

        {name && isEthSecondLevel(name) && info.data && info.data.status !== "unregistered" ? <Extensions name={name} fresh={showDone && showDone.from ? { tx: showDone.hash, at: showDone.at, until: showDone.from + showDone.seconds } : null} /> : null}

        <Faq tiers={tierList} />
      </div>

      <YourNames open={picking} onOpenChange={setPicking} current={name} onPick={(n) => setTyped(n)} />
      <ExtendSheet
        open={sheet}
        onOpenChange={(o) => {
          setSheet(o)
          if (!o && flow.error) flow.reset()
        }}
        name={name ?? ""}
        step={flow.step}
        error={flow.error}
        amount={amount}
        token={token}
        seconds={seconds}
        newExpiry={info.data?.expiry && seconds > 0n ? info.data.expiry + seconds : null}
        renewer={info.data?.renewer ?? null}
        v2={!!info.data?.v2}
        onRetry={go}
      />
    </Screen>
  )
}

/* ---------------------------------------------------------------------------------- the name */

function NameStatus({ typed, name, info, canPick, yours }: { typed: string; name: string | null; info: ReturnType<typeof useRenewInfo>; canPick: boolean; yours: boolean }) {
  const line = (art: string, text: ReactNode, tone?: "err") => (
    <div className={cn("flex items-center gap-2 text-[15px] font-medium", tone === "err" ? "text-err" : "text-soft")}>
      <Art e={art} size={22} /> <span>{text}</span>
    </div>
  )
  if (!typed.trim()) return line("👆", canPick ? "Type a .eth name, or pick one of yours" : "Type a .eth name")
  if (!name) return line("✏️", "Add the ending, like alice.eth")
  if (!isEthSecondLevel(name)) return line("🙅", "Only .eth names can be extended. Subnames follow their parent.")
  if (info.isLoading) return <Skel className="h-7 w-56 !rounded-full" />
  if (info.isError || !info.data)
    return line(
      "⚠️",
      <>
        Couldn't read {name}.{" "}
        <button type="button" className="font-semibold text-primary underline" onClick={() => info.refetch()}>Try again</button>
      </>,
      "err"
    )
  const d = info.data
  const v2 = (
    <>
      {d.v2 ? <Chip tone="info">ENSv2</Chip> : null}
      {yours ? <Chip tone="info"><Art e="⭐" size={16} /> Yours</Chip> : null}
    </>
  )
  if (d.status === "registered") {
    const days = daysUntil(d.expiry!)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={days < 30 ? "wait" : "ok"}><Art e="🗓️" size={16} /> Expires {niceDate(d.expiry!)}</Chip>
        <Chip tone={days < 30 ? "wait" : "white"} className="tabular">{days < 1 ? "Today" : `${days.toLocaleString()} ${days === 1 ? "day" : "days"} left`}</Chip>
        {v2}
      </div>
    )
  }
  if (d.status === "grace")
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="err"><Art e="⌛" size={16} /> Expired {niceDate(d.expiry!)}</Chip>
        <Chip tone="wait">Renew by {niceDate(d.graceEnds!)}</Chip>
        {v2}
      </div>
    )
  if (d.status === "expired")
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="err"><Art e="⌛" size={16} /> Expired {niceDate(d.expiry!)}</Chip>
        <span className="text-[14px] font-medium text-soft">Past its grace period</span>
      </div>
    )
  return line("🌱", `${name} is not registered`)
}

/** No name to extend yet (or one that can't be): the pig naps. */
function Sleeping({ name, status, onPick }: { name: string | null; status?: string; onPick?: () => void }) {
  const why = !name
    ? { title: "Feed the Piggy Bank", body: "Pick a name, choose a budget or a term, and watch it grow." }
    : status === "expired"
      ? { title: "Too Late to Extend", body: "Its grace period is over. Once released, anyone can register it again." }
      : status === "unregistered"
        ? { title: "Not Registered", body: "Only registered names can be extended." }
        : { title: "Nothing to Extend", body: "Pick a .eth name like alice.eth." }
  return (
    <section className="card relative mt-5 flex flex-col items-center overflow-hidden px-6 pt-6 pb-7 text-center">
      <div aria-hidden className="absolute -top-16 -left-10 size-44 rounded-full bg-butter/70" />
      <div aria-hidden className="absolute -right-12 -bottom-16 size-48 rounded-full bg-lilac/70" />
      <Piggy fill={0} sleepy className="relative w-[min(56vw,220px)]" />
      <h2 className="t-h2 relative mt-3">{why.title}</h2>
      <p className="t-body relative mt-1 max-w-[32ch]">{why.body}</p>
      {onPick ? (
        <Btn className="relative mt-5" onClick={onPick}>
          <Art e="🗂️" size={24} /> Pick one of yours
        </Btn>
      ) : null}
    </section>
  )
}

/* ---------------------------------------------------------------------------------- sending */

function ExtendSheet({ open, onOpenChange, name, step, error, amount, token, seconds, newExpiry, renewer, v2, onRetry }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  name: string
  step: Step | null
  error: string | null
  amount: bigint | undefined
  token: PayToken
  seconds: bigint
  newExpiry: bigint | null
  renewer: `0x${string}` | null
  v2: boolean
  onRetry: () => void
}) {
  const phase: TxPhase = error ? "failed" : !step ? "idle" : step.stage === "mining" ? "mining" : step.kind === "approve" ? "approve" : "sign"
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`Extending ${name}`} art="🐷" sub={step && step.total === 2 ? `Step ${step.index + 1} of 2` : "Confirm in your wallet"}>
      <div className="grid gap-4 pb-4">
        <Facts
          items={[
            { label: "Adds", value: fmtDuration(seconds) },
            { label: "New expiry", value: newExpiry ? niceDate(newExpiry) : "—" },
            { label: step?.kind === "approve" ? "Approve exactly" : "Pays exactly", value: amount !== undefined ? `${fmtToken(amount, token.decimals)} ${token.symbol}` : "—" },
            { label: step?.kind === "approve" ? "For" : "Paid to", value: renewer ? <Addr value={renewer} label={renewer.toLowerCase() === RENEW.registrar.toLowerCase() ? "ETHRegistrar" : "ETHRenewerV1"} plain /> : "—" },
          ]}
        />
        {step && step.total === 2 ? (
          <div className="flex items-center justify-center gap-3 text-[14px] font-semibold text-soft">
            <Dots total={2} at={step.index} />
            {step.kind === "approve" ? `Approve ${token.symbol}` : `Extend on ENS${v2 ? "v2" : ""}`}
          </div>
        ) : null}
        <TxSteps phase={phase} hash={step?.hash} error={error} approveLabel={`approve ${token.symbol} in your wallet`} />
        {error ? (
          <div className="flex gap-3">
            <Btn tone="white" className="flex-1" onClick={() => onOpenChange(false)}>Close</Btn>
            <Btn className="flex-1" onClick={onRetry}>Try again</Btn>
          </div>
        ) : (
          <p className="t-small text-center">Gas is set by your wallet.{step?.stage === "mining" ? " You can close this; we'll keep going." : ""}</p>
        )}
      </div>
    </Sheet>
  )
}

/* ---------------------------------------------------------------------------------- the receipt */

function Receipt({ done, onAgain }: { done: Done; onAgain: () => void }) {
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    cheer(card.current)
    const t = setTimeout(() => {
      award("extender")
      if (done.seconds >= 2n * YEAR) award("saver")
      if (done.seconds >= 6n * YEAR) award("six")
    }, 1100)
    return () => clearTimeout(t)
  }, [done.hash, done.seconds])
  const until = done.from ? done.from + done.seconds : null
  return (
    <section ref={card} className="card relative mt-5 overflow-hidden px-5 pt-7 pb-6 text-center animate-popin">
      <div aria-hidden className="pointer-events-none absolute inset-[-60%] animate-[spin_18s_linear_infinite] bg-[repeating-conic-gradient(var(--wait-bg)_0_15deg,var(--cloud)_15deg_30deg)] opacity-80" />
      <div className="relative">
        <Piggy fill={1} happy className="mx-auto w-[min(50vw,200px)]" />
        <div className="mt-3 text-[18px] font-semibold text-purple">Yay! Extended!</div>
        <h2 className="t-title mt-1 break-words">{done.name}</h2>
        {until ? <p className="t-body mt-1 !text-[17px]">now expires <b className="font-semibold text-ink">{niceDate(until)}</b></p> : null}
        <Facts
          className="mt-5 bg-white/85 text-left"
          items={[
            { label: "Added", value: fmtDuration(done.seconds) },
            { label: "Expiry", value: done.from ? <span className="tabular">{niceDate(done.from)} <span className="text-faint">→</span> {niceDate(done.from + done.seconds)}</span> : "—" },
            { label: "Paid", value: `${fmtToken(done.amount, done.token.decimals)} ${done.token.symbol}` },
            { label: "Transaction", value: <Addr value={done.hash} kind="tx" chars={5} /> },
          ]}
        />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Btn tone="white" onClick={onAgain}>Extend again</Btn>
          <Btn to={`/${done.name}`}>Open record</Btn>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------------------------- faq */

function Faq({ tiers }: { tiers: Tier[] }) {
  return (
    <Shelf title="Good to Know" art="💡">
      <Rows>
        <Row
          lead={<Art e="💎" size={30} />}
          title="How do the discounts work?"
          more={
            <p className="t-body">
              The whole term gets the rate of the highest tier it reaches{tiers.length ? `: ${tiers.map((t) => `${t.years}+ years ${t.off}% off`).join(", ")}` : ""}. Just under a tier costs more than just over it.{" "}
              <a className="font-semibold text-primary" href="https://docs.ens.domains/ensv2/eth-registrar/#multi-year-discounts" target="_blank" rel="noreferrer">ENS pricing</a>
            </p>
          }
        />
        <Row lead={<Art e="🙋" size={30} />} title="Who can extend a name?" more={<p className="t-body">Anyone. It only moves the expiry.</p>} />
        <Row lead={<Art e="⌛" size={30} />} title="What if it has expired?" more={<p className="t-body">It can still be extended in its grace period: 28 days on ENSv2, 90 days for names still on ENSv1. Then it is released.</p>} />
        <Row
          lead={<Art e="🏛️" size={30} />}
          title="Which contract is paid?"
          more={
            <p className="t-body">
              The ENS registrar, read live from mainnet:{" "}
              <a className="font-semibold text-primary" href={`https://etherscan.io/address/${RENEW.registrar}`} target="_blank" rel="noreferrer">ETHRegistrar</a> for ENSv2 names,{" "}
              <a className="font-semibold text-primary" href={`https://etherscan.io/address/${RENEW.renewerV1}`} target="_blank" rel="noreferrer">ETHRenewerV1</a> for names still on ENSv1 (it moves the v1 expiry too).
            </p>
          }
        />
      </Rows>
    </Shelf>
  )
}

