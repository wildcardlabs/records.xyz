import { useSyncExternalStore } from "react"
import type { Address, Hex } from "viem"

/**
 * Registrations under way, kept on this device per wallet so one can be finished after a reload or
 * on coming back later. The secret never leaves the device: with it gone, the commitment can't be
 * used (only its gas is lost; nothing is paid until `register`).
 */
export type Pending = {
  name: string
  label: string
  owner: Address
  secret: Hex
  resolver: Address
  /** seconds, as a decimal string (localStorage keeps JSON) */
  duration: string
  token: Address
  /** stored record values by id, written before `register` */
  records: Record<string, string>
  /** the records and resolver are in place (written in the batch, or during the wait) */
  setupDone: boolean
  /** chain time the commitment landed, once it has */
  committedAt?: string
  startedAt: number
}

const KEY = (owner: string) => `records.xyz:registrations:${owner.toLowerCase()}`
const listeners = new Set<() => void>()
const cache = new Map<string, Pending[]>()

function read(owner: string): Pending[] {
  const hit = cache.get(owner.toLowerCase())
  if (hit) return hit
  let list: Pending[] = []
  try {
    list = JSON.parse(localStorage.getItem(KEY(owner)) ?? "[]") as Pending[]
  } catch {
    list = []
  }
  cache.set(owner.toLowerCase(), list)
  return list
}

function write(owner: string, list: Pending[]) {
  cache.set(owner.toLowerCase(), list)
  try {
    localStorage.setItem(KEY(owner), JSON.stringify(list))
  } catch {
    /* storage unavailable: it lasts this visit */
  }
  listeners.forEach((l) => l())
}

export const pendingFor = (owner: string, name: string) => read(owner).find((p) => p.name === name) ?? null

export function savePending(p: Pending) {
  write(p.owner, [...read(p.owner).filter((x) => x.name !== p.name), p])
}

export function updatePending(owner: string, name: string, change: Partial<Pending>) {
  const list = read(owner)
  const i = list.findIndex((p) => p.name === name)
  if (i < 0) return
  const next = [...list]
  next[i] = { ...next[i], ...change }
  write(owner, next)
}

export function dropPending(owner: string, name: string) {
  write(owner, read(owner).filter((p) => p.name !== name))
}

const EMPTY: Pending[] = []
/** Every registration under way for this wallet, live. */
export function usePendingRegistrations(owner: string | undefined): Pending[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      const onStorage = (e: StorageEvent) => {
        if (owner && e.key === KEY(owner)) {
          cache.delete(owner.toLowerCase())
          cb()
        }
      }
      window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(cb)
        window.removeEventListener("storage", onStorage)
      }
    },
    () => (owner ? read(owner) : EMPTY)
  )
}
