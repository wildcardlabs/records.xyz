import { useSyncExternalStore } from "react"
import { award } from "@/game/stickers"

/**
 * Putting records.xyz on the home screen, wherever the browser allows it.
 *
 * - Chrome, Edge and Samsung Internet (Android and desktop) offer an install event: it's kept here, and
 *   our own button opens the browser's real install dialog with it.
 * - iPhone and iPad have no such event: the only way is Share, then Add to Home Screen, so we show
 *   those steps.
 * - Already installed (opened from the home screen, or installed just now): nothing to offer.
 * - Anywhere else (Firefox on a computer, an in-app browser without the event): nothing to offer.
 * "Not now" only takes it off the bell's count: the offer stays in the list, in case of a slip or a
 * change of mind. Installing earns the Home Sweet Home sticker (also on every launch from the home
 * screen, the only sign iPhones give).
 */

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
export type InstallWay = "prompt" | "ios" | null
export type Install = { way: InstallWay; quiet: boolean }

const QUIET = "records.xyz:install-quiet"

let deferred: PromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())

/** opened from the home screen (or as an installed app on a computer) */
export const standalone = () =>
  typeof window !== "undefined" && (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true)

/**
 * iPhone and iPad in a browser that can add to the home screen: Safari, and Chrome, Firefox and Edge
 * since iOS 16.4. In-app browsers can't: social apps leave "Safari/" out of their name, and wallet
 * apps (which often claim to be Safari) give themselves away by putting a wallet in the page.
 */
const ios = () => {
  if (typeof navigator === "undefined") return false
  const ua = navigator.userAgent
  const device = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const browser = /Safari\//.test(ua) && !/FBAN|FBAV|Instagram|Line\/|Twitter|GSA\//.test(ua)
  const wallet = !!(window as { ethereum?: unknown }).ethereum
  return device && browser && !wallet
}

const quiet = () => {
  try {
    return localStorage.getItem(QUIET) === "1"
  } catch {
    return false
  }
}

if (typeof window !== "undefined") {
  // the browser offers this once, early: keep it for our own button instead of its mini-bar
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    deferred = e as PromptEvent
    emit()
  })
  addEventListener("appinstalled", () => {
    installed = true
    deferred = null
    award("home")
    emit()
  })
}

/** inside another page's frame (a Safe, another wallet's app list) there's no home screen of ours to add */
const framed = () => typeof window !== "undefined" && window.parent !== window

function way(): InstallWay {
  if (installed || standalone() || framed()) return null
  if (deferred) return "prompt"
  if (ios()) return "ios"
  return null
}

// one object per answer, so React sees no change until there is one
let last: Install = { way: null, quiet: false }
const snapshot = (): Install => {
  const next = { way: way(), quiet: quiet() }
  if (next.way !== last.way || next.quiet !== last.quiet) last = next
  return last
}
const NONE: Install = { way: null, quiet: false }

/** How this browser can install the app (null when there's nothing to offer), and whether it's been "not now"-ed. */
export function useInstall(): Install {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    snapshot,
    () => NONE,
  )
}

/** Open the browser's install dialog. True if the person installed it. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  await e.prompt()
  const { outcome } = await e.userChoice
  // the event can be used once; the browser offers a fresh one if it still can
  deferred = null
  if (outcome === "accepted") {
    installed = true
    award("home")
  }
  emit()
  return outcome === "accepted"
}

/** "Not now": off the bell's count, still in its list. */
export function installQuiet() {
  try {
    localStorage.setItem(QUIET, "1")
  } catch {
    /* private mode: it counts again next visit, that's fine */
  }
  emit()
}
