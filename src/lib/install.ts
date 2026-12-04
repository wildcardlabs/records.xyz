import { useSyncExternalStore } from "react"

/**
 * Putting records.xyz on the home screen, wherever the browser allows it.
 *
 * - Chrome, Edge and Samsung Internet (Android and desktop) offer an install event: it's kept here, and
 *   our own button opens the browser's real install dialog with it.
 * - iPhone and iPad have no such event: the only way is Share, then Add to Home Screen, so we show
 *   those steps.
 * - Already installed (opened from the home screen, or installed just now): nothing to offer.
 * - Anywhere else (Firefox on a computer, an in-app browser without the event): nothing to offer.
 * "Not now" hides the offer for a month.
 */

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
export type InstallWay = "prompt" | "ios" | null

const LATER = "records.xyz:install-later"
const MONTH = 30 * 86_400_000

let deferred: PromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())

const standalone = () =>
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

const later = () => {
  try {
    const until = Number(localStorage.getItem(LATER) ?? 0)
    return until > Date.now()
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
    emit()
  })
}

/** inside another page's frame (a Safe, another wallet's app list) there's no home screen of ours to add */
const framed = () => typeof window !== "undefined" && window.parent !== window

function way(): InstallWay {
  if (installed || standalone() || framed() || later()) return null
  if (deferred) return "prompt"
  if (ios()) return "ios"
  return null
}

/** How this browser can install the app, or null when there's nothing to offer. */
export function useInstall(): InstallWay {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    way,
    () => null,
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
  if (outcome === "accepted") installed = true
  emit()
  return outcome === "accepted"
}

/** "Not now": ask again in a month. */
export function installLater() {
  try {
    localStorage.setItem(LATER, String(Date.now() + MONTH))
  } catch {
    /* private mode: it shows again next visit, that's fine */
  }
  emit()
}
