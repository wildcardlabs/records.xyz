import { Addr, Btn, Note } from "@/kit"
import { useShell } from "@/shell/context"
import { useName } from "./model"

/**
 * Why the connected wallet can't edit this name, as a friendly note with the one thing to do about
 * it: connect, extend, or see who owns it. Renders nothing when editing is allowed.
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
      title={b.title}
      className={className}
      // the short actions (connect, extend) sit beside the text; the ENS app link goes under it
      side={b.kind === "connect" || b.kind === "expired"}
      action={
        b.kind === "connect" ? (
          <Btn size="sm" onClick={openWallet}>Connect wallet</Btn>
        ) : b.kind === "expired" ? (
          <Btn size="sm" tone="sun" to={`/renew/${m.name}`}>Extend {m.name}</Btn>
        ) : b.kind === "no-resolver" ? (
          <Btn size="sm" tone="white" href={`https://app.ens.domains/${m.name}`}>Open the ENS app</Btn>
        ) : undefined
      }
    >
      {b.kind === "not-yours" && b.owner ? (
        <>
          <Addr value={b.owner} explorer={m.explorer} /> · {b.body}
        </>
      ) : (
        b.body
      )}
    </Note>
  )
}

export { EditNote }
