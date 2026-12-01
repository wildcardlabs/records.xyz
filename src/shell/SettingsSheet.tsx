import { useState } from "react"
import { toast } from "sonner"
import { Art, Btn, Sheet, Switch } from "@/kit"
import { STICKERS, sfx, useStickers } from "@/game"
import { resetStickers } from "@/game/stickers"
import { useMute } from "@/game/useMute"
import { forgetRecent } from "@/lib/recent"

/** Settings: sounds, and clearing what this browser remembers (stickers, recent names). */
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
            <div className="t-small">For taps and finished changes</div>
          </div>
          <Switch label="Sounds" on={!muted} onChange={(on) => { setMuted(!on); if (on) sfx.yay() }} />
        </div>
        <div className="flex items-center gap-3 rounded-[22px] bg-paper p-4">
          <Art e="📒" size={36} />
          <div className="min-w-0 flex-1">
            <div className="t-h3">Sticker Book</div>
            <div className="t-small">{got} of {STICKERS.length} · this browser only</div>
          </div>
          {confirm ? (
            <Btn size="sm" tone="danger" onClick={() => { resetStickers(); setConfirm(false); toast("Sticker Book reset") }}>Yes, reset</Btn>
          ) : (
            <Btn size="sm" tone="white" disabled={got === 0} onClick={() => setConfirm(true)}>Reset</Btn>
          )}
        </div>
        <div className="flex items-center gap-3 rounded-[22px] bg-paper p-4">
          <Art e="📜" size={36} />
          <div className="min-w-0 flex-1">
            <div className="t-h3">Recent</div>
            <div className="t-small">Names you opened · this browser only</div>
          </div>
          <Btn size="sm" tone="white" onClick={() => { forgetRecent(); toast("Recent names cleared") }}>Clear</Btn>
        </div>
        <p className="mt-3 text-center text-[13px] font-medium text-faint">© NamePass LLC</p>
      </div>
    </Sheet>
  )
}

export { SettingsSheet }
