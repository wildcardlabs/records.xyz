import type UniversalProvider from "@walletconnect/universal-provider"
import { toast } from "sonner"
import { type Address, getAddress, numberToHex } from "viem"
import { publicClient, rpcUrls } from "@/lib/ens/clients"
import { WC_CHAINS, WC_PROJECT_ID } from "./config"

/**
 * WalletConnect without a kit: the bare protocol client, with our own screens around it (see
 * WalletConnectView). Ported from ens.codes, which works this out for phones in detail, and changed
 * for this app's four chains.
 *
 * The client is a large download, so it loads only when someone picks WalletConnect, or when the
 * last visit ended connected through it.
 */

const caip = (id: number) => `eip155:${id}`
/**
 * What the wallet itself is asked to do. Reads go to our own nodes; chain switches are answered here.
 * personal_sign is the sign-in message picture uploads ask for; wallet_sendCalls sends several calls
 * as one batch (EIP-5792), where the wallet can.
 */
export const WALLET_METHODS = ["eth_sendTransaction", "eth_signTypedData_v4", "personal_sign", "wallet_sendCalls"]
/** Asked of the wallet without bringing it forward: what it can do, and how a batch went. */
export const QUIET_METHODS = ["wallet_getCapabilities", "wallet_getCallsStatus"]

type Struct = NonNullable<UniversalProvider["session"]>

let loading: Promise<UniversalProvider> | null = null
function client(): Promise<UniversalProvider> {
  loading ??= import("@walletconnect/universal-provider")
    .then(({ UniversalProvider }) =>
      UniversalProvider.init({
        projectId: WC_PROJECT_ID,
        metadata: {
          name: "records.xyz",
          description: "Your ENS names",
          url: window.location.origin,
          // versioned: wallets keep a picture by its address, so a new icon needs a new address
          icons: [`${window.location.origin}/icons/icon-512.png?v=r`],
          // Asks wallets to hand the person back once they've decided. MetaMask on Android then steps
          // aside to the browser; without it, it only says "you can go back now". No link is given:
          // the site has no app, and a web link would make Android ask which app should open it.
          redirect: {},
        },
      }),
    )
    .then((p) => {
      reconnectOnReturn(p)
      return p
    })
  return loading
}

/**
 * Reconnect to the relay as soon as the page is back in front. On a phone the browser pauses the
 * page while the wallet app is open, and its connection to the relay can die without the page being
 * told. A fresh connection picks up whatever the wallet sent in the meantime.
 *
 * On a phone the connection is also closed as the page goes into the background. A paused page's
 * connection still looks open to the relay, which then spends about 6 seconds trying to deliver the
 * wallet's answer before keeping it for later, and the wallet waits on that before it sends the
 * person back. With the page plainly away, the relay keeps the answer at once.
 */
function reconnectOnReturn(p: UniversalProvider) {
  const relayer = p.client.core.relayer
  let hiddenAt = 0
  let closed = false
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      const at = (hiddenAt = Date.now())
      if (isMobile())
        setTimeout(() => {
          if (hiddenAt !== at || document.visibilityState !== "hidden") return
          closed = true
          relayer.transportClose().catch(() => {})
        }, 250)
      return
    }
    const away = hiddenAt ? Date.now() - hiddenAt : 0
    hiddenAt = 0
    if (closed) {
      closed = false
      relayer.transportOpen().catch(() => relayer.restartTransport().catch(() => {}))
      return
    }
    // a glance away (a notification, a quick app switch) doesn't need a new connection
    if (away < 2000) return
    relayer.restartTransport().catch(() => {})
  })
}

/**
 * Load the client ahead of a tap. Android opens a WalletConnect link straight from the tap only while
 * the tap still counts as recent, so the pairing link has to be ready quickly.
 */
export const warmUp = () => void client().catch(() => {})

/** A phone or tablet, where wallets are other apps rather than another device. */
export const isMobile = () =>
  typeof navigator !== "undefined" && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)))
export const isAndroid = () => typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent)

/** The session's chains that this app uses, in this app's order. */
export function chainsOf(session: Struct): number[] {
  const listed = new Set((session.namespaces.eip155?.accounts ?? []).map((a) => Number(a.split(":")[1])))
  return WC_CHAINS.filter((id) => listed.has(id))
}

/** The session's account. Wallets list the same address on every chain. */
function accountOf(session: Struct): Address | null {
  for (const id of chainsOf(session)) {
    const a = session.namespaces.eip155?.accounts.find((x) => x.startsWith(`${caip(id)}:`))
    if (a) return getAddress(a.slice(caip(id).length + 1))
  }
  return null
}

export type Session = { address: Address; chains: number[]; name: string; icon?: string }
function describe(session: Struct): Session | null {
  const address = accountOf(session)
  if (!address) return null
  const peer = session.peer.metadata
  return { address, chains: chainsOf(session), name: peer.name || "WalletConnect", icon: peer.icons?.[0] }
}

/**
 * After a request goes out on a phone, bring the wallet app forward so the person sees it. Only the
 * wallet's own app link (`somewallet://`) is used. A web link (`https://…`) is never followed: Android
 * asks whether the browser or an app should open it, and if the browser does, this page is left
 * behind mid-change. Without an app link the person switches to the wallet themselves.
 *
 * The link is `somewallet://wc?sessionTopic=…`, as WalletConnect's own client builds it. Wallets
 * read that as "show the waiting request". A bare `somewallet://` is not understood everywhere.
 *
 * Browsers open another app without asking only right after a tap. A request sent later (after a
 * chain switch, or the second step of a change) would get the browser's own "open this app?"
 * prompt, so the page offers its own button instead: tapping it counts as a fresh tap.
 */
function openWallet(p: UniversalProvider, pending: Promise<unknown>) {
  if (!isMobile() || !p.session) return
  const native = p.session.peer.metadata.redirect?.native?.trim()
  if (!native || /^(https?|javascript|data):/i.test(native)) return
  const link = `${native.endsWith("/") ? native.slice(0, -1) : native}/wc?sessionTopic=${p.session.topic}`
  if (navigator.userActivation?.isActive !== false) {
    window.location.href = link
    return
  }
  const name = p.session.peer.metadata.name || "your wallet"
  const id = "wallet-request"
  toast(`${name} has a request waiting`, {
    id,
    description: "Open it to approve, then come back here.",
    duration: Infinity,
    action: { label: "Open", onClick: () => void (window.location.href = link) },
  })
  const done = () => void toast.dismiss(id)
  pending.then(done, done)
}

/** Ask the wallet to sign or send, on `chainId`, and bring it forward on a phone. */
export async function walletRequest(chainId: number, method: string, params: unknown): Promise<unknown> {
  const p = await client()
  const session = p.session
  if (!session) throw Object.assign(new Error("WalletConnect isn't connected. Connect again."), { code: 4900 })
  // a session made before a method was added to WALLET_METHODS doesn't allow it
  if (!session.namespaces.eip155?.methods.includes(method)) throw Object.assign(new Error("Your wallet connection doesn't allow this yet. Disconnect, then connect again."), { code: 4200 })
  const pending = p.client.request({ topic: session.topic, chainId: caip(chainId), request: { method, params: params as unknown[] } })
  openWallet(p, pending)
  return pending
}

/** Answer a read from our own nodes for `chainId` (the same clients the app reads with), not through the wallet. */
export function readRequest(chainId: number, method: string, params: unknown): Promise<unknown> {
  return (publicClient(chainId).request as (args: { method: string; params?: unknown }) => Promise<unknown>)({ method, params })
}

/**
 * A pairing that was still waiting for the wallet, until its link expires. Android often reloads a
 * tab left in the background while a wallet app is open, which loses the page's wait for the
 * approval; this lets the reloaded page pick the approval up (see `watchPending`).
 */
const PENDING = "records.xyz:walletconnect-pairing"
/** The link is wc:<pairing topic>@2?expiryTimestamp=<seconds>&... */
const topicOf = (uri: string) => uri.slice(3, uri.indexOf("@"))
type Pending = { topic: string; until: number }
function markPending(uri: string | null) {
  try {
    if (!uri) return localStorage.removeItem(PENDING)
    const at = Number(new URLSearchParams(uri.split("?")[1] ?? "").get("expiryTimestamp"))
    localStorage.setItem(PENDING, JSON.stringify({ topic: topicOf(uri), until: at > 0 ? at * 1000 : Date.now() + 5 * 60_000 } satisfies Pending))
  } catch {
    // storage is unavailable (private mode): a reload mid-pairing just needs a new pairing
  }
}
function pending(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING) ?? "null") as Pending | null
    return p && typeof p.topic === "string" && p.until > Date.now() ? p : null
  } catch {
    return null
  }
}
export const pairingPending = () => !!pending()

/**
 * Make `session` the one this page uses, and end any other session the client still keeps (a wallet
 * that approved after the page gave up, say). The client otherwise picks whichever it stored first.
 */
function use(p: UniversalProvider, session: Struct) {
  p.session = session
  for (const other of p.client.session.getAll()) if (other.topic !== session.topic) void end(p, other.topic)
}

/**
 * End one session. The provider's own `disconnect()` also expires every pairing in the background,
 * which can wipe out a pairing made right after (disconnecting and straight back in).
 */
async function end(p: UniversalProvider, topic: string) {
  if (p.session?.topic === topic) p.session = undefined
  await p.client.disconnect({ topic, reason: { code: 6000, message: "User disconnected." } }).catch(() => {})
}

let attempt = 0
/** A `pair()` call is waiting for its own approval, so `watchPending` leaves new sessions to it. */
let pairing = false
/** Ends the current `pair()` call's wait at once, so the app isn't left "connecting" until the link expires. */
let cancelWait: (() => void) | null = null

/**
 * Start a session. `onUri` gets the pairing link to show as a QR code or open in a wallet app; it
 * resolves once the wallet approves. A newer `pair()` call or `stopPairing()` makes this one's result
 * be thrown away (resolves null).
 */
export async function pair(onUri: (uri: string) => void): Promise<Session | null> {
  cancelWait?.()
  const mine = ++attempt
  const stopped = new Promise<"stopped">((resolve) => (cancelWait = () => resolve("stopped")))
  const p = await client()
  if (mine !== attempt) return null
  let topic: string | null = null
  const show = (uri: string) => {
    if (mine !== attempt) return
    topic = topicOf(uri)
    markPending(uri)
    onUri(uri)
  }
  p.on("display_uri", show)
  pairing = true
  const saved = savedSession(p, () => topic)
  try {
    // A session already open stays until the new one is approved (`use` then ends it). Ending it here
    // would clear the client's pairings in the background, racing the pairing about to be made.
    const connecting = p.connect({
      optionalNamespaces: {
        eip155: {
          chains: WC_CHAINS.map(caip),
          methods: [...WALLET_METHODS, ...QUIET_METHODS],
          events: ["accountsChanged", "chainChanged"],
          rpcMap: Object.fromEntries(WC_CHAINS.map((id) => [caip(id), rpcUrls(id)[0]])),
        },
      },
    })
    // once the session is saved it is ready; the client finishes in the background
    connecting.catch(() => {})
    const early = await Promise.race([connecting.then(() => null), saved.promise, stopped])
    if (early === "stopped") {
      // a wallet that approves after the screen was closed gets its session ended
      connecting.then(
        () => {
          const late = p.client.session.getAll().find((x) => x.pairingTopic === topic)
          if (late) void end(p, late.topic)
        },
        () => {},
      )
      return null
    }
    if (early) p.session = early
  } finally {
    saved.stop()
    p.off("display_uri", show)
    if (mine === attempt) {
      pairing = false
      markPending(null)
    }
  }
  if (mine !== attempt) {
    if (p.session) await end(p, p.session.topic)
    return null
  }
  if (p.session) use(p, p.session)
  const s = p.session ? describe(p.session) : null
  if (!s) {
    if (p.session) await end(p, p.session.topic)
    throw new Error("Your wallet didn't share an account on Ethereum, Base, OP or Arbitrum.")
  }
  return s
}

/**
 * The session a pairing produced, as soon as the client has saved it. The client only reports it
 * after the relay confirms the page's reply to the wallet, and with the wallet app paused in the
 * background (as a phone does once the person leaves it) the relay spends about 6 seconds trying to
 * deliver that reply first. The session works from the moment it is saved.
 */
function savedSession(p: UniversalProvider, topic: () => string | null) {
  let timer: ReturnType<typeof setInterval> | undefined
  const promise = new Promise<Struct>((resolve) => {
    timer = setInterval(() => {
      const t = topic()
      const found = t ? p.client.session.getAll().find((x) => x.pairingTopic === t) : undefined
      if (!found) return
      clearInterval(timer)
      resolve(found)
    }, 150)
  })
  return { promise, stop: () => clearInterval(timer) }
}

/** The person closed the pairing screen: a wallet approving later is ignored. */
export function stopPairing() {
  cancelWait?.()
  cancelWait = null
  attempt++
  pairing = false
  markPending(null)
}

/**
 * After a reload mid-pairing: hand over the wallet's approval once it arrives, until the pairing
 * link expires. If the approval was handled before the reload, the session is already stored.
 */
export async function watchPending(onSession: (s: Session) => void) {
  const waiting = pending()
  if (!waiting) return
  const p = await client()
  const saved = savedSession(p, () => waiting.topic)
  const timer = setTimeout(() => {
    saved.stop()
    markPending(null)
  }, waiting.until - Date.now())
  const session = await saved.promise
  clearTimeout(timer)
  // a pairing started since then has its own wait
  if (pairing) return
  use(p, session)
  const s = describe(session)
  markPending(null)
  if (s) onSession(s)
}

/** The session from last visit, if the wallet still holds it. */
export async function resume(): Promise<Session | null> {
  const p = await client()
  // the newest session: each one lasts the same time from approval, so the latest expiry
  const newest = p.client.session.getAll().sort((a, b) => b.expiry - a.expiry)[0]
  if (!newest) return null
  use(p, newest)
  return describe(newest)
}

export async function endSession() {
  if (!loading) return
  const p = await loading
  if (p.session) await end(p, p.session.topic)
}

/** Tell the connector when the wallet ends the session or changes account. */
export async function watchSession(onChange: (s: Session | null) => void) {
  const p = await client()
  p.on("session_delete", () => onChange(null))
  p.on("disconnect", () => onChange(null))
  const update = () => onChange(p.session ? describe(p.session) : null)
  p.on("session_update", update)
  p.on("session_event", update)
}

const approved = (session: Struct, method: string) => !!session.namespaces.eip155?.methods.includes(method)

/** Ask the wallet something that needs no approval, without bringing it forward. */
export async function quietRequest(chainId: number, method: string, params: unknown): Promise<unknown> {
  const p = await client()
  const session = p.session
  if (!session || !approved(session, method)) throw Object.assign(new Error(`${method} isn't available over WalletConnect.`), { code: 4200 })
  return p.client.request({ topic: session.topic, chainId: caip(chainId), request: { method, params: params as unknown[] } })
}

type Caps = Record<string, unknown>
/** Wallet answers to `wallet_getCapabilities`, by session and chain, while one is on its way. */
const asked = new Map<string, Promise<Caps | null>>()
/** Answers that came back, kept across reloads (they're about the wallet, not the person). */
const CAPS = (topic: string, chainId: number) => `records.xyz:walletconnect-capabilities:${topic}:${chainId}`
function answered(topic: string, chainId: number): Caps | null {
  try {
    return JSON.parse(localStorage.getItem(CAPS(topic, chainId)) ?? "null") as Caps | null
  } catch {
    return null
  }
}

/**
 * What the wallet can do on `chainId` for its account (EIP-5792), without bringing it forward and
 * without waiting, as ens.codes does: a change's first wallet request has to go out right after the
 * tap, or a phone browser asks before opening the wallet app. So this uses what the wallet listed
 * with the session, or what it answered earlier. With neither, it is asked now for next time.
 */
export async function capabilities(chainId: number): Promise<Record<string, Caps>> {
  const p = await client()
  const session = p.session
  const address = session ? accountOf(session) : null
  if (!session || !address || !approved(session, "wallet_sendCalls")) return {}
  const id = numberToHex(chainId)
  const listed = advertised(session, address, chainId)
  if (Object.keys(listed).length) return { [id]: listed }
  if (!approved(session, "wallet_getCapabilities")) return {}
  const known = answered(session.topic, chainId)
  if (known) return { [id]: known }
  void ask(p, session, address, chainId)
  return {}
}

function ask(p: UniversalProvider, session: Struct, address: Address, chainId: number): Promise<Caps | null> {
  const key = `${session.topic}:${chainId}`
  let answer = asked.get(key)
  if (!answer) {
    answer = p.client
      .request<Record<string, Caps>>({ topic: session.topic, chainId: caip(chainId), request: { method: "wallet_getCapabilities", params: [address, [numberToHex(chainId)]] } })
      .then((all) => {
        const caps: Caps = {}
        for (const [id, c] of Object.entries(all ?? {})) if (Number(id) === 0 || Number(id) === chainId) Object.assign(caps, c)
        try {
          localStorage.setItem(CAPS(session.topic, chainId), JSON.stringify(caps))
        } catch {
          // storage is unavailable: it is asked again next visit
        }
        return caps
      })
      .catch(() => {
        asked.delete(key)
        return null
      })
    asked.set(key, answer)
  }
  return answer
}

/**
 * Capabilities the wallet listed with the session: in its session properties, or in its properties
 * for the chain and for the account on it. Values may come as JSON text.
 */
function advertised(session: Struct, address: Address, chainId: number): Caps {
  const KNOWN = ["atomic", "atomicBatch", "paymasterService", "flow-control", "auxiliaryFunds"]
  const pick = (from: unknown): Caps => {
    const out: Caps = {}
    for (const [k, v] of Object.entries((from ?? {}) as Record<string, unknown>)) {
      if (!KNOWN.includes(k)) continue
      try {
        out[k] = typeof v === "string" ? JSON.parse(v) : v
      } catch {
        // not JSON: not a capability we can read
      }
    }
    return out
  }
  const scoped = (session.scopedProperties as Record<string, Record<string, unknown>> | undefined)?.[caip(chainId)]
  const account = Object.entries(scoped ?? {}).find(([k]) => k.toLowerCase() === `${caip(chainId)}:${address}`.toLowerCase())?.[1]
  return { ...pick(session.sessionProperties), ...pick(scoped), ...pick(account) }
}

/** Right after pairing, while the wallet is still in front, ask what it can do on mainnet for next time. */
export async function learnCapabilities() {
  const p = await client()
  const session = p.session
  const address = session ? accountOf(session) : null
  if (!session || !address || !approved(session, "wallet_getCapabilities") || !approved(session, "wallet_sendCalls")) return
  if (Object.keys(advertised(session, address, 1)).length || answered(session.topic, 1)) return
  void ask(p, session, address, 1)
}
