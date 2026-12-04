import * as React from "react"
import { useConnection } from "wagmi"
import { type Address, encodeFunctionData, getAddress, isAddress } from "viem"
import { normalize } from "viem/ens"
import { Art, Btn, Dots, Field, Segmented, Sheet } from "@/kit"
import { sfx } from "@/game"
import { nameKeyedProfileAbi } from "@/lib/ens/abis"
import { publicClient } from "@/lib/ens/clients"
import { dnsName } from "@/lib/ens/links"
import { featuredAddressDefs } from "@/lib/ens/profile"
import { TEXT_SPECS } from "@/lib/records"
import { type AccessChange, type Power, ROOT_RESOURCE, bitmapFor, coinResource, describeBitmap, keyResource } from "@/lib/ens/roles"
import { sameAddr, shortAddr } from "@/lib/format"
import { useName } from "../model"
import type { Holder } from "./index"
import { Choice, Pick } from "./parts"

type Kind = "text" | "address" | "data" | "link"
const KINDS: { kind: Kind; power: Power; art: string; title: string; sub: string; whole?: boolean }[] = [
  { kind: "text", power: "text", art: "📝", title: "Text records", sub: "Bio, picture, links, any text" },
  { kind: "address", power: "address", art: "💰", title: "Payment addresses", sub: "Where people send money, per chain" },
  { kind: "data", power: "data", art: "🤝", title: "Proven wallets", sub: "The list of proven wallets", whole: true },
  { kind: "link", power: "link", art: "🧩", title: "Shared profile", sub: "Which profile each name shows", whole: true },
]

/** what's picked for one kind: all of it, or some records (text keys or coin types) */
type Pickings = { on: boolean; scope: "all" | "some"; keys: string[] }
const NONE: Record<Kind, Pickings> = {
  text: { on: false, scope: "all", keys: [] },
  address: { on: false, scope: "all", keys: [] },
  data: { on: false, scope: "all", keys: [] },
  link: { on: false, scope: "all", keys: [] },
}

/** one line of the review: what the person will be able to change, and whether they already can */
type Line = { art: string; title: string; detail: string; already: boolean }

/**
 * Give a Key, in three steps: who gets it (an address or an ENS name, resolved here); what they can
 * change, as many kinds as you like, each whole or just some records or chains; then a review of
 * exactly that before it's added to your changes. Kinds given whole travel as one root grant (and
 * may come with the power to pass them on); each single record is its own grant. Grants cover every
 * name on the resolver. Nothing changes until you publish.
 */
function GiveKey({ open, onOpenChange, holders }: { open: boolean; onOpenChange: (o: boolean) => void; holders: Holder[] }) {
  const m = useName()
  const { address: me } = useConnection()
  const [step, setStep] = React.useState(0)
  const [input, setInput] = React.useState("")
  const [who, setWho] = React.useState<{ address: Address; name?: string } | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [picks, setPicks] = React.useState<Record<Kind, Pickings>>(NONE)
  const [customKey, setCustomKey] = React.useState("")
  const [withAdmin, setWithAdmin] = React.useState(false)
  const chains = featuredAddressDefs(m.recordsChainId).map((d) => ({ coinType: d.arg as number, label: d.label, longName: d.longName ?? d.label }))
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
  // as people say them in the review: "Ethereum", "Bitcoin", "Description"
  const chainLabel = (ct: number) => cap(chains.find((c) => c.coinType === ct)?.longName ?? `coin ${ct}`)
  const textLabel = (key: string) => cap(TEXT_SPECS.find((t) => t.key === key)?.label ?? key)

  const reset = () => {
    setStep(0)
    setInput("")
    setWho(null)
    setError(null)
    setPicks(NONE)
    setCustomKey("")
    setWithAdmin(false)
  }
  const close = (o: boolean) => {
    onOpenChange(o)
    if (!o) setTimeout(reset, 300)
  }
  const pick = (kind: Kind, f: (p: Pickings) => Pickings) => setPicks((all) => ({ ...all, [kind]: f(all[kind]) }))
  const toggleKey = (kind: Kind, key: string) => pick(kind, (p) => ({ ...p, keys: p.keys.includes(key) ? p.keys.filter((k) => k !== key) : [...p.keys, key] }))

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

  // the grants as they'd be staged, and the review lines that describe them
  const plan = React.useMemo(() => {
    if (!who) return null
    const dns = dnsName(m.name)
    const keysOf = (p: Pickings, kind: Kind) => (kind === "text" ? [...p.keys.filter((k) => k !== "__custom"), ...(p.keys.includes("__custom") && customKey.trim() ? [customKey.trim()] : [])] : p.keys)
    const held = holders.find((h) => sameAddr(h.address, who.address))?.keys ?? []
    const canAlready = (power: Power, resource: bigint, admin: boolean) =>
      held.some((k) => (k.scope.root || k.resource === resource.toString()) && k.powers.includes(power) && (!admin || k.admin.includes(power)))

    const wholePowers: Power[] = []
    const changes: AccessChange[] = []
    const lines: Line[] = []
    let incomplete: string | null = null
    for (const k of KINDS) {
      const p = picks[k.kind]
      if (!p.on) continue
      if (k.whole || p.scope === "all") {
        wholePowers.push(k.power)
        continue
      }
      const keys = keysOf(p, k.kind)
      if (!keys.length) {
        incomplete = k.kind === "text" ? "Pick the text records, or choose All." : "Pick the chains, or choose All."
        continue
      }
      const names: string[] = []
      let allHeld = true
      for (const key of keys) {
        const resource = k.kind === "text" ? keyResource(key) : coinResource(Number(key))
        const label = k.kind === "text" ? textLabel(key) : chainLabel(Number(key))
        names.push(label)
        if (canAlready(k.power, resource, false)) continue
        allHeld = false
        changes.push({
          account: who.address,
          resource: resource.toString(),
          roleBitmap: bitmapFor([k.power], false).toString(),
          revoke: false,
          scope: k.kind === "text" ? `Only the ${key} text record` : `Only the ${label} payment address`,
          setter:
            k.kind === "text"
              ? encodeFunctionData({ abi: nameKeyedProfileAbi, functionName: "setText", args: [dns, key, ""] })
              : encodeFunctionData({ abi: nameKeyedProfileAbi, functionName: "setAddress", args: [dns, BigInt(key), "0x"] }),
        })
      }
      lines.push({ art: k.art, title: k.title, detail: `Only ${names.join(", ")}`, already: allHeld })
    }

    // the kinds given whole: one grant on the root, merged with any already staged for this person
    const admin = withAdmin && wholePowers.length > 0
    const missing = wholePowers.filter((pw) => !canAlready(pw, ROOT_RESOURCE, admin))
    // the whole kinds lead the review, in the order they're offered
    lines.unshift(
      ...KINDS.filter((k) => wholePowers.includes(k.power)).map((k) => ({ art: k.art, title: k.title, detail: admin ? "All of them, and can give this to others" : "All of them", already: !missing.includes(k.power) })),
    )
    if (missing.length) {
      const staged = m.drafts.access.find((c) => !c.revoke && sameAddr(c.account, who.address) && BigInt(c.resource) === ROOT_RESOURCE)
      const bits = bitmapFor(missing, admin) | (staged ? BigInt(staged.roleBitmap) : 0n)
      const { powers, admin: adminPowers } = describeBitmap(bits)
      const names = (list: Power[]) => KINDS.filter((k) => list.includes(k.power)).map((k) => k.title.toLowerCase()).join(", ")
      // say which of them it may pass on, when that's not all of them
      const passOn = !adminPowers.length ? "" : adminPowers.length === powers.length ? " · can give them to others" : ` · can give ${names(adminPowers)} to others`
      changes.unshift({
        account: who.address,
        resource: ROOT_RESOURCE.toString(),
        roleBitmap: bits.toString(),
        revoke: false,
        scope: `All ${names(powers)}${passOn}`,
      })
    }
    return { changes, lines, incomplete }
  }, [who, picks, customKey, withAdmin, holders, m.name, m.drafts.access, chains])

  const anyPicked = Object.values(picks).some((p) => p.on)
  const anyWhole = KINDS.some((k) => picks[k.kind].on && (k.whole || picks[k.kind].scope === "all"))
  const nothingNew = !!plan && plan.lines.length > 0 && plan.changes.length === 0

  const stage = () => {
    if (!plan || !plan.changes.length) return
    for (const c of plan.changes) m.drafts.addAccess(c)
    sfx.yay()
    close(false)
  }

  const whoLabel = who?.name ?? shortAddr(who?.address ?? "0x", 4)
  const sub = step === 0 ? "Who should be able to edit?" : step === 1 ? `What can ${whoLabel} change?` : "Check it before you add it"

  return (
    <Sheet open={open} onOpenChange={close} title="Give a Key" art="🔑" sub={sub}>
      <div className="mb-4 flex justify-center">
        <Dots total={3} at={step} />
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
          {me && !input ? <p className="t-small px-1">Tip: give one to a second wallet of yours, in case you lose one.</p> : null}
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

          {step === 1 ? (
            <>
              <div className="grid gap-2" aria-label="what they can change">
                <p className="px-1 text-sub font-semibold">Pick as many as you like</p>
                {KINDS.map((k) => {
                  const p = picks[k.kind]
                  return (
                    <div key={k.kind} className="grid gap-2">
                      <Choice multi art={k.art} title={k.title} sub={k.whole ? `${k.sub}. Given whole.` : k.sub} on={p.on} onClick={() => pick(k.kind, (x) => ({ ...x, on: !x.on }))} />
                      {p.on && !k.whole ? (
                        <div className="ml-3 grid gap-3 border-l-[3px] border-lilac pl-3">
                          <Segmented
                            value={p.scope}
                            onChange={(v) => pick(k.kind, (x) => ({ ...x, scope: v }))}
                            options={[
                              { value: "all", label: "All of them" },
                              { value: "some", label: "Pick some" },
                            ]}
                          />
                          {p.scope === "some" && k.kind === "text" ? (
                            <div className="flex flex-wrap gap-2">
                              {TEXT_SPECS.map((f) => (
                                <Pick key={f.key} on={p.keys.includes(f.key)} onClick={() => toggleKey("text", f.key)}>{f.label}</Pick>
                              ))}
                              <Pick on={p.keys.includes("__custom")} onClick={() => toggleKey("text", "__custom")}>Other…</Pick>
                              {p.keys.includes("__custom") ? <Field className="w-full" placeholder="key, e.g. com.linkedin" value={customKey} autoCapitalize="none" spellCheck={false} onChange={(e) => setCustomKey(e.target.value)} /> : null}
                            </div>
                          ) : null}
                          {p.scope === "some" && k.kind === "address" ? (
                            <div className="flex flex-wrap gap-2">
                              {chains.map((c) => (
                                <Pick key={c.coinType} on={p.keys.includes(String(c.coinType))} onClick={() => toggleKey("address", String(c.coinType))}>{c.label}</Pick>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>

              {anyWhole ? (
                <Choice multi art="👑" title="They can give these to others" sub="Only what's given whole: all text records, all payment addresses, proven wallets, shared profile" on={withAdmin} onClick={() => setWithAdmin((v) => !v)} />
              ) : null}

              {plan?.incomplete ? <p className="rounded-inner bg-err-bg p-3 text-sub font-semibold text-err">{plan.incomplete}</p> : null}

              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Btn tone="white" onClick={() => setStep(0)}>Back</Btn>
                <Btn onClick={() => { sfx.pop(); setStep(2) }} disabled={!anyPicked || !!plan?.incomplete}>Review</Btn>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-inner bg-butter p-4">
                <p className="text-body font-semibold">{whoLabel} will be able to change:</p>
                <ul className="mt-3 grid gap-3">
                  {plan?.lines.map((l) => (
                    <li key={l.title} className="flex items-start gap-2.5">
                      <Art e={l.art} size={26} className="mt-0.5 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sub font-semibold">{l.title}</span>
                        <span className="t-small block">{l.detail}{l.already ? " · they already can" : ""}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="t-small mt-3">On every name that uses this resolver.</p>
              </div>
              {nothingNew ? <p className="rounded-inner bg-err-bg p-3 text-sub font-semibold text-err">{whoLabel} can already change all of this.</p> : null}
              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Btn tone="white" onClick={() => setStep(1)}>Back</Btn>
                <Btn onClick={stage} disabled={!plan || !plan.changes.length}>
                  <Art e="🔑" size={22} /> {plan && plan.lines.length > 1 ? "Add the keys" : "Add the key"}
                </Btn>
              </div>
              <p className="t-small -mt-2 text-center">Nothing changes until you publish.</p>
            </>
          )}
        </div>
      )}
    </Sheet>
  )
}

export { GiveKey }
