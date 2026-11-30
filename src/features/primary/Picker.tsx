import { useState } from "react"
import { Avatar, Btn, Chip, Empty, Row, Rows, Sheet, Skel } from "@/kit"
import { cleanName } from "./sky"

/** Choose the star name: type any name, or tap one of the wallet's own. */
function Picker({ open, onOpenChange, names, loading, current, picked, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; names: string[]; loading: boolean; current: string | null; picked: string | null; onPick: (name: string) => void }) {
  const [text, setText] = useState("")
  const q = text.trim().toLowerCase()
  const typed = cleanName(text)
  const list = q ? names.filter((n) => n.includes(q)) : names
  const pick = (n: string) => {
    onPick(n)
    setText("")
    onOpenChange(false)
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange} tall title="Pick Your Star Name" art="⭐" sub="One of your names, or any name that points to your wallet.">
      <form
        className="flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (typed) pick(typed)
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">Name</span>
          <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="alice.eth" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" />
        </label>
        <Btn type="submit" className="!min-h-[56px]" disabled={!typed}>Use it</Btn>
      </form>
      {text && !typed && q.length > 2 ? <p className="mt-2 px-1 text-[14px] font-medium text-soft">Type a full name, like alice.eth</p> : null}

      <div className="mt-5 mb-2 px-1 text-[15px] font-semibold">Your names</div>
      {loading ? (
        <div className="grid gap-2">
          {[0, 1, 2].map((i) => <Skel key={i} className="h-16 !rounded-[20px]" />)}
        </div>
      ) : list.length === 0 ? (
        <Empty mood="think" title={q ? "None of your names match" : "No names in this wallet"} body={typed ? `Tap "Use it" to pick ${typed}.` : undefined} className="!py-6" />
      ) : (
        <Rows className="mb-4 !shadow-none ring-2 ring-sand">
          {list.map((n) => (
            <Row
              key={n}
              lead={<Avatar name={n} size={40} />}
              title={<span className="break-all">{n}</span>}
              end={n === picked ? <Chip tone="info">Picked</Chip> : n === current ? <Chip tone="ok">Primary now</Chip> : null}
              onClick={() => pick(n)}
            />
          ))}
        </Rows>
      )}
    </Sheet>
  )
}

export { Picker }
