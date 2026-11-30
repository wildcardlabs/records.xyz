import { Mascot, type MascotMood } from "./Mascot"

const MOODS: MascotMood[] = ["idle", "wave", "happy", "sleep", "think", "sad", "point"]

/** The mascot alone on a clear background, still: `?mascot-art=wave` (or `all` for every mood). */
function MascotArt({ mood }: { mood: string }) {
  document.documentElement.style.background = "transparent"
  document.body.style.background = "transparent"
  if (mood === "all") {
    return (
      <div className="flex flex-wrap items-end justify-center gap-6 bg-paper p-6">
        {MOODS.map((m) => (
          <figure key={m} className="m-0 flex flex-col items-center gap-2">
            <Mascot size={220} mood={m} label={m === "idle" ? "hi!" : undefined} />
            <figcaption className="text-[15px] font-semibold text-soft">{m}</figcaption>
          </figure>
        ))}
      </div>
    )
  }
  return (
    <div id="mascot-art" className="grid h-dvh w-full place-items-center">
      <Mascot size="92vmin" mood={(MOODS as string[]).includes(mood) ? (mood as MascotMood) : "idle"} still />
    </div>
  )
}

export { MascotArt }
