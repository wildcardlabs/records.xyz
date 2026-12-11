import { Addr, Btn, Note } from "@/kit"
import { useShell } from "@/shell/context"
import { useName } from "./model"
import { SwitchResolver } from "./SwitchResolver"

/**
 * Why the connected wallet can't edit this name, as a friendly note with the one thing to do about
 * it: connect, extend, change resolver, or see who owns it. Renders nothing when editing is allowed. Every name mini
 * app says "connect first" with this same note.
 */
function EditNote({ className }: { className?: string }) {
  const m = useName()
  const { openWallet } = useShell()
  const b = m.editBlock
  if (!b) return null
  return (
    <Note
      tone={b.tone}
      art={b.art}
      // the owner's address sits in the title, so it isn't said twice
      title={b.kind === "not-yours" && b.owner ? <>Owned by <Addr value={b.owner} explorer={m.explorer} /></> : b.title}
      className={className}
      // the extend button sits beside the text; the others go under it
      side={b.kind === "expired"}
      action={
        b.kind === "connect" ? (
          <Btn size="sm" onClick={openWallet}>Connect wallet</Btn>
        ) : b.kind === "expired" ? (
          <Btn size="sm" tone="butter" to={`/renew/${m.name}`}>Extend it</Btn>
        ) : b.kind === "no-resolver" ? (
          <Btn size="sm" tone="white" href={`https://app.ens.domains/${m.name}`}>Open the ENS App</Btn>
        ) : b.kind === "unsupported" && m.isOwnerOrManager && !m.basename ? (
          // a resolver that can't hold a profile: the holder can move the name to one that can
          <SwitchResolver />
        ) : undefined
      }
    >
      {b.body}
    </Note>
  )
}

export { EditNote }
