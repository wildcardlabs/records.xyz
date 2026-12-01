import { useEffect, useMemo, useState } from "react"
import qrcode from "qrcode-generator"
import { Check, Copy, Search } from "lucide-react"
import { Art, Btn, Note, Skel } from "@/kit"
import { isAndroid, isMobile } from "@/lib/wc/client"
import { WC_PROJECT_ID } from "@/lib/wc/config"
import type { Pairing } from "@/lib/wc/pairing"

/**
 * The WalletConnect pairing screen, shown inside the wallet sheet. Ported from ens.codes.
 *
 * - Computer: the pairing link as a QR code for a phone wallet to scan.
 * - Android: the link opens as soon as it exists, and Android asks which wallet app takes it. The
 *   screen stays as the place to come back to, with a button in case it didn't open, and a list
 *   for wallets that aren't in Android's list.
 * - iPhone: no such chooser (one app wins the link), so the list of wallet apps is the way in.
 *
 * Either way the person approves in the wallet and comes back here; the sheet closes once connected.
 */

/**
 * One wallet from WalletConnect's public directory: its name, logo, how to open it on a phone, and
 * its store pages (the Play Store page names its Android app).
 */
type Listing = {
  id: string
  name: string
  image_url?: { sm?: string }
  mobile?: { native?: string | null; universal?: string | null }
  app?: { android?: string | null }
}

/** The wallet last picked from the list on this device, shown first next time. */
const LAST = "records.xyz:last-wallet"
function lastWallet(): Listing | null {
  try {
    const w = JSON.parse(localStorage.getItem(LAST) ?? "null") as Listing | null
    return w && typeof w.id === "string" && typeof w.name === "string" ? w : null
  } catch {
    return null
  }
}
function rememberWallet(w: Listing) {
  try {
    const { id, name, image_url, mobile, app } = w
    localStorage.setItem(LAST, JSON.stringify({ id, name, image_url, mobile, app }))
  } catch {
    // storage is unavailable (private mode): the list keeps its usual order
  }
}

/** Wallets from WalletConnect's directory that open from a phone's browser, in its own order. */
function useDirectory(search: string, enabled: boolean) {
  const [wallets, setWallets] = useState<Listing[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const ctrl = new AbortController()
    const timer = setTimeout(
      async () => {
        const q = new URLSearchParams({ projectId: WC_PROJECT_ID, entries: "40", page: "1", chains: "eip155:1" })
        if (search.trim()) q.set("search", search.trim())
        try {
          const res = await fetch(`https://explorer-api.walletconnect.com/v3/wallets?${q}`, { signal: ctrl.signal })
          const body = (await res.json()) as { listings?: Record<string, Listing> }
          setWallets(Object.values(body.listings ?? {}).filter((w) => w.mobile?.native || w.mobile?.universal))
          setFailed(false)
        } catch {
          if (!ctrl.signal.aborted) setFailed(true)
        }
      },
      search ? 250 : 0,
    )
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [search, enabled])
  return { wallets, failed }
}

/**
 * The link that opens `w` with the pairing link: its app's own scheme if it has one, else its web link.
 * On Android the app link names the wallet's app as an `intent:` link, so Android opens the app if
 * it is installed and its Play Store page if it isn't.
 */
function walletLink(w: Listing, uri: string, android: boolean): string {
  const native = w.mobile?.native
  const universal = w.mobile?.universal
  const enc = encodeURIComponent(uri)
  if (native) {
    let base = native.includes("://") ? native : `${native.replaceAll("/", "").replaceAll(":", "")}://`
    if (!base.endsWith("/")) base += "/"
    const link = `${base}wc?uri=${enc}`
    const app = android ? androidApp(w) : null
    if (!app) return link
    const scheme = link.slice(0, link.indexOf(":"))
    return `intent:${link.slice(scheme.length + 1)}#Intent;scheme=${scheme};package=${app};end`
  }
  return `${universal!.endsWith("/") ? universal : `${universal}/`}wc?uri=${enc}`
}

/** The Android app id from the wallet's Play Store page (`…/details?id=com.example.wallet`). */
function androidApp(w: Listing): string | null {
  try {
    const id = new URL(w.app?.android ?? "").searchParams.get("id")
    return id && /^[A-Za-z][\w.]*$/.test(id) ? id : null
  } catch {
    return null
  }
}

function Qr({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M")
    qr.addData(value)
    qr.make()
    const n = qr.getModuleCount()
    let d = ""
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { size: n, path: d }
  }, [value])
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="WalletConnect code" shapeRendering="crispEdges" className="block size-full">
      <path d={path} fill="#121212" />
    </svg>
  )
}

function CopyLink({ uri }: { uri: string | null }) {
  const [copied, setCopied] = useState(false)
  if (!uri) return null
  return (
    <Btn
      block
      tone="white"
      onClick={() => {
        void navigator.clipboard?.writeText(uri)
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }}
    >
      {copied ? <Check className="size-5 text-ok" strokeWidth={3} /> : <Copy className="size-[18px]" strokeWidth={2.4} />} {copied ? "Copied" : "Copy link"}
    </Btn>
  )
}

/** The searchable list of wallet apps. Tapping one opens it with the pairing link. */
function WalletList({ uri, android, onOpen }: { uri: string | null; android: boolean; onOpen: (w: Listing) => void }) {
  const [search, setSearch] = useState("")
  const { wallets, failed } = useDirectory(search, true)
  // the wallet picked last time goes first, unless the person is searching for another
  const last = useMemo(() => (uri ? lastWallet() : null), [uri])
  const shown = useMemo(() => {
    if (!wallets) return null
    if (search.trim() || !last) return wallets
    return [last, ...wallets.filter((w) => w.id !== last.id)]
  }, [wallets, last, search])
  return (
    <div className="flex flex-col gap-2">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-faint" strokeWidth={2.6} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search wallets" aria-label="Search wallets" className="h-12 w-full rounded-[18px] bg-paper pr-4 pl-11 text-[16px] font-medium outline-none ring-2 ring-sand focus:ring-primary" />
      </label>
      <div className={android ? "max-h-[32dvh] overflow-y-auto" : "max-h-[42dvh] overflow-y-auto"}>
        {!uri || !shown ? (
          failed ? (
            <p className="t-small px-1 py-3">The wallet list didn't load. Copy the link into your wallet instead.</p>
          ) : (
            <div className="flex flex-col gap-2 py-1">{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-12 !rounded-[16px]" />)}</div>
          )
        ) : shown.length === 0 ? (
          <p className="t-small px-1 py-3">No wallet by that name. Copy the link into your wallet instead.</p>
        ) : (
          <div className="flex flex-col">
            {shown.map((w) => (
              <a
                key={w.id}
                href={walletLink(w, uri, android)}
                onClick={() => {
                  rememberWallet(w)
                  onOpen(w)
                }}
                className="press flex h-14 items-center gap-3 rounded-[16px] px-2 text-[16px] font-semibold hover:bg-paper"
              >
                {w.image_url?.sm ? <img src={w.image_url.sm} alt="" className="size-9 rounded-[10px]" /> : <Art e="📱" size={32} />}
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                {w.id === last?.id && !search.trim() ? <span className="t-small">Last used</span> : null}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function WalletConnectView({ pairing, onRetry }: { pairing: Pairing; onRetry: () => void }) {
  const [opened, setOpened] = useState<string | null>(null)
  const phone = isMobile()
  const android = isAndroid()
  const uri = pairing.uri

  // Android: straight to the system's list of wallet apps, with no extra tap
  useEffect(() => {
    if (!android || !uri) return
    setOpened("your wallet")
    window.location.href = uri
  }, [android, uri])

  if (pairing.error) {
    return (
      <div className="flex flex-col gap-3 pb-2">
        <Note tone="info" art="😕" title={pairing.error} />
        <Btn block size="lg" onClick={onRetry}>Try again</Btn>
      </div>
    )
  }

  const back = opened ? <p className="t-small text-center">Approve in {opened}, then come back here.</p> : null

  if (!phone) {
    return (
      <div className="flex flex-col gap-3 pb-2">
        <div className="mx-auto grid size-[232px] place-items-center rounded-[24px] bg-white p-3 ring-2 ring-sand">
          {uri ? <Qr value={uri} /> : <Skel className="size-full !rounded-[12px]" />}
        </div>
        <p className="t-small text-center">Scan with your phone's wallet app.</p>
        <CopyLink uri={uri} />
        <p className="t-small text-center">For Safe, Ledger Live and other wallet apps, copy the link and paste it there.</p>
      </div>
    )
  }

  if (android) {
    return (
      <div className="flex flex-col gap-3 pb-2">
        {uri ? (
          <a href={uri} onClick={() => setOpened("your wallet")} className="btn btn-wide lg">
            <Art e="📱" size={24} /> {opened ? "Open wallet again" : "Open wallet"}
          </a>
        ) : (
          <Skel className="h-14 !rounded-[22px]" />
        )}
        {back}
        {/* Android's list only has wallets that take WalletConnect links (Rabby, for one, doesn't) */}
        <p className="t-h3 mt-2 px-1">Don't see your wallet?</p>
        <WalletList uri={uri} android onOpen={(w) => setOpened(w.name)} />
        <CopyLink uri={uri} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 pb-2">
      <WalletList uri={uri} android={false} onOpen={(w) => setOpened(w.name)} />
      {back}
      <CopyLink uri={uri} />
    </div>
  )
}

export { WalletConnectView }
