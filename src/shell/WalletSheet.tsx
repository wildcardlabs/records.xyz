import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { type Connector, useConnect, useConnection, useDisconnect, useEnsAvatar, useEnsName } from "wagmi"
import { toast } from "sonner"
import { Addr, Art, Avatar, Btn, Mascot, Row, Rows, Sheet } from "@/kit"
import { isAndroid, isMobile, warmUp } from "@/lib/wc/client"
import { closePairing } from "@/lib/wc/connector"
import { inSafeHost } from "@/lib/safe"
import { usePairing } from "@/lib/wc/pairing"
import { WalletConnectView } from "./WalletConnectView"

/** Connect a wallet (big rows, one per wallet found) or, when connected, who you are and the way out. */
function WalletSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const { pathname } = useLocation()
  // the names button would only lead back to the list you're already on
  const onNames = pathname === "/account" || pathname === "/names"
  const { address, isConnected, connector } = useConnection()
  const { connectors, connectAsync, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const primary = useEnsName({ address, chainId: 1, query: { enabled: !!address, staleTime: 60_000 } })
  const avatar = useEnsAvatar({ name: primary.data ?? undefined, chainId: 1, query: { enabled: !!primary.data, staleTime: 60_000 } })

  const discovered = connectors.filter((c) => c.type === "injected" && c.id !== "injected")
  const hasProvider = typeof window !== "undefined" && !!(window as unknown as { ethereum?: unknown }).ethereum
  // the Safe row only where the page around this one answered as a Safe
  const visible = connectors.filter((c) => (c.id === "injected" ? discovered.length === 0 && hasProvider : c.type === "safe" ? inSafeHost() : true))
  const pairing = usePairing()
  const phone = isMobile()

  // Android opens the wallet chooser from the tap itself, so have WalletConnect ready before it
  const hasWc = connectors.some((c) => c.type === "walletConnect")
  useEffect(() => {
    if (open && hasWc && isAndroid()) warmUp()
  }, [open, hasWc])

  const start = (c: Connector) =>
    connectAsync({ connector: c })
      .then(() => {
        onOpenChange(false)
        toast.success("Connected")
      })
      .catch((e: Error) => {
        // WalletConnect shows its own errors on its screen, and closing that screen isn't an error
        if (c.type === "walletConnect") return
        const msg = e.message?.split("\n")[0] ?? "Couldn't connect"
        toast.error(/rejected|denied/i.test(msg) ? "Rejected in your wallet" : msg.slice(0, 140))
      })

  if (isConnected && address) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title="Your Wallet" art="👛">
        <div className="flex flex-col items-center gap-3 pt-2 pb-4 text-center">
          <Avatar src={avatar.data ?? (primary.data ? undefined : null)} name={primary.data ?? null} seed={address} size={96} />
          <div className="t-title break-all">{primary.data ?? "No primary name"}</div>
          <Addr value={address} chars={6} className="text-body text-soft" />
          {/* the wallet's own name (MetaMask, Rainbow…); the generic "Injected" means nothing to anyone */}
          {connector && connector.id !== "injected" && connector.name !== "Injected" ? <div className="chip">{connector.name}</div> : null}
        </div>
        <div className="flex flex-col gap-3 pb-2">
          {onNames ? null : (
            <Btn block onClick={() => { onOpenChange(false); nav("/account") }}>
              <Art e="🗂️" size={24} /> Your names
            </Btn>
          )}
          {/* opened inside a Safe's wallet, the Safe is the wallet: nothing to switch to */}
          {connector?.type === "safe" ? null : (
            <Btn block tone="white" onClick={() => { disconnect(); onOpenChange(false); toast("Disconnected") }}>
              Disconnect
            </Btn>
          )}
        </div>
      </Sheet>
    )
  }

  if (pairing) {
    const wcConnector = connectors.find((c) => c.type === "walletConnect")
    return (
      <Sheet open={open} onOpenChange={(o) => { if (!o) closePairing(); onOpenChange(o) }} title={phone ? "Open Your Wallet" : "Scan to Connect"} art="📱">
        <WalletConnectView pairing={pairing} onRetry={() => wcConnector && void start(wcConnector)} />
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Connect a Wallet" art="👛" sub="To edit or extend names">
      {visible.length === 0 ? (
        <div className="rounded-inner bg-paper p-5 text-center">
          <Mascot size={96} mood="think" className="mx-auto" />
          <p className="t-h3 mt-2">No wallet found in this browser</p>
          <p className="t-small mt-1">Install a wallet extension, or open this page in your wallet app.</p>
        </div>
      ) : (
        <Rows className="!shadow-none !bg-paper">
          {visible.map((c) => (
            <Row
              key={c.uid}
              lead={c.icon ? <img src={c.icon} alt="" className="size-10 rounded-inner" /> : <Art e={c.type === "walletConnect" ? "📱" : "👛"} size={36} />}
              title={c.name}
              sub={c.type === "walletConnect" ? (phone ? "Open a wallet app" : "Scan with your phone") : c.type === "safe" ? "The Safe you opened this in" : "In this browser"}
              end={isPending ? <span className="t-small">…</span> : null}
              onClick={() => void start(c)}
            />
          ))}
        </Rows>
      )}
      <p className="t-small mt-4 px-1 pb-2">Your wallet asks you before it signs or sends anything.</p>
    </Sheet>
  )
}

export { WalletSheet }
