/** Small pure helpers for the profile mini app: sites, hosts, pictures and friendly labels. */
import { COIN_TYPE_DEFAULT, type RecordDef, chainIdForCoinType, coinMeta } from "@/lib/records"
import { addressLabel } from "@/lib/ens/profile"

/** eth.limo serves any .eth name, subnames included; other names have no well-known gateway. */
export function siteFor(name: string, contenthash: string): string | null {
  if (!name.endsWith(".eth")) return null
  if (!/^(ipfs|ipns|bzz|ar):\/\//.test(contenthash)) return null
  return `https://${name}.limo`
}

const KINDS: Record<string, string> = { ipfs: "IPFS site", ipns: "IPNS site", bzz: "Swarm site", ar: "Arweave site", onion: "Onion site", onion3: "Onion site", sia: "Sia site", ton: "TON site" }

/** What kind of site a content hash points at, for the button: "IPFS site", "Swarm site"… */
export function siteKind(contenthash: string): string {
  return KINDS[contenthash.split(":")[0].toLowerCase()] ?? "Site"
}

/** example.com from https://www.example.com/path */
export function host(u: string): string {
  try {
    return new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`).host.replace(/^www\./, "")
  } catch {
    return u
  }
}

/** a web link for a url record that may lack its scheme */
export const webHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

/** ipfs://bafy…abcd */
export function shortHash(h: string): string {
  return h.length <= 30 ? h : `${h.slice(0, 18)}…${h.slice(-8)}`
}

export const isHexColor = (v: string | null | undefined): v is string => !!v && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())

/**
 * A url a browser can show for an avatar or header record. Published values that are not plain
 * links (NFTs, ipfs) go through the ENS metadata service, which resolves them for the name; a value
 * that is only typed, not published yet, is turned into a gateway link where possible.
 */
export function imageSrc(value: string | null | undefined, name: string, kind: "avatar" | "header", published: boolean): string | null {
  const v = value?.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v) || /^data:image\//i.test(v)) return v
  if (published) return `https://metadata.ens.domains/mainnet/${kind}/${name}`
  if (/^ipfs:\/\//i.test(v)) return `https://ipfs.io/ipfs/${v.replace(/^ipfs:\/\/(ipfs\/)?/i, "")}`
  if (/^ar:\/\//i.test(v)) return `https://arweave.net/${v.slice(5)}`
  return null
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Validators speak in lowercase fragments; show them as a sentence. */
export const sentence = cap

const CHAIN_NAMES: Record<string, string> = { ethereum: "Ethereum", base: "Base", optimism: "Optimism", arbitrum: "Arbitrum", polygon: "Polygon", linea: "Linea", scroll: "Scroll", celo: "Celo" }

/** How a payment address's chain or coin reads on a row: "Ethereum", "Any EVM chain", "Bitcoin". */
export function chainTitle(coinType: number, recordsChainId: number): string {
  if (coinType === COIN_TYPE_DEFAULT) return "Any EVM chain"
  const l = addressLabel(coinType, recordsChainId)
  if (CHAIN_NAMES[l.label]) return CHAIN_NAMES[l.label]
  const m = coinMeta(coinType)
  if (m.evm) return `Chain ${chainIdForCoinType(coinType)}`
  return m.longName
}

/** "every EVM chain" / "ethereum" → how a primary-name target reads in a chip */
export const targetTitle = (label: string) => CHAIN_NAMES[label] ?? label

/** a network's label ("mainnet", "base") as people say it: "Ethereum", "Base" */
export const chainName = (label: string) => (label === "mainnet" ? "Ethereum" : CHAIN_NAMES[label] ?? cap(label))

const TEXT_LABELS: Record<string, string> = {
  name: "Display name",
  description: "Bio",
  avatar: "Picture",
  header: "Banner",
  theme: "Banner colour",
  location: "Location",
  timezone: "Timezone",
  keywords: "Keywords",
  notice: "Notice",
  url: "Website",
  email: "Email",
  "com.twitter": "X",
  "com.github": "GitHub",
  "xyz.farcaster": "Farcaster",
  "org.telegram": "Telegram",
  "com.discord": "Discord",
  "com.linkedin": "LinkedIn",
  "com.reddit": "Reddit",
}

/** The label a person reads for a record: "Bio", "GitHub", "Base", "Site", or the raw key. */
export function recordTitle(def: RecordDef, recordsChainId: number): string {
  switch (def.kind) {
    case "text":
      return TEXT_LABELS[def.arg as string] ?? String(def.arg)
    case "address":
      return chainTitle(def.arg as number, recordsChainId)
    case "contenthash":
      return "Site"
    case "abi":
      return `ABI (type ${def.arg})`
    case "interface":
      return `Interface ${def.arg}`
    default:
      return def.label
  }
}

/** true for text keys the app knows by a friendly label (the rest show as raw keys) */
export const isKnownText = (key: string) => key in TEXT_LABELS
