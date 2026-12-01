import { cn } from "cn"
import { Art, Meter, Rail, Screen, TopBar } from "@/kit"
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
            <Meter value={got} max={STICKERS.length} className="mt-2" />
            <div className="t-small mt-2">{got === STICKERS.length ? "You got them all!" : "Do the things below to get stickers"}</div>
          </div>
        </div>
        <Rail plain className="mt-6">
          {STICKERS.map((s) => {
            const on = !!book[s.id]
            return (
              // every title and hint is one line, so the tiles size to their content and all match
              <div key={s.id} className={cn("tile !aspect-auto !justify-start !gap-1 !py-[9%]", on ? "!bg-white shadow-[var(--shadow)]" : "!bg-ink/5")}>
                <span className="tile-art !text-[46cqw]">
                  <Art e={s.art} className={cn(!on && "brightness-0 opacity-[.12]")} />
                </span>
                <span className="tile-words">
                  <span className="tile-title !block truncate">{on ? s.title : "?"}</span>
                  <span className="tile-sub block truncate">{s.how}</span>
                </span>
              </div>
            )
          })}
        </Rail>
      </div>
    </Screen>
  )
}
