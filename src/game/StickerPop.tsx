import { useEffect, useRef, useState } from "react"
import { cn } from "cn"
import { Art, Btn, Mascot, celebrate } from "@/kit"
import { type Sticker, onStickerPop } from "./stickers"
import { sfx } from "./sfx"

/**
 * The "new sticker!" moment: the screen dims, sun rays spin behind the sticker, it pops in with a
 * fanfare and confetti. Stickers that arrive together show together on one card.
 */
function StickerPop() {
  const [batch, setBatch] = useState<Sticker[]>([])
  const card = useRef<HTMLDivElement>(null)
  const shown = batch.length > 0

  useEffect(() => onStickerPop((s) => setBatch((q) => (q.some((x) => x.id === s.id) ? q : [...q, s]))), [])
  useEffect(() => {
    if (!shown) return
    sfx.fanfare()
    const t = setTimeout(() => celebrate(card.current, 22), 250)
    return () => clearTimeout(t)
  }, [shown])

  if (!shown) return null
  const close = () => setBatch([])
  const one = batch.length === 1 ? batch[0] : null
  return (
    <div role="dialog" aria-modal="true" aria-label="New stickers" onClick={close} className="fixed inset-0 z-[95] grid place-items-center bg-[rgba(43,35,80,.6)] p-6 animate-in fade-in-0 duration-200">
      <div className="relative animate-popin" onClick={(e) => e.stopPropagation()}>
      {/* cheering, peeking over the card's corner */}
      <Mascot size={80} mood="happy" className="pointer-events-none absolute -top-14 -left-3 z-10 drop-shadow-[0_6px_8px_rgba(42,37,80,.25)]" />
      <div ref={card} className="relative w-[min(380px,92vw)] overflow-hidden rounded-[40px] bg-white px-6 pt-8 pb-6 text-center shadow-[0_12px_0_var(--sun)]">
        <div className="pointer-events-none absolute inset-[-60%] animate-[spin_14s_linear_infinite] bg-[repeating-conic-gradient(#fff3bf_0_15deg,#fff_15deg_30deg)]" />
        <div className="relative">
          <div className="text-[18px] font-semibold text-purple">{one ? "New sticker!" : `${batch.length} new stickers!`}</div>
          {one ? (
            <>
              <Art e={one.art} size="min(44vw, 170px)" className="my-3 animate-floaty drop-shadow-[0_10px_10px_rgba(42,37,80,.2)]" />
              <div className="t-title">{one.title}</div>
              <div className="t-body mt-1">{one.how}</div>
            </>
          ) : (
            <div className="my-4 flex flex-wrap justify-center gap-x-4 gap-y-3">
              {batch.slice(0, 9).map((s, i) => (
                <div key={s.id} className={cn("flex flex-col items-center gap-1 animate-popin", batch.length > 4 ? "w-[28%]" : "w-[40%]")} style={{ animationDelay: `${i * 90}ms` }}>
                  <Art e={s.art} size={batch.length > 4 ? 60 : 76} className="drop-shadow-[0_6px_6px_rgba(42,37,80,.18)]" />
                  <span className="text-[14px] font-semibold leading-tight">{s.title}</span>
                </div>
              ))}
            </div>
          )}
          <Btn block className="mt-5" onClick={close}>Yay!</Btn>
        </div>
      </div>
      </div>
    </div>
  )
}

export { StickerPop }
