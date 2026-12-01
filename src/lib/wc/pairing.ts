import { useSyncExternalStore } from "react"

/**
 * What the WalletConnect screen shows while a pairing is open: the pairing link once there is one,
 * and why the last try failed. Null when no pairing is open.
 */
export type Pairing = { uri: string | null; error: string | null }

let state: Pairing | null = null
const listeners = new Set<() => void>()
export function setPairing(next: Pairing | null) {
  state = next
  for (const fn of listeners) fn()
}
export const getPairing = () => state

export function usePairing() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
    () => state,
  )
}
