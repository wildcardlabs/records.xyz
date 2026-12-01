import { useState } from "react"
import { toast } from "sonner"
import { cn } from "cn"
import { Addr, Art, Btn } from "@/kit"
import { sfx } from "@/game"
import { useName } from "../model"
import { proofsLink } from "./share"

/**
 * For a visitor whose wallet signed: the link that carries the signed proofs to the name's owner,
 * with copy and share buttons. The owner opens it, the proofs are checked and staged, they publish.
 */
function ShareCard({ className }: { className?: string }) {
  const m = useName()
  const [copied, setCopied] = useState(false)
  const adds = m.drafts.adds
  if (adds.length === 0) return null
  const link = proofsLink(window.location.origin, m.name, adds)
  const owner = m.owner.data?.owner
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"
  const copy = () => {
    navigator.clipboard?.writeText(link)
    setCopied(true)
    sfx.pop()
    toast.success("Link copied")
    setTimeout(() => setCopied(false), 1600)
  }
  const share = () => navigator.share?.({ title: `Wallet proofs for ${m.name}`, text: `Please publish my wallet proof on ${m.name}`, url: link }).catch(() => {})

  return (
    <div className={cn("rounded-inner bg-ice p-4", className)}>
      <div className="flex items-start gap-3">
        <Art e="📮" size={40} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="t-h3">Send this link to the owner</div>
          <div className="t-small mt-0.5 !text-ink/70">Only the owner of {m.name} can publish {adds.length === 1 ? "it" : `all ${adds.length}`}.</div>
          {owner ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-footnote">
              <span className="font-medium text-ink/70">Owner</span>
              <Addr value={owner} explorer={m.explorer} />
            </div>
          ) : null}
        </div>
      </div>
      <div className="mono mt-3 truncate rounded-inner bg-white/80 px-3 py-2 text-footnote text-soft" title={link}>{link}</div>
      <div className={cn("mt-3 grid gap-2.5", canShare && "grid-cols-2")}>
        <Btn size="sm" onClick={copy}>
          <Art e={copied ? "✅" : "📋"} size={20} /> {copied ? "Copied" : "Copy link"}
        </Btn>
        {canShare ? (
          <Btn size="sm" tone="white" onClick={share}>
            <Art e="📤" size={20} /> Share
          </Btn>
        ) : null}
      </div>
    </div>
  )
}

export { ShareCard }
