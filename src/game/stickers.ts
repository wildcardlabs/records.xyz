/**
 * The sticker book: little 3D rewards for doing real things with ENS. Stickers are kept in this
 * browser per wallet (or "guest"), never sent anywhere. `award(id)` adds one and, when it is new,
 * pops it up with a fanfare (see StickerPop).
 */
export type StickerId =
  | "hello" | "explorer" | "spotter" | "picture" | "story" | "linked" | "primary" | "handshake"
  | "launch" | "signpost" | "extender" | "saver" | "six" | "builder" | "keys" | "time" | "collector" | "upgraded" | "sharer"

export type Sticker = { id: StickerId; art: string; title: string; how: string }

export const STICKERS: Sticker[] = [
  { id: "hello", art: "👋", title: "Hello!", how: "Connect a wallet" },
  { id: "explorer", art: "🔍", title: "Explorer", how: "Look up 3 names" },
  { id: "spotter", art: "👀", title: "Wallet Spotter", how: "Look up a wallet address" },
  { id: "time", art: "🕰️", title: "Time Traveller", how: "Open a name's history" },
  { id: "picture", art: "🖼️", title: "Picture Perfect", how: "Give your name a picture" },
  { id: "story", art: "✍️", title: "Storyteller", how: "Write your name's bio" },
  { id: "linked", art: "🔗", title: "Linked Up", how: "Add a link to your name" },
  { id: "primary", art: "⭐", title: "Main Character", how: "Set a primary name" },
  { id: "handshake", art: "🤝", title: "Handshake", how: "Prove a wallet is yours" },
  { id: "launch", art: "🚀", title: "Lift Off", how: "Publish a change onchain" },
  { id: "signpost", art: "🪧", title: "Signpost", how: "Point a name at your site" },
  { id: "extender", art: "🗓️", title: "Time Keeper", how: "Extend a name" },
  { id: "saver", art: "🐷", title: "Smart Saver", how: "Extend for 2 years or more" },
  { id: "six", art: "💎", title: "Six-Year Club", how: "Extend for 6 years" },
  { id: "keys", art: "🔑", title: "Key Keeper", how: "Change who can edit a name" },
  { id: "sharer", art: "🧩", title: "Team Player", how: "Share a profile between names" },
  { id: "builder", art: "🏗️", title: "Builder", how: "Name a contract" },
  { id: "collector", art: "🗂️", title: "Collector", how: "Own 5 names" },
  { id: "upgraded", art: "🌟", title: "Upgraded", how: "Own a name on ENSv2" },
]
export const stickerById = (id: StickerId) => STICKERS.find((s) => s.id === id)!

type Book = Partial<Record<StickerId, number>>
let owner = "guest"
const key = () => `records.xyz:stickers:${owner}`
const listeners = new Set<() => void>()
const popListeners = new Set<(s: Sticker) => void>()

function read(): Book {
  try {
    return JSON.parse(localStorage.getItem(key()) ?? "{}") as Book
  } catch {
    return {}
  }
}

/** Whose book is open: a wallet address, or undefined for a guest. Guest stickers move to the wallet. */
export function setStickerOwner(address: string | undefined) {
  const next = address?.toLowerCase() ?? "guest"
  if (next === owner) return
  const guest = owner === "guest" ? read() : {}
  owner = next
  if (Object.keys(guest).length) {
    try {
      localStorage.setItem(key(), JSON.stringify({ ...guest, ...read() }))
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((f) => f())
}

export const earned = (): Book => read()
export const hasSticker = (id: StickerId) => !!read()[id]

/** Give a sticker. Returns true when it was new (and pops it up). Safe to call again and again. */
export function award(id: StickerId, { quiet = false } = {}): boolean {
  const book = read()
  if (book[id]) return false
  book[id] = Date.now()
  try {
    localStorage.setItem(key(), JSON.stringify(book))
  } catch {
    return false
  }
  listeners.forEach((f) => f())
  if (!quiet) popListeners.forEach((f) => f(stickerById(id)))
  return true
}

/** Empty the open sticker book. */
export function resetStickers() {
  try {
    localStorage.removeItem(key())
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f())
}

export function onStickers(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export function onStickerPop(f: (s: Sticker) => void) {
  popListeners.add(f)
  return () => void popListeners.delete(f)
}
