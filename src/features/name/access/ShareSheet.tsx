import * as React from "react"
import { isAddressEqual, namehash } from "viem"
import { normalize } from "viem/ens"
import { Art, Avatar, Btn, Field, Note, Sheet } from "@/kit"
import { sfx } from "@/game"
import { useMyNames } from "@/hooks/useMyNames"
import { publicClient } from "@/lib/ens/clients"
import { linkAbi } from "@/lib/ens/links"
import { findResolver } from "@/lib/ens/resolve"
import { useName } from "../model"
import { Choice, Pick } from "./parts"

const MAX_PICKS = 8

/**
 * Share the Profile: stage a link between this name and another name on the same resolver. Either
 * the other name starts showing this name's card, or this name starts showing the other's. The
 * other name is checked onchain first: same resolver, and not already on that card.
 */
function ShareSheet({ open, initial, onOpenChange }: { open: boolean; initial: string; onOpenChange: (o: boolean) => void }) {
  const m = useName()
  const [other, setOther] = React.useState(initial)
  const [direction, setDirection] = React.useState<"theirs-to-mine" | "mine-to-theirs">(m.myRecordId === "0" ? "mine-to-theirs" : "theirs-to-mine")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const mine = useMyNames(m.address)
  const resolver = m.data?.resolver

  React.useEffect(() => {
    if (open) {
      setOther(initial)
      setError(null)
      setDirection(m.myRecordId === "0" ? "mine-to-theirs" : "theirs-to-mine")
    }
  }, [open, initial, m.myRecordId])

  // your names this resolver already serves that don't show this card yet; anything else can still be typed
  const picks = React.useMemo(() => {
    const bound = new Set((m.links.data?.rows ?? []).filter((r) => !r.isDefault).map((r) => r.name))
    const team = new Set(m.siblings)
    return (mine.data?.names ?? []).filter((n) => n.chainId === m.recordsChainId && n.name !== m.name && bound.has(n.name) && !team.has(n.name)).map((n) => n.name)
  }, [mine.data, m.links.data, m.recordsChainId, m.name, m.siblings])
  const q = other.trim().toLowerCase()
  const matches = (q ? picks.filter((n) => n.includes(q)) : picks).slice(0, MAX_PICKS)
  const shown = other.trim() || "The other name"

  async function stage() {
    setError(null)
    if (!resolver) return
    let target: string
    try {
      target = normalize(other.trim())
    } catch {
      return setError("That isn't a valid ENS name.")
    }
    if (!target || target === m.name) return setError("Pick a different name.")
    setBusy(true)
    try {
      const client = publicClient(m.recordsChainId)
      const theirResolver = await findResolver(client, target)
      if (!theirResolver || !isAddressEqual(theirResolver, resolver)) return setError(`${target} has different settings, so it can't share this profile.`)
      const theirOwn = (await client.readContract({ address: resolver, abi: linkAbi, functionName: "getRecordId", args: [namehash(target)] })).toString()
      const theirs = theirOwn !== "0" ? theirOwn : m.defaultRecordId
      if (direction === "theirs-to-mine") {
        if (m.myRecordId === "0") return setError(`${m.name} has no profile yet. Write one first.`)
        if (theirs === m.myRecordId) return setError(`${target} already shows ${m.name}'s profile.`)
        m.drafts.addLink({ sourceName: target, recordId: m.myRecordId, scope: `${target} uses ${m.name}'s profile` })
      } else {
        if (theirs === "0") return setError(`${target} has no profile yet.`)
        if (theirs === m.myRecordId) return setError(`${m.name} already shows ${target}'s profile.`)
        m.drafts.addLink({ sourceName: m.name, recordId: theirs, scope: `${m.name} uses ${target}'s profile` })
      }
      sfx.yay()
      onOpenChange(false)
    } catch (e) {
      sfx.oops()
      setError((e as Error).message.split("\n")[0].slice(0, 160))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Share the Profile" art="🧩" sub="Two names, one profile. Change it from either.">
      <div className="grid gap-5 pb-4">
        <div>
          <Field label="Which name?" placeholder={picks.length > MAX_PICKS ? `Type to find one of your ${picks.length} names` : "alice.eth"} value={other} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => setOther(e.target.value)} error={error} />
          {picks.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {matches.map((n) => (
                <Pick key={n} on={other === n} onClick={() => setOther(n)}>
                  <Avatar name={n} size={22} className="-ml-1.5" />
                  {n}
                </Pick>
              ))}
              {matches.length === 0 ? <span className="t-small px-1">None of yours match. Any name that shares these settings works.</span> : null}
            </div>
          ) : m.address && mine.isLoading ? (
            <p className="t-small mt-2 px-1">Finding your names…</p>
          ) : null}
        </div>

        <div role="radiogroup" aria-label="whose profile to keep" className="grid gap-2">
          <div className="px-1 text-[15px] font-semibold">Which profile do both show?</div>
          <Choice
            art={<Avatar name={m.name} size={40} />}
            title={`${m.name}'s profile`}
            sub={m.myRecordId === "0" ? `${m.name} has no profile yet` : `${shown} starts showing ${m.name}'s profile`}
            on={direction === "theirs-to-mine"}
            disabled={m.myRecordId === "0"}
            onClick={() => setDirection("theirs-to-mine")}
          />
          <Choice
            art={other.trim() ? <Avatar name={other.trim()} size={40} /> : <Art e="🧩" size={40} />}
            title={other.trim() ? `${other.trim()}'s profile` : "The other name's profile"}
            sub={`${m.name} starts showing ${other.trim() ? `${other.trim()}'s` : "its"} profile`}
            on={direction === "mine-to-theirs"}
            onClick={() => setDirection("mine-to-theirs")}
          />
        </div>

        {/* a proven wallet signed for one name: say which proofs stop counting, only when there are any to lose */}
        {direction === "theirs-to-mine" ? (
          m.verified.length > 0 ? (
            <Note tone="wait" art="✍️" title={`${shown} won't get ${m.name}'s proven wallets`}>
              It shows them, but they count only for {m.name}.
            </Note>
          ) : null
        ) : other.trim() ? (
          <Note tone="wait" art="✍️" title={`${m.name} won't get ${other.trim()}'s proven wallets`}>
            It shows them, but they count only for {other.trim()}.{m.verified.length > 0 ? ` ${m.name}'s own proven wallets stop showing.` : ""}
          </Note>
        ) : null}

        <Btn block size="lg" disabled={busy || !other.trim()} onClick={() => void stage()}>
          {busy ? "Checking…" : <><Art e="🧩" size={24} /> Link them</>}
        </Btn>
        <p className="t-small -mt-2 text-center">Nothing changes until you publish.</p>
      </div>
    </Sheet>
  )
}

export { ShareSheet }
