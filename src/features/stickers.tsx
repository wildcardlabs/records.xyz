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
            <div className="t-small mt-2">{got === STICKERS.length ? "You got them all!" : "Do real things with your names to fill it"}</div>
          </div>
        </div>
        <Rail className="mt-6">
          {STICKERS.map((s) => {
            const on = !!book[s.id]
            return (
              // top-aligned, so the titles line up across a row whatever the length of the hint under them
              <div key={s.id} className={cn("tile !aspect-[1/1.25] !justify-start !gap-1 !pt-[9cqw]", on ? "!bg-white shadow-[var(--shadow)]" : "!bg-ink/5")}>
                <span className="tile-art !text-[46cqw]">
                  <Art e={s.art} className={cn(!on && "brightness-0 opacity-[.12]")} />
                </span>
                <span className="tile-words">
                  <span className="tile-title">{on ? s.title : "?"}</span>
                  <span className="tile-sub">{s.how}</span>
                </span>
              </div>
            )
          })}
        </Rail>
      </div>
    </Screen>
  )
}
