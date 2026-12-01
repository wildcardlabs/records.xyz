/**
 * Redirects, the namepoint way (github.com/stevegachau/namepoint): the name's contenthash points at a
 * small redirect page pinned on IPFS, and the page sends visitors to the name's `url` text record.
 * Repointing is editing `url`; switching off clears the contenthash. The same contenthash as
 * namepoint, so both apps agree on what "redirect on" means.
 */
export const REDIRECT_CONTENTHASH = "0xe3010170122086c5144fe51e4f19beb9b98388f0a0165fa6927e47c96d90968b861d99d45e49"
/** the same page as it's typed and shown in a content hash field */
export const REDIRECT_SITE = "ipfs://bafybeiegyuke7zi6j4m35onzqoepbiawl6tje7shzfwzbfulqyoztvc6je"
/** a content hash as typed (ipfs://…) is the redirect page */
export const isRedirectSite = (text: string | null | undefined) => !!text && text.trim().toLowerCase() === REDIRECT_SITE
export const CONTENTHASH_ID = "contenthash"
export const URL_ID = "text:url"

export const isRedirect = (contenthash: string | null | undefined) => !!contenthash && contenthash.toLowerCase() === REDIRECT_CONTENTHASH

/** What someone typed → the http(s) address the redirect page will accept, or null. */
export function cleanDestination(text: string): string | null {
  const t = text.trim()
  if (!t) return null
  try {
    const u = new URL(t.includes("://") ? t : `https://${t}`)
    if (u.protocol !== "http:" && u.protocol !== "https:") return null
    if (!u.hostname.includes(".")) return null
    return t.includes("://") ? t : `https://${t}`
  } catch {
    return null
  }
}

/** The link to share: works in any browser through eth.limo. */
export const limoLink = (name: string) => `https://${name}.limo`
