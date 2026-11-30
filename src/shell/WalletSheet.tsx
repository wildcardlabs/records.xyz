import { useLocation, useNavigate } from "react-router-dom"
import { useConnect, useConnection, useDisconnect, useEnsAvatar, useEnsName } from "wagmi"
import { toast } from "sonner"
import { Addr, Art, Avatar, Btn, Mascot, Row, Rows, Sheet } from "@/kit"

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
  const visible = connectors.filter((c) => (c.id === "injected" ? discovered.length === 0 && hasProvider : true))

  if (isConnected && address) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title="Your Wallet" art="👛">
        <div className="flex flex-col items-center gap-3 pt-2 pb-4 text-center">
          <Avatar src={avatar.data ?? (primary.data ? undefined : null)} name={primary.data ?? null} seed={address} size={96} ring />
          <div className="t-title break-all">{primary.data ?? "No primary name"}</div>
          <Addr value={address} chars={6} className="text-[16px] text-soft" />
          {/* the wallet's own name (MetaMask, Rainbow…); the generic "Injected" means nothing to anyone */}
          {connector && connector.id !== "injected" && connector.name !== "Injected" ? <div className="chip">{connector.name}</div> : null}
        </div>
        <div className="flex flex-col gap-3 pb-2">
          {onNames ? null : (
            <Btn block onClick={() => { onOpenChange(false); nav("/account") }}>
              <Art e="🗂️" size={24} /> Your names
            </Btn>
          )}
          <Btn block tone="white" onClick={() => { disconnect(); onOpenChange(false); toast("Disconnected") }}>
            Disconnect
          </Btn>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Connect a Wallet" art="👛" sub="To edit your names, prove wallets and extend them">
      {visible.length === 0 ? (
        <div className="rounded-[22px] bg-paper p-5 text-center">
          <Mascot size={96} mood="think" className="mx-auto" />
          <p className="t-h3 mt-2">No wallet found in this browser</p>
          <p className="t-small mt-1">Install a wallet extension, or open this page in your wallet app's browser.</p>
        </div>
      ) : (
        <Rows className="!shadow-none ring-2 ring-sand">
          {visible.map((c) => (
            <Row
              key={c.uid}
              lead={c.icon ? <img src={c.icon} alt="" className="size-10 rounded-[12px]" /> : <Art e={c.type === "walletConnect" ? "📱" : "👛"} size={36} />}
              title={c.name}
              sub={c.type === "walletConnect" ? "Scan with your phone" : "In this browser"}
              end={isPending ? <span className="t-small">…</span> : null}
              onClick={() =>
                connectAsync({ connector: c })
                  .then(() => {
                    onOpenChange(false)
                    toast.success("Connected")
                  })
                  .catch((e: Error) => {
                    const msg = e.message?.split("\n")[0] ?? "connection failed"
                    toast.error(/rejected|denied/i.test(msg) ? "Request rejected in the wallet" : msg.slice(0, 140))
                  })
              }
            />
          ))}
        </Rows>
      )}
      <p className="t-small mt-4 px-1 pb-2">records.xyz can't move anything on its own. Your wallet asks you first, every time.</p>
    </Sheet>
  )
}

export { WalletSheet }
