/**
 * After a deploy, a page open from before still asks for the old build's files, which are gone:
 * loading a screen's code then fails. Reloading once picks up the new build. These two helpers spot
 * that failure and reload, at most once every half minute, so a real outage can't loop.
 */

const KEY = "records.xyz:reloaded-at"
const GAP_MS = 30_000

/** a screen's code didn't load: the messages Chrome, Safari and Firefox give, and Vite's own */
export function isStaleBuild(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError|Loading chunk .* failed|not a valid JavaScript MIME type/i.test(msg)
}

/** reload the page unless it was reloaded for this in the last half minute; true when it reloads */
export function reloadOnce(): boolean {
  let last = 0
  try {
    last = Number(sessionStorage.getItem(KEY) ?? 0)
  } catch {
    /* storage blocked: reload anyway, the gap check is only a guard */
  }
  if (Date.now() - last < GAP_MS) return false
  try {
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    /* fine */
  }
  window.location.reload()
  return true
}

// Vite tells us when a screen's code or styles fail to preload
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (e) => {
    if (reloadOnce()) e.preventDefault()
  })
}
