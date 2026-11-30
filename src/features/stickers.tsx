import { cn } from "cn"
import { Art, Screen, TopBar } from "@/kit"
import { STICKERS, useStickers } from "@/game"

/** The sticker book: every sticker, the earned ones in colour, the rest as grey shapes with how to get them. */
export default function StickerBook() {
  const book = useStickers()
  const got = STICKERS.filter((s) => book[s.id]).length
  return (
    <Screen>
      <TopBar title="Sticker Book" art="📒" />
      <div className="col">
        <div className="card mt-1 flex items-center gap-4 p-5">
          <Art e="📒" size={64} />
          <div className="min-w-0 flex-1">
            <div className="t-h2">{got} of {STICKERS.length} stickers</div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#efe7da]">
              <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${(got / STICKERS.length) * 100}%` }} />
            </div>
            <div className="t-small mt-2">{got === STICKERS.length ? "You got them all!" : "Do real things with your names to fill it"}</div>
          </div>
        </div>
        <div className="rail stagger mt-6">
          {STICKERS.map((s) => {
            const on = !!book[s.id]
            return (
              <div key={s.id} className={cn("tile !aspect-[1/1.25] !gap-1", on ? "!bg-white shadow-[var(--shadow)]" : "!bg-[rgba(42,37,80,.05)]")}>
                <span className="tile-art !text-[46cqw]">
                  <Art e={s.art} className={cn(!on && "brightness-0 opacity-[.12]")} />
                </span>
                <span className="tile-title">{on ? s.title : "?"}</span>
                <span className="tile-sub">{s.how}</span>
              </div>
            )
          })}
        </div>
      </div>
    </Screen>
  )
}
