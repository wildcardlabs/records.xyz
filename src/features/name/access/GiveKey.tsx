import * as React from "react"
import { useConnection } from "wagmi"
import { type Address, type Hex, encodeFunctionData, getAddress, isAddress } from "viem"
import { normalize } from "viem/ens"
import { cn } from "cn"
import { Art, Btn, Dots, Field, Segmented, Sheet } from "@/kit"
import { sfx } from "@/game"
import { nameKeyedProfileAbi } from "@/lib/ens/abis"
import { publicClient } from "@/lib/ens/clients"
import { dnsName } from "@/lib/ens/links"
import { featuredAddressDefs } from "@/lib/ens/profile"
import { TEXT_SPECS } from "@/lib/records"
import { type Power, ROOT_RESOURCE, bitmapFor, coinResource, keyResource } from "@/lib/ens/roles"
import { sameAddr, shortAddr } from "@/lib/format"
import { useName } from "../model"
import type { Holder } from "./index"
import { Choice, Pick } from "./parts"
import { powerInfo } from "./powers"

type Kind = "text" | "address" | "data" | "link"
const KINDS: { kind: Kind; power: Power; art: string; title: string; sub: string; all: string; rootOnly?: boolean }[] = [
  { kind: "text", power: "text", art: "📝", title: "Text records", sub: "Bio, picture, links, any text", all: "all text records" },
  { kind: "address", power: "address", art: "💰", title: "Payment addresses", sub: "Where people send money, per chain", all: "all payment addresses" },
  { kind: "data", power: "data", art: "🤝", title: "Proven wallets", sub: "The list of proven wallets", all: "the proven wallets", rootOnly: true },
  { kind: "link", power: "link", art: "🧩", title: "Shared profile", sub: "Which profile each name shows", all: "which profile each name shows", rootOnly: true },
]

/**
 * Give a Key: a two-step quest to stage a role grant on the resolver. First who gets it (an address
 * or an ENS name, resolved here), then what it opens: one kind of record, all of them or just one
 * key or chain, and whether it may pass the key on. Grants cover every name on the resolver.
 */
function GiveKey({ open, onOpenChange, holders }: { open: boolean; onOpenChange: (o: boolean) => void; holders: Holder[] }) {
  const m = useName()
  const { address: me } = useConnection()
  const [step, setStep] = React.useState(0)
  const [input, setInput] = React.useState("")
  const [who, setWho] = React.useState<{ address: Address; name?: string } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [kind, setKind] = React.useState<Kind>("text")
  // "all" or "just one", kept per kind, so visiting a kind that only comes whole doesn't undo a pick elsewhere
  const [scopes, setScopes] = React.useState<Partial<Record<Kind, "all" | "one">>>({})
  const [textKey, setTextKey] = React.useState("avatar")
  const [customKey, setCustomKey] = React.useState("")
  const [coinType, setCoinType] = React.useState(60)
  const [withAdmin, setWithAdmin] = React.useState(false)
  const chains = featuredAddressDefs(m.recordsChainId).map((d) => ({ coinType: d.arg as number, label: d.label }))
  const k = KINDS.find((x) => x.kind === kind)!
  const scope = k.rootOnly ? "all" : (scopes[kind] ?? "all")
  const setScope = (v: "all" | "one") => setScopes((s) => ({ ...s, [kind]: v }))

  const reset = () => {
    setStep(0)
    setInput("")
    setWho(null)
    setError(null)
    setKind("text")
    setScopes({})
    setTextKey("avatar")
    setCustomKey("")
    setCoinType(60)
    setWithAdmin(false)
  }
  const close = (o: boolean) => {
    onOpenChange(o)
    if (!o) setTimeout(reset, 300)
  }

  async function next() {
    setError(null)
    const raw = input.trim()
    if (isAddress(raw)) {
      setWho({ address: getAddress(raw) })
      sfx.pop()
      return setStep(1)
    }
    let name: string
    try {
      name = normalize(raw)
    } catch {
      return setError("That's not a wallet address or a name.")
    }
    if (!name.includes(".")) return setError("Paste a 0x… address, or a name like alice.eth.")
    setBusy(true)
    try {
      const a = await publicClient(1).getEnsAddress({ name })
      if (!a) return setError(`${name} doesn't point to a wallet.`)
      setWho({ address: getAddress(a), name })
      sfx.pop()
      setStep(1)
    } catch {
      setError(`Couldn't look up ${name}. Try again.`)
    } finally {
      setBusy(false)
    }
  }

  // the key as it would be staged, or why it can't be
  const plan = React.useMemo(() => {
    if (!who) return null
    let resource = ROOT_RESOURCE
    let what = k.all
    let setter: Hex | undefined
    const dns = dnsName(m.name)
    if (scope === "one") {
      if (kind === "text") {
        const key = textKey === "__custom" ? customKey.trim() : textKey
        if (!key) return { error: "Type the text key." }
        resource = keyResource(key)
        what = `only the ${key} text record`
        setter = encodeFunctionData({ abi: nameKeyedProfileAbi, functionName: "setText", args: [dns, key, ""] })
      } else if (kind === "address") {
        resource = coinResource(coinType)
        what = `only the ${chains.find((c) => c.coinType === coinType)?.label ?? `coin ${coinType}`} payment address`
        setter = encodeFunctionData({ abi: nameKeyedProfileAbi, functionName: "setAddress", args: [dns, BigInt(coinType), "0x"] })
      }
    }
    // the resolver derives one-key grants from the setter and never adds the admin bit to them
    const admin = withAdmin && scope === "all"
    const has = holders.find((h) => sameAddr(h.address, who.address))?.keys.find((x) => x.resource === resource.toString() || x.scope.root)
    const already = has && has.powers.includes(k.power) && (!admin || has.admin.includes(k.power))
    return {
      error: already ? `${who.name ?? shortAddr(who.address, 4)} already has this key.` : null,
      change: {
        account: who.address,
        resource: resource.toString(),
        roleBitmap: bitmapFor([k.power], admin).toString(),
        revoke: false,
        scope: `${what[0].toUpperCase()}${what.slice(1)}${admin ? " · can give it to others" : ""}`,
        setter,
      },
      what,
      admin,
    }
  }, [who, scope, kind, textKey, customKey, coinType, withAdmin, holders, k, chains, m.name])

  const stage = () => {
    if (!plan || plan.error || !plan.change) return
    m.drafts.addAccess(plan.change)
    sfx.yay()
    close(false)
  }

  return (
    <Sheet open={open} onOpenChange={close} title="Give a Key" art="🔑" sub={step === 0 ? "Who should be able to edit?" : `What can ${who?.name ?? shortAddr(who?.address ?? "0x", 4)} change?`}>
      <div className="mb-4 flex justify-center">
        <Dots total={2} at={step} />
      </div>
      {step === 0 ? (
        <form
          className="grid gap-4 pb-4"
          onSubmit={(e) => {
            e.preventDefault()
            void next()
          }}
        >
          <Field label="Wallet address or name" placeholder="0x… or alice.eth" value={input} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => setInput(e.target.value)} error={error} inputClassName="tabular" />
          {me && !input ? (
            <p className="t-small px-1">Tip: give one to a second wallet of yours, in case you lose one.</p>
          ) : null}
          <Btn type="submit" block size="lg" disabled={busy || !input.trim()}>{busy ? "Looking it up…" : "Next"}</Btn>
        </form>
      ) : (
        <div className="grid gap-5 pb-4">
          <div className="flex items-center gap-3 rounded-inner bg-mint p-3">
            <Art e="🔑" size={36} className="animate-[wobble_.6s_1]" />
            <div className="min-w-0 flex-1">
              <div className="t-h3 break-all">{who?.name ?? shortAddr(who!.address, 6)}</div>
              {who?.name ? <div className="t-small mono">{shortAddr(who.address, 6)}</div> : null}
            </div>
            <Btn size="sm" tone="white" onClick={() => setStep(0)}>Change</Btn>
          </div>

          <div role="radiogroup" aria-label="what it can change" className="grid gap-2">
            {KINDS.map((x) => (
              <Choice
                key={x.kind}
                art={x.art}
                title={x.title}
                sub={x.sub}
                on={kind === x.kind}
                onClick={() => setKind(x.kind)}
              />
            ))}
          </div>

          <div>
            <div className="mb-2 px-1 text-sub font-semibold">Which ones?</div>
            <Segmented
              value={scope}
              onChange={(v) => !(v === "one" && k.rootOnly) && setScope(v)}
              options={[
                { value: "all", label: "All of them" },
                { value: "one", label: "Just one" },
              ]}
            />
            {k.rootOnly ? <p className="t-small mt-2 px-1">{k.title} can only be given all at once.</p> : null}
            {scope === "one" && kind === "text" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {TEXT_SPECS.map((f) => (
                  <Pick key={f.key} on={textKey === f.key} onClick={() => setTextKey(f.key)}>{f.label}</Pick>
                ))}
                <Pick on={textKey === "__custom"} onClick={() => setTextKey("__custom")}>Other…</Pick>
                {textKey === "__custom" ? <Field className="w-full" placeholder="key, e.g. com.linkedin" value={customKey} autoCapitalize="none" spellCheck={false} onChange={(e) => setCustomKey(e.target.value)} /> : null}
              </div>
            ) : null}
            {scope === "one" && kind === "address" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {chains.map((c) => (
                  <Pick key={c.coinType} on={coinType === c.coinType} onClick={() => setCoinType(c.coinType)}>{c.label}</Pick>
                ))}
              </div>
            ) : null}
          </div>

          {scope === "all" ? (
            <Choice art="👑" title="It can give this key to others" sub="And take it back from them" on={withAdmin} onClick={() => setWithAdmin((v) => !v)} />
          ) : (
            <p className="t-small px-1">A key for one record can't be given to others.</p>
          )}

          {plan ? (
            <div className={cn("rounded-inner p-4", plan.error ? "bg-err-bg" : "bg-butter")}>
              {plan.error ? (
                <p className="text-sub font-semibold text-err">{plan.error}</p>
              ) : (
                <>
                  <div className="flex items-start gap-2.5 text-body font-semibold leading-snug">
                    <Art e={powerInfo(k.power).art} size={24} className="mt-0.5" />
                    <span>
                      {who?.name ?? shortAddr(who!.address, 4)} can change {plan.what}
                      {plan.admin ? ", and give this key to others" : ""}.
                    </span>
                  </div>
                  <p className="t-small mt-1.5 pl-[34px]">Works on every name that uses this resolver.</p>
                </>
              )}
            </div>
          ) : null}

          <div className="grid grid-cols-[auto_1fr] gap-3">
            <Btn tone="white" onClick={() => setStep(0)}>Back</Btn>
            <Btn onClick={stage} disabled={!plan || !!plan.error}>
              <Art e="🔑" size={22} /> Add the key
            </Btn>
          </div>
          <p className="t-small -mt-2 text-center">Nothing changes until you publish.</p>
        </div>
      )}
    </Sheet>
  )
}

export { GiveKey }
