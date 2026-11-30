import { Mascot } from "./Mascot"
import { Screen } from "./Screen"

/** While a mini app's code arrives: the mascot, breathing, in the middle of the screen. */
function Loading() {
  return (
    <Screen enter="none">
      <div className="col grid min-h-[60dvh] place-items-center">
        <div className="flex flex-col items-center gap-3 animate-in fade-in-0 delay-150 duration-300 fill-mode-backwards">
          <Mascot size={96} mood="think" />
          <span className="t-small font-semibold">Getting it ready…</span>
        </div>
      </div>
    </Screen>
  )
}

export { Loading }
