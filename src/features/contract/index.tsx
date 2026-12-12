import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { type Address, isAddress, isAddressEqual } from "viem"
import { mainnet } from "viem/chains"
import { normalize } from "viem/ens"
import { useConnection, useSwitchChain, useWriteContract } from "wagmi"
import { cn } from "cn"
import { Addr, Art, Btn, Dots, Facts, Field, Note, Screen, TopBar, TxSteps } from "@/kit"
import { award, cheer } from "@/game"
import { primaryQueryKey, usePrimaryNames } from "@/hooks/usePrimaryNames"
import { shortAddr } from "@/lib/format"
import { asChainId } from "@/lib/wagmi"
import { Check, ConnectButton, Step } from "@/features/primary/bits"
import { useTx } from "@/features/primary/tx"
import { HOME, fetchChecks, homeRegistrarAbi, safeAbi, safeExecArgs, setNameData, setNameForAddrData } from "./calls"

/** The value, once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

const tidy = (s: string) => {
  try {
    return normalize(s.trim())
  } catch {
    return s.trim()
  }
}

/**
 * Contract Names: give a contract you own its Ethereum primary name, as a four-step build. Pick the
 * contract and the name, watch the checks light up (you own it or sign for its 1-of-N Safe; the
 * name points to the contract), then sign one transaction to the v1 reverse registrar.
 */
export default function ContractNamesApp() {
  const { address, chainId: walletChainId } = useConnection()
  // ?contract=0x…&name=… fills both in (the Open in Safe link brings them along)
  const [contractText, setContractText] = useState(() => new URLSearchParams(window.location.search).get("contract") ?? "")
  const [name, setName] = useState(() => new URLSearchParams(window.location.search).get("name") ?? "")
  const contract = isAddress(contractText) ? (contractText as Address) : null
  const settledName = useSettled(name, 350)
  const typing = settledName !== name
  const checks = useQuery({
    queryKey: ["contract-names", contract, settledName],
    queryFn: () => fetchChecks(contract!, settledName.trim()),
    enabled: !!contract,
    retry: 1,
  })
  const current = usePrimaryNames(contract ?? undefined, mainnet.id)
  const { switchChainAsync } = useSwitchChain()
  const { writeContractAsync } = useWriteContract()
  const qc = useQueryClient()
  const stage = useRef<HTMLElement>(null)
  const sent = useRef<{ contract: Address; name: string } | null>(null)
  const tx = useTx(() => {
    cheer(stage.current)
    award("builder")
    if (sent.current) void qc.invalidateQueries({ queryKey: primaryQueryKey(mainnet.id, sent.current.contract) })
  })

  const data = checks.data
  const owner = data?.owner ?? null
  const isOwner = !!address && !!owner && isAddressEqual(owner, address)
  const safe = data?.safe ?? null
  const isSigner = !!address && !!safe && safe.signers.some((s) => isAddressEqual(s, address))
  const viaSafe = !isOwner && isSigner && safe!.threshold === 1n
  // the contract is itself a Safe: it names itself, sent from inside it (a Safe App) or by a signer of a 1-of-N
  const self = data?.self ?? null
  const isSelf = !!self && !!address && !!contract && isAddressEqual(address, contract)
  const selfSigner = !!self && !isSelf && !!address && self.threshold === 1n && self.signers.some((s) => isAddressEqual(s, address))
  const canSign = isOwner || viaSafe || isSelf || selfSigner
  const forwardOk = !!contract && !!data?.forward && isAddressEqual(data.forward, contract)
  const busy = tx.phase === "sign" || tx.phase === "mining"
  const reading = !!contract && (checks.isLoading || (checks.isFetching && !data))
  const ready = !!contract && !!name.trim() && !typing && canSign && forwardOk && !busy
  const trimmed = name.trim()

  const nameOn = (kind: "home" | "default") => current.data?.find((r) => r.target.kind === kind)
  const homeNow = nameOn("home")?.name && !nameOn("home")?.viaDefault ? nameOn("home")!.name : null
  const defaultNow = nameOn("default")?.name ?? null
  const alreadyNamed = !!homeNow && !!trimmed && homeNow === tidy(trimmed)
  const done = tx.phase === "done"

  // the quest: 1 contract (owner read), 2 name points to it, 3 you may sign, 4 signed and mined
  const s1 = !!contract && (!!owner || !!self)
  const s2 = !typing && forwardOk
  const s3 = s1 && s2 && canSign
  const flags = [s1, s2, s3, done]
  const lead = flags.findIndex((f) => !f)
  const at = lead === -1 ? 4 : lead
  // the stage shows a finished building once the contract has this name, whoever named it
  const finished = done || alreadyNamed

  // edits start a fresh build (but never interrupt one that's on its way)
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v)
    if (!busy && tx.phase !== "idle") tx.reset()
  }

  async function sign() {
    if (!contract || !address || !data) return
    const target = HOME
    if (isSelf || selfSigner) {
      sent.current = { contract, name: trimmed }
      await tx.run(target.chain.id, async () => {
        if (walletChainId !== target.chain.id) await switchChainAsync({ chainId: asChainId(target.chain.id) })
        return isSelf
          ? writeContractAsync({ address: target.registrar, abi: homeRegistrarAbi, functionName: "setName", args: [trimmed], chainId: asChainId(target.chain.id) })
          : writeContractAsync({ address: contract, abi: safeAbi, functionName: "execTransaction", args: safeExecArgs(setNameData(trimmed), address), chainId: asChainId(target.chain.id) })
      })
      return
    }
    if (!data.owner) return
    const ownerNow = data.owner
    const inner = setNameForAddrData(contract, ownerNow, data.resolver, trimmed)
    sent.current = { contract, name: trimmed }
    await tx.run(target.chain.id, async () => {
      if (walletChainId !== target.chain.id) await switchChainAsync({ chainId: asChainId(target.chain.id) })
      return viaSafe
        ? writeContractAsync({ address: ownerNow, abi: safeAbi, functionName: "execTransaction", args: safeExecArgs(inner, address), chainId: asChainId(target.chain.id) })
        : writeContractAsync({ address: target.registrar, abi: homeRegistrarAbi, functionName: "setNameForAddr", args: [contract, ownerNow, data.resolver, trimmed], chainId: asChainId(target.chain.id) })
    })
  }

  const reset = () => {
    setContractText("")
    setName("")
    tx.reset()
  }

  return (
    <Screen>
      <TopBar title="Contract Names" art="📑" />
      <div className="col">
        {/* the building site: the sign shows the name as you type, the building appears when it's named */}
        <section ref={stage} className="relative mt-1 overflow-hidden rounded-card px-5 pt-4 pb-6 text-center shadow-[var(--shadow)]" style={{ background: "linear-gradient(175deg, var(--ice), var(--mint) 90%)" }}>
          <div className="flex items-center justify-between">
            <Dots total={4} at={at} done={at} />
            <span className="text-sub font-semibold text-soft">{done ? "Named!" : alreadyNamed ? "Already named" : `Step ${at + 1} of 4`}</span>
          </div>
          <div className="relative mt-4 flex flex-col items-center">
            <div className={cn("relative z-[1] inline-flex max-w-full items-center gap-2 rounded-inner bg-white px-4 py-2 shadow-[0_5px_0_rgba(42,37,80,.08)] ring-4 transition-[box-shadow,color] duration-300", finished ? "ring-sun" : "ring-white/60")}>
              <Art e="🏷️" size={24} className="shrink-0" />
              <span className={cn("truncate text-title3 font-semibold", !trimmed && "text-faint")}>{trimmed || "your-name.eth"}</span>
              {finished ? <Art key="star" e="⭐" size={22} className="shrink-0 animate-popin" /> : null}
            </div>
            <div className="h-5 w-2 rounded-b-full bg-white/80" />
            <Art key={finished ? "built" : "site"} e={finished ? "🏢" : "🏗️"} size="clamp(92px, 26vw, 120px)" className={cn("drop-shadow-[0_10px_10px_rgba(42,37,80,.15)]", finished ? "animate-popin" : "animate-floaty")} />
            <div className="mt-3">{contract ? <span className="pill"><Addr value={contract} chars={4} /></span> : <span className="pill mono text-faint">0x…</span>}</div>
          </div>
        </section>

        <Step n={1} done={flags[0]} title="Which Contract?" art="🏗️">
          <Field
            value={contractText}
            onChange={(e) => edit(setContractText)(e.target.value.trim())}
            placeholder="0x…"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            autoFocus
            aria-label="contract address"
            inputClassName="mono !text-body"
            error={contractText && !contract ? "Not an address" : undefined}
          />
        </Step>

        <Step n={2} done={flags[1]} title="Which Name?" art="🏷️">
          <Field value={name} onChange={(e) => edit(setName)(e.target.value)} placeholder="alice.eth" spellCheck={false} autoCapitalize="none" autoCorrect="off" aria-label="name" />
        </Step>

        <Step n={3} done={flags[2]} title="Checks" art="🔍">
          <div className="grid gap-2.5" data-testid="cp-checks">
            <OwnerCheck
              contract={contract}
              reading={reading}
              error={checks.isError}
              onRetry={() => checks.refetch()}
              owner={owner}
              safe={safe}
              self={self}
              isSelf={isSelf}
              selfSigner={selfSigner}
              name={trimmed}
              address={address}
              isOwner={isOwner}
              viaSafe={viaSafe}
              isSigner={isSigner}
            />
            <Check
              state={!contract || !trimmed ? "idle" : reading || typing ? "wait" : forwardOk ? "ok" : "err"}
              title={!trimmed ? "Does the name point to it?" : reading || typing ? `Looking up ${trimmed}…` : forwardOk ? `${trimmed} points to the contract` : data?.forward ? `${trimmed} points to another address` : `${trimmed} has no Ethereum address`}
              sub={
                !contract || !trimmed || reading || typing || forwardOk ? null : data?.forward ? (
                  <>It points to <Addr value={data.forward} chars={4} /></>
                ) : (
                  "Set it to the contract first"
                )
              }
            />
          </div>

          {contract ? (
            <div className="card mt-3 p-4">
              <div className="mb-2 flex items-center gap-2 px-1">
                <Art e="🪧" size={22} />
                <span className="t-h3">Current Name</span>
              </div>
              {alreadyNamed ? (
                <Note tone="ok" art="⭐" className="mb-3" title="Already named!" />
              ) : null}
              <Facts
                items={[
                  { label: "Ethereum", value: current.isLoading ? "…" : homeNow ? <span className={cn(alreadyNamed && "text-ok")}>{homeNow}</span> : <span className="font-medium text-soft">No name</span> },
                  { label: "Other chains", value: current.isLoading ? "…" : defaultNow ? defaultNow : <span className="font-medium text-soft">No name</span> },
                ]}
              />
            </div>
          ) : null}
        </Step>

        <Step n={4} done={done} title="Sign It" art="✍️">
          {done ? (
            <div className="card flex flex-col items-center px-6 py-7 text-center animate-popin">
              <Art e="🎉" size={84} className="animate-floaty" />
              <div className="t-title mt-2">Named!</div>
              <p className="t-body mt-1">{sent.current ? shortAddr(sent.current.contract) : "It"} is now <b className="text-ink">{sent.current?.name}</b> on Ethereum.</p>
              <TxSteps className="mt-4 w-full" phase="done" hash={tx.hash} explorer={HOME.explorer} />
              <Btn tone="white" className="mt-5" onClick={reset}>Name another</Btn>
            </div>
          ) : (
            <div className="card p-4">
              {contract && data && (isSelf || selfSigner) ? (
                <Facts
                  className="mb-4"
                  items={[
                    { label: "Sent by", value: isSelf ? "This Safe" : <span className="flex flex-col items-end"><span>The Safe</span><Addr value={contract} chars={4} className="text-sub text-soft" /></span> },
                    { label: "Calls", value: <span className="flex flex-col items-end"><span>ENS primary names</span><Addr value={HOME.registrar} chars={4} className="text-sub text-soft" /></span> },
                    { label: "Writes", value: <span className="mono break-all">setName</span> },
                    { label: "Name", value: trimmed || "…" },
                    { label: "Cost", value: "Gas on Ethereum" },
                  ]}
                />
              ) : contract && owner && data && (isOwner || viaSafe) ? (
                <Facts
                  className="mb-4"
                  items={[
                    viaSafe
                      ? { label: "Sends to", value: <span className="flex flex-col items-end"><span>Its Safe</span><Addr value={owner} chars={4} className="text-sub text-soft" /></span> }
                      : { label: "Sends to", value: <span className="flex flex-col items-end"><span>ENS primary names</span><Addr value={HOME.registrar} chars={4} className="text-sub text-soft" /></span> },
                    ...(viaSafe ? [{ label: "Then calls", value: <span className="flex flex-col items-end"><span>ENS primary names</span><Addr value={HOME.registrar} chars={4} className="text-sub text-soft" /></span> }] : []),
                    { label: "Writes", value: <span className="mono break-all">setNameForAddr</span> },
                    { label: "Contract", value: <Addr value={contract} chars={4} /> },
                    { label: "Name", value: trimmed || "…" },
                    { label: "Owner", value: <Addr value={owner} chars={4} /> },
                    { label: "Name saved in", value: <span className="flex flex-col items-end"><span>Default ENS contract</span><Addr value={data.resolver} chars={4} className="text-sub text-soft" /></span> },
                    ...(viaSafe ? [{ label: "Safe approval", value: "Yours, sent with it" }] : []),
                    { label: "Cost", value: "Gas on Ethereum" },
                  ]}
                />
              ) : null}

              {tx.phase !== "idle" ? <TxSteps className="mb-4" phase={tx.phase} hash={tx.hash} explorer={HOME.explorer} error={tx.error} /> : null}

              {!address ? (
                <ConnectButton />
              ) : tx.phase === "mining" ? null : (
                <Btn block size="lg" tone={alreadyNamed && tx.phase === "idle" ? "white" : "primary"} disabled={!ready || tx.phase === "sign"} onClick={sign}>
                  {tx.phase === "sign" ? "Check your wallet…" : <><Art e={viaSafe || selfSigner ? "🔐" : "✍️"} size={24} /> {tx.phase === "failed" ? "Try again" : alreadyNamed ? "Set it again" : viaSafe || selfSigner ? "Name it through the Safe" : "Name it on Ethereum"}</>}
                </Btn>
              )}
              {/* only what the checks above don't already say */}
              {tx.phase === "mining" ? (
                <p className="t-small mt-3 text-center">You can leave this screen</p>
              ) : !ready && tx.phase === "idle" && contract && (reading || (s1 && address && canSign && trimmed && s2)) ? (
                <p className="t-small mt-3 text-center">Checking…</p>
              ) : null}
            </div>
          )}
          <p className="t-small mt-3 px-2 text-center">Ethereum only</p>
        </Step>
      </div>
    </Screen>
  )
}

/** This page, opened as a Safe App inside the Safe at `safe` on Ethereum, with the contract and name filled in. */
const openInSafe = (safe: Address, name: string) => {
  const app = `https://records.xyz/contract-names?contract=${safe}${name ? `&name=${encodeURIComponent(name)}` : ""}`
  return `https://app.safe.global/apps/open?safe=eth:${safe}&appUrl=${encodeURIComponent(app)}`
}

function OwnerCheck(p: {
  contract: Address | null
  reading: boolean
  error: boolean
  onRetry: () => void
  owner: Address | null
  safe: { signers: Address[]; threshold: bigint } | null
  address?: Address
  isOwner: boolean
  viaSafe: boolean
  isSigner: boolean
  self: { signers: Address[]; threshold: bigint } | null
  isSelf: boolean
  selfSigner: boolean
  name: string
}) {
  if (!p.contract) return <Check state="idle" title="Who owns it?" />
  if (p.reading) return <Check state="wait" title="Checking the contract…" />
  if (p.error) return <Check state="err" title="Couldn't check the contract" action={<Btn size="sm" tone="white" onClick={p.onRetry}>Try again</Btn>} />
  if (p.self) {
    // a Safe names itself: from inside it, by a signer of a 1-of-N, or else opened in the Safe app
    const kind = `${p.self.threshold.toString()}-of-${p.self.signers.length} Safe`
    if (p.isSelf) return <Check state="ok" title="You're in this Safe" sub={kind} />
    if (p.selfSigner) return <Check state="ok" title="You sign for this Safe" sub={kind} />
    return <Check state="warn" title={`It's a ${kind}`} action={<Btn size="sm" tone="white" href={openInSafe(p.contract, p.name)}>Open in Safe</Btn>} />
  }
  if (!p.owner) return <Check state="err" title="It has no owner" />
  const safe = p.safe
  const owner = <Addr value={p.owner} chars={4} />
  const safeLine = safe ? `a ${safe.threshold.toString()}-of-${safe.signers.length} Safe` : null
  if (!p.address) {
    return (
      <Check
        state="warn"
        title={<>Owned by {owner}</>}
        sub={safe ? (safe.threshold === 1n ? `It's ${safeLine}. Connect one of its signers.` : `It's ${safeLine}. Use the Safe app.`) : undefined}
      />
    )
  }
  if (p.isOwner) return <Check state="ok" title="You own it" sub={<>Owner {owner}{safeLine ? ` (${safeLine})` : ""}</>} />
  if (p.viaSafe) return <Check state="ok" title="You sign for its Safe" sub={<>Owner {owner} ({safeLine})</>} />
  if (p.isSigner) return <Check state="err" title={`Its Safe needs ${safe!.threshold.toString()} signatures`} sub="Use the Safe app" />
  return <Check state="err" title="You don't own it" sub={<>Owner {owner}{safeLine ? ` (${safeLine})` : ""}</>} />
}
