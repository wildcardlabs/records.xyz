import type { MyName } from "@/lib/ens/names"

const az = (a: MyName, b: MyName) => a.name.localeCompare(b.name)

/** Soonest expiry first (expired ones on top, names that never expire last), then A to Z: the one order for your names everywhere. */
export const bySoonest = (names: MyName[]) => [...names].sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity) || az(a, b))

/** A to Z. */
export const byName = (names: MyName[]) => [...names].sort(az)
