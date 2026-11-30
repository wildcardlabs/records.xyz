import { useMemo } from "react"
import { addressLabel } from "@/lib/ens/profile"
import { targetTitle } from "../profile/site"
import { TEXT_SPECS, listCoins } from "@/lib/records"
import { type Power, coinResource, keyResource } from "@/lib/ens/roles"

/** Every power a key can carry, in the order they are shown, with a picture and plain words. */
export const POWERS: { p: Power; art: string; name: string }[] = [
  { p: "text", art: "📝", name: "Text records" },
  { p: "address", art: "💰", name: "Payment addresses" },
  { p: "data", art: "🤝", name: "Proven wallets" },
  { p: "contenthash", art: "🌐", name: "Website" },
  { p: "name", art: "⭐", name: "Primary name record" },
  { p: "link", art: "🧩", name: "Shared profile" },
  { p: "upgrade", art: "🛠️", name: "Settings upgrades" },
  { p: "canName", art: "🏗️", name: "Contract naming" },
  { p: "abi", art: "📜", name: "ABI" },
  { p: "interface", art: "🔌", name: "Interfaces" },
]
export const powerInfo = (p: Power) => POWERS.find((x) => x.p === p)!

/** The ENS App smart account's warning when its key is taken back. */
export const HCA_WARNING = "The ENS App won't be able to edit these names anymore."

export type Scope = { root: boolean; label: string; short: string }

/**
 * Names a role's resource in plain words by matching it against the text keys and chains the app
 * knows: "0" is every record; anything else is one text key or one chain's address.
 */
export function useScopes(recordsChainId: number, extraKeys: string[]) {
  return useMemo(() => {
    const m = new Map<string, Scope>()
    m.set("0", { root: true, label: "Every record", short: "every record" })
    const text = (k: string) => ({ root: false, label: `Only the ${k} text`, short: `only the ${k} text` })
    for (const f of TEXT_SPECS) m.set(keyResource(f.key).toString(), text(f.key))
    for (const k of extraKeys) m.set(keyResource(k).toString(), text(k))
    for (const c of listCoins()) {
      const l = targetTitle(addressLabel(c.coinType, recordsChainId).label)
      m.set(coinResource(c.coinType).toString(), { root: false, label: `Only the ${l} address`, short: `only the ${l} address` })
    }
    m.set(keyResource("accounts-chains").toString(), text("accounts-chains"))
    const of = (resource: string): Scope => m.get(resource) ?? { root: false, label: `One record (${resource.slice(0, 6)}…)`, short: `one record (${resource.slice(0, 6)}…)` }
    return of
  }, [recordsChainId, extraKeys])
}
