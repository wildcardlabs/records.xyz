import { useEffect, useRef, useState } from "react"
import { useConnection, useSignTypedData, useSwitchChain } from "wagmi"
import type { Address } from "viem"
import { Check } from "lucide-react"
import { cn } from "cn"
import { Addr, Art, Btn, Chip, Dots, Facts, Note, Sheet } from "@/kit"
import { award, cheer, sfx } from "@/game"
import { useShell } from "@/shell/context"
import type { Draft } from "@/hooks/useDrafts"
import type { AccountKind } from "@/hooks/useRecord"
import { ACCOUNT_CHAINS } from "@/lib/ens/chains"
import { publicClient } from "@/lib/ens/clients"
import { consentTypedData, validateConsentSignature } from "@/lib/ensip28"
import { asChainId } from "@/lib/wagmi"
import { nowSeconds, sameAddr, shortAddr } from "@/lib/format"
import { useName } from "../model"
import { STATUS, WalletFace, chainLook, niceDate } from "./bits"
import { ShareCard } from "./ShareCard"

const DAY = 86400n
const PRESETS = [
  { art: "🌱", title: "90 days", secs: 90n * DAY },
  { art: "🌼", title: "6 months", secs: 180n * DAY },
  { art: "🌳", title: "1 year", secs: 365n * DAY },
  // the spec caps a consent at two years; an hour of slack keeps it inside the cap when published later
  { art: "🏆", title: "2 years", secs: 2n * 365n * DAY - 3600n, max: true },
]
const STEPS = [
  { title: "Pick Chains", art: "🌐" },
  { title: "How Long?", art: "🗓️" },
  { title: "Sign It", art: "✍️" },
  { title: "You Did It!", art: "🎉" },
]

type Phase = "wait" | "sign" | "check" | "done" | "failed"

async function detectKind(chainId: number, account: Address): Promise<AccountKind> {
  try {
    const code = await publicClient(chainId).getCode({ address: account })
    if (!code || code === "0x") return "eoa"
    return code.toLowerCase().startsWith("0xef0100") ? "7702" : "contract"
  } catch {
    return "eoa"
  }
}

const listChains = (ids: number[]) => {
  const t = ids.map((id) => chainLook(id).title)
  return t.length <= 1 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`
}

/**
 * "Prove my wallet" as a four-step game: pick the chains the wallet lives on, pick how long the
 * proof lasts, sign (one ENSIP-28 consent per chain, each checked before it is staged), then a
 * cheer. Signed consents are staged as drafts for the owner to publish; a visitor gets a link to
 * send the owner. `initialChainId` + `target` re-sign a wallet already on the record.
 */
function ProveSheet({ open, onOpenChange, initialChainId, target }: { open: boolean; onOpenChange: (o: boolean) => void; initialChainId?: number; target?: Address }) {
  const m = useName()
  const { openWallet } = useShell()
  const { address, chainId: walletChainId, isConnected } = useConnection()
  const { signTypedDataAsync } = useSignTypedData()
  const { switchChainAsync } = useSwitchChain()
  const [step, setStep] = useState(0)
  const [chains, setChains] = useState<number[]>([ACCOUNT_CHAINS[0].chain.id])
  const [preset, setPreset] = useState(2)
  const [phase, setPhase] = useState<Record<number, Phase>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signed, setSigned] = useState<Draft[]>([])
  const doneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setPhase({})
    setSigned([])
    setBusy(false)
    if (initialChainId) {
      setChains([initialChainId])
      setStep(1)
    } else {
      setChains([ACCOUNT_CHAINS[0].chain.id])
      setStep(0)
    }
  }, [open, initialChainId])

  useEffect(() => {
    if (step === 3 && open) {
      const t = setTimeout(() => cheer(doneRef.current), 250)
      award("handshake")
      return () => clearTimeout(t)
    }
  }, [step, open])

  const mine = (chainId: number) => m.walletRows.find((r) => r.chainId === chainId && sameAddr(r.account, address))
  const wrongWallet = !!target && !!address && !sameAddr(target, address)
  const until = (i: number) => niceDate(nowSeconds() + PRESETS[i].secs)
  const toggle = (id: number) => {
    sfx.pop()
    setChains((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].sort((a, b) => ACCOUNT_CHAINS.findIndex((x) => x.chain.id === a) - ACCOUNT_CHAINS.findIndex((x) => x.chain.id === b))))
  }

  async function signAll() {
    if (!address || !m.data?.node) return
    setBusy(true)
    setError(null)
    const expiresAt = nowSeconds() + PRESETS[preset].secs
    // wallets such as MetaMask refuse typed data whose domain chain differs from the active chain
    if (walletChainId !== m.recordsChainId) {
      try {
        await switchChainAsync({ chainId: asChainId(m.recordsChainId) })
      } catch {
        /* some wallets sign regardless of the active chain */
      }
    }
    const got: Draft[] = [...signed]
    for (const chainId of chains) {
      if (got.some((d) => d.chainId === chainId)) continue
      const where = chainLook(chainId).title
      setPhase((p) => ({ ...p, [chainId]: "sign" }))
      try {
        const typed = consentTypedData(m.recordsChainId, { node: m.data.node, accountChainId: BigInt(chainId), account: address, expiresAt })
        const signature = await signTypedDataAsync(typed)
        setPhase((p) => ({ ...p, [chainId]: "check" }))
        const ok = await validateConsentSignature(publicClient(chainId), address, typed, signature)
        if (!ok) {
          setPhase((p) => ({ ...p, [chainId]: "failed" }))
          setError(`That signature doesn't check out for ${shortAddr(address)} on ${where}. If it's a smart account, it has to be set up on ${where} first.`)
          sfx.oops()
          break
        }
        const kind = await detectKind(chainId, address)
        const d: Draft = { chainId, account: address, kind, expiresAt: expiresAt.toString(), signature, signedAt: Date.now() }
        m.drafts.addDraft(d)
        got.push(d)
        setSigned([...got])
        setPhase((p) => ({ ...p, [chainId]: "done" }))
        sfx.pop()
      } catch (e) {
        setPhase((p) => ({ ...p, [chainId]: "failed" }))
        const msg = (e as Error).message?.split("\n")[0] ?? ""
        setError(/reject|denied|cancel/i.test(msg) ? "You said no in your wallet. Try again when you're ready." : msg.slice(0, 160) || "Signing didn't work. Try again.")
        sfx.oops()
        break
      }
    }
    setBusy(false)
    if (got.length > 0 && chains.every((c) => got.some((d) => d.chainId === c))) setStep(3)
  }

  const canPublishNow = m.can.accounts.allowed && m.can.accounts.capable && !m.can.accounts.checking && !m.publisher.busy
  const s = STEPS[step]

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} title={s.title} art={s.art} sub={step < 3 ? `Prove your wallet belongs to ${m.name}` : undefined}>
      <div className="pb-3">
        <div className="mb-4 flex justify-center">
          <Dots total={4} at={step} />
        </div>

        {!isConnected || !address ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <Art e="👛" size={72} className="animate-floaty" />
            <p className="t-h3">Connect the wallet you want to prove</p>
            <Btn onClick={openWallet}>Connect wallet</Btn>
          </div>
        ) : step === 0 ? (
          <>
            <WhoSigns address={address} />
            <p className="t-h3 mt-5 mb-3 px-1">Where does this wallet live?</p>
            <div className="grid grid-cols-2 gap-3">
              {ACCOUNT_CHAINS.map((c) => {
                const id = c.chain.id
                const on = chains.includes(id)
                const row = mine(id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggle(id)}
                    aria-pressed={on}
                    className={cn("press relative flex flex-col items-center gap-1.5 rounded-[24px] px-3 pt-4 pb-3 text-center transition-[background,box-shadow] duration-200", on ? "bg-lilac ring-4 ring-primary" : "bg-paper ring-2 ring-sand")}
                  >
                    <span className={cn("absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full transition-all", on ? "scale-100 bg-primary text-white" : "scale-90 bg-white text-transparent ring-2 ring-sand")}>
                      <Check className="size-4" strokeWidth={3.4} />
                    </span>
                    <Art e={chainLook(id).art} size={48} className={cn("transition-transform duration-200", on && "scale-110")} />
                    <span className="t-h3">{chainLook(id).title}</span>
                    {row ? <Chip tone={STATUS[row.status].tone} className="!text-[12px]">{STATUS[row.status].chip}</Chip> : <span className="t-small">Not yet</span>}
                  </button>
                )
              })}
            </div>
            <p className="t-small mt-3 px-1">One signature per chain. Pick the ones you use.</p>
            <Btn block size="lg" className="mt-5" disabled={chains.length === 0} onClick={() => setStep(1)}>
              Next
            </Btn>
          </>
        ) : step === 1 ? (
          <>
            <p className="t-h3 mb-3 px-1">How long should the proof last?</p>
            <div className="grid grid-cols-2 gap-3">
              {PRESETS.map((p, i) => {
                const on = preset === i
                return (
                  <button
                    key={p.title}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      sfx.pop()
                      setPreset(i)
                    }}
                    className={cn("press relative flex flex-col items-center gap-1 rounded-[24px] px-3 pt-4 pb-3 text-center transition-[background,box-shadow] duration-200", on ? "bg-mint ring-4 ring-grass" : "bg-paper ring-2 ring-sand")}
                  >
                    {p.max ? <span className="absolute top-2 right-2 rounded-full bg-sun px-2 text-[12px] font-bold leading-5">Max</span> : null}
                    <Art e={p.art} size={44} className={cn("transition-transform duration-200", on && "scale-110")} />
                    <span className="t-h3">{p.title}</span>
                    <span className="t-small tabular">until {until(i)}</span>
                  </button>
                )
              })}
            </div>
            <p className="t-small mt-3 px-1">A signature can't be taken back before it ends. The owner can still remove the wallet.</p>
            <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
              <Btn tone="white" size="lg" onClick={() => setStep(0)}>Back</Btn>
              <Btn size="lg" onClick={() => setStep(2)}>Next</Btn>
            </div>
          </>
        ) : step === 2 ? (
          <>
            <Facts
              items={[
                { label: "Name", value: <span className="break-all">{m.name}</span> },
                { label: "Wallet", value: <Addr value={address} explorer={false} /> },
                { label: chains.length === 1 ? "Chain" : "Chains", value: <span className="inline-flex flex-wrap justify-end gap-x-2 gap-y-1">{chains.map((id) => <span key={id} className="inline-flex items-center gap-1"><Art e={chainLook(id).art} size={18} />{chainLook(id).title}</span>)}</span> },
                { label: "Lasts until", value: <span className="tabular">{until(preset)}</span> },
              ]}
            />
            <SignSteps chains={chains} phase={phase} className="mt-4" />
            {wrongWallet ? (
              <Note tone="wait" art="🔁" className="mt-4" title={`Switch to ${shortAddr(target!)}`}>
                Only that wallet can sign again for itself. You're on {shortAddr(address)}.
              </Note>
            ) : error ? (
              <Note tone="err" art="🙈" className="mt-4" title="Not signed">{error}</Note>
            ) : (
              <p className="t-small mt-3 px-1 text-center">
                Free: it's a signature, not a transaction.{m.recordsChainId !== walletChainId ? ` Your wallet may ask to switch to ${chainLook(m.recordsChainId).title} first.` : ""}
              </p>
            )}
            <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
              <Btn tone="white" size="lg" disabled={busy} onClick={() => setStep(1)}>Back</Btn>
              <Btn size="lg" tone="green" disabled={busy || wrongWallet || !m.data?.node} onClick={signAll}>
                <Art e="✍️" size={24} /> {busy ? "Check your wallet…" : error ? "Try again" : chains.length > 1 ? `Sign ${chains.length} times` : "Sign it"}
              </Btn>
            </div>
          </>
        ) : (
          <div ref={doneRef}>
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <WalletFace account={address} status="draft" size={92} className="animate-popin" />
                <Art e="🤝" size={56} className="absolute -top-3 -left-9 animate-floaty" />
              </div>
              <div className="mt-3 flex gap-1">
                {signed.map((d, i) => (
                  <span key={d.chainId} className="animate-popin" style={{ animationDelay: `${200 + i * 140}ms` }}>
                    <Art e="✨" size={30} />
                  </span>
                ))}
              </div>
              <p className="t-h2 mt-2">{shortAddr(address)} signed for {m.name}</p>
              <p className="t-body mt-1">On {listChains(signed.map((d) => d.chainId))}, until {signed[0] ? niceDate(BigInt(signed[0].expiresAt)) : ""}.</p>
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-[22px] bg-butter p-4">
              <Art e="🚀" size={34} />
              <div className="min-w-0 flex-1">
                <div className="t-h3">{m.can.accounts.allowed ? "Last step: publish it" : "Next: the owner publishes it"}</div>
                <div className="t-small !text-ink/70">Then everyone can see {signed.length > 1 ? "these proofs" : "this proof"} on {m.name}.</div>
              </div>
            </div>
            {canPublishNow ? (
              <div className="mt-5 grid gap-3">
                <Btn block size="lg" tone="sun" onClick={() => { onOpenChange(false); m.publish.accounts() }}>
                  <Art e="🚀" size={24} /> Publish now
                </Btn>
                <Btn block tone="white" onClick={() => onOpenChange(false)}>Later</Btn>
              </div>
            ) : (
              <>
                <ShareCard className="mt-4" />
                <Btn block tone="white" className="mt-4" onClick={() => onOpenChange(false)}>Done</Btn>
              </>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}

/** The wallet that will sign, as a friendly face. */
function WhoSigns({ address }: { address: Address }) {
  return (
    <div className="flex items-center gap-3 rounded-[22px] bg-paper p-3">
      <WalletFace account={address} size={44} />
      <div className="min-w-0 flex-1">
        <div className="t-small">Signing with</div>
        <Addr value={address} explorer={false} chars={6} className="text-[16px]" />
      </div>
    </div>
  )
}

const PHASE: Record<Phase, { art: string; label: string }> = {
  wait: { art: "💤", label: "waiting" },
  sign: { art: "✍️", label: "sign in wallet" },
  check: { art: "🔍", label: "checking" },
  done: { art: "✅", label: "signed" },
  failed: { art: "❌", label: "not signed" },
}

/** One bubble per chain lighting up in turn: sign in the wallet → checked → done. */
function SignSteps({ chains, phase, className }: { chains: number[]; phase: Record<number, Phase>; className?: string }) {
  return (
    <ol className={cn("flex flex-wrap justify-center gap-x-3 gap-y-3 rounded-[24px] bg-paper p-4", className)}>
      {chains.map((id) => {
        const p = phase[id] ?? "wait"
        const lit = p !== "wait"
        return (
          <li key={id} className="flex w-[72px] flex-col items-center gap-1.5 text-center">
            <span className={cn("relative grid size-14 place-items-center rounded-full transition-all duration-300", lit ? "bg-white shadow-[var(--shadow)]" : "bg-[#efe7da]", (p === "sign" || p === "check") && "animate-pulse-soft")}>
              <Art e={chainLook(id).art} size={30} className={cn("transition-[filter] duration-300", !lit && "grayscale opacity-50")} />
              <span className={cn("absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-white p-[2px] shadow-[0_1px_3px_rgba(42,37,80,.18)]", p === "wait" && "hidden")}>
                <Art e={PHASE[p].art} size={20} className={p === "done" || p === "failed" ? "animate-popin" : undefined} />
              </span>
            </span>
            <span className={cn("text-[13px] font-semibold leading-tight", lit ? "text-ink" : "text-faint")}>{chainLook(id).title}</span>
            <span className={cn("text-[12px] leading-tight", p === "failed" ? "font-semibold text-err" : p === "done" ? "font-semibold text-ok" : "text-soft")}>{PHASE[p].label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export { ProveSheet }
