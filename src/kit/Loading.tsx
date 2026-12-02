import { Mascot } from "./Mascot"
import { Screen } from "./Screen"

/**
 * While a mini app's code arrives: the mascot, breathing, in the middle of the screen. It waits half
 * a second first: a page whose code comes quickly (most reloads) shows only the plain page, then
 * itself, instead of flashing the mascot in between.
 */
function Loading() {
  return (
    <Screen enter="none">
      <div className="col grid min-h-[60dvh] place-items-center">
        <div className="flex flex-col items-center gap-3 animate-in fade-in-0 delay-500 duration-300 fill-mode-backwards">
          <Mascot size={96} mood="think" />
          <span className="t-small font-semibold">Loading…</span>
        </div>
      </div>
    </Screen>
  )
}

export { Loading }
