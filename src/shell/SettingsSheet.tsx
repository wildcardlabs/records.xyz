import { useState } from "react"
import { toast } from "sonner"
import { Art, Btn, Sheet, Switch } from "@/kit"
import { STICKERS, sfx, useStickers } from "@/game"
import { resetStickers } from "@/game/stickers"
import { useMute } from "@/game/useMute"
import { forgetRecent } from "@/lib/recent"


/** Settings: sounds, and clearing what this browser remembers (stickers, recent look-ups). */
function SettingsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [muted, setMuted] = useMute()
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id]).length
  const [confirm, setConfirm] = useState(false)
  return (
    <Sheet open={open} onOpenChange={(o) => { setConfirm(false); onOpenChange(o) }} title="Settings" art="⚙️">
      <div className="flex flex-col gap-3 pb-4">
        <div className="flex items-center gap-3 rounded-[22px] bg-paper p-4">
          <Art e={muted ? "🔇" : "🔊"} size={36} />
          <div className="min-w-0 flex-1">
            <div className="t-h3">Sounds</div>
            <div className="t-small">Pops when you tap, cheers when things land</div>
          </div>
          <Switch label="Sounds" on={!muted} onChange={(on) => { setMuted(!on); if (on) sfx.yay() }} />
        </div>
        <div className="flex items-center gap-3 rounded-[22px] bg-paper p-4">
          <Art e="📒" size={36} />
          <div className="min-w-0 flex-1">
            <div className="t-h3">Stickers</div>
            <div className="t-small">{got} collected · kept in this browser only</div>
          </div>
          {confirm ? (
            <Btn size="sm" tone="danger" onClick={() => { resetStickers(); setConfirm(false); toast("Sticker book emptied") }}>Empty it</Btn>
          ) : (
            <Btn size="sm" tone="white" disabled={got === 0} onClick={() => setConfirm(true)}>Reset</Btn>
          )}
        </div>
        <div className="flex items-center gap-3 rounded-[22px] bg-paper p-4">
          <Art e="🕰️" size={36} />
          <div className="min-w-0 flex-1">
            <div className="t-h3">Recent look-ups</div>
            <div className="t-small">Shown in search · kept in this browser only</div>
          </div>
          <Btn size="sm" tone="white" onClick={() => { forgetRecent(); toast("Recent look-ups cleared") }}>Clear</Btn>
        </div>
      </div>
    </Sheet>
  )
}

export { SettingsSheet }
