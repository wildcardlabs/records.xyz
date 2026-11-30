import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useConnection } from "wagmi"
import { Search, X } from "lucide-react"
import { Art, Avatar, Btn, Row, Rows, Sheet } from "@/kit"
import { useMyNames } from "@/hooks/useMyNames"
import { matchNames } from "@/lib/ens/names"
import { bySoonest } from "@/features/account/sort"
import { recentNames } from "@/lib/recent"
import { lookupPath } from "./lookup"

const FAMOUS = ["vitalik.eth", "nick.eth", "ens.eth", "brantly.eth", "jesse.base.eth"]

/** The big search: type a name or address, or pick one of yours, a recent one, or a famous one. */
function SearchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const [q, setQ] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const { address } = useConnection()
  const mine = useMyNames(address)
  const target = lookupPath(q)
  const recent = useMemo(() => (open ? recentNames() : []), [open])
  const yours = useMemo(() => matchNames(bySoonest(mine.data?.names ?? []), q, 6), [mine.data, q])

  useEffect(() => {
    if (open) {
      setQ("")
      setTimeout(() => input.current?.focus(), 80)
    }
  }, [open])

  const go = (path: string) => {
    onOpenChange(false)
    nav(path)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} tall title="Look Up a Name" art="🔍" sub="Any ENS name, or a wallet address">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (target) go(target.path)
        }}
        className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-3"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-5 size-6 -translate-y-1/2 text-faint" strokeWidth={2.6} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="alice.eth or 0x…"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="field !bg-paper !pl-14 !pr-12 !text-[20px] !shadow-none"
          />
          {q ? (
            <button type="button" aria-label="clear" onClick={() => setQ("")} className="absolute top-1/2 right-3 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-sand text-soft">
              <X className="size-4" strokeWidth={3} />
            </button>
          ) : null}
        </div>
        {q && target ? (
          <Btn block size="lg" className="mt-3 animate-popin" onClick={() => go(target.path)}>
            Open <span className="clamp-1 max-w-[60vw]">{target.label.startsWith("0x") ? `${target.label.slice(0, 8)}…${target.label.slice(-4)}` : target.label}</span>
          </Btn>
        ) : q ? (
          <p className="mt-3 px-1 text-[15px] font-medium text-soft">Keep typing… a name looks like alice.eth</p>
        ) : null}
      </form>

      {yours.length > 0 ? (
        <Group art="🗂️" title="Your names">
          {yours.map((n) => (
            <Row key={`${n.chainId}:${n.name}`} lead={<Avatar name={n.name} size={40} />} title={n.name} onClick={() => go(`/${n.name}`)} />
          ))}
        </Group>
      ) : null}
      {!q && recent.length > 0 ? (
        <Group art="📜" title="Recent">
          {recent.map((n) => (
            <Row key={n} lead={<Avatar name={n} size={40} />} title={n} onClick={() => go(`/${n}`)} />
          ))}
        </Group>
      ) : null}
      {!q ? (
        <Group art="🌟" title="Try one">
          <div className="flex flex-wrap gap-2 p-1">
            {FAMOUS.map((n) => (
              <button key={n} type="button" onClick={() => go(`/${n}`)} className="pill press !py-2 text-[16px]">
                <Avatar name={n} size={26} /> {n}
              </button>
            ))}
          </div>
        </Group>
      ) : null}
    </Sheet>
  )
}

function Group({ art, title, children }: { art: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-2 flex items-center gap-2 px-1 text-[16px] font-semibold text-soft">
        <Art e={art} size={22} /> {title}
      </h3>
      {Array.isArray(children) ? <Rows className="!shadow-none ring-2 ring-sand">{children}</Rows> : children}
    </section>
  )
}

export { SearchSheet }
