import { createConfig, fallback, http } from "wagmi"
import { rpcUrls } from "@/lib/ens/clients"
import { arbitrum, base, mainnet, optimism } from "wagmi/chains"
import { injected } from "wagmi/connectors"
import { WALLETCONNECT } from "@/lib/wc/config"
import { walletConnectLite } from "@/lib/wc/connector"
import { framed, safeApp } from "@/lib/safe"

// the same RPC list the app's own reads use (override first, then several public ones), so receipts
// and the wallet's name lookups have a backup too
const rpc = (id: number) => fallback(rpcUrls(id).map((u) => http(u, { batch: true, retryCount: 1, timeout: 12_000 })), { rank: false })
export const wagmiConfig = createConfig({
  chains: [mainnet, base, optimism, arbitrum],
  // browser wallets via EIP-6963 discovery (wagmi default), plus WalletConnect through our own
  // client and screens (lib/wc), built for phones: see lib/wc/client.ts. In a frame, the Safe
  // connector goes first, so a wallet hosting records.xyz as a Safe App is connected on load (lib/safe)
  connectors: [...(framed ? [safeApp()] : []), injected(), ...(WALLETCONNECT ? [walletConnectLite()] : [])],
  transports: {
    [mainnet.id]: rpc(mainnet.id),
    [base.id]: rpc(base.id),
    [optimism.id]: rpc(optimism.id),
    [arbitrum.id]: rpc(arbitrum.id),
  },
})

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig
  }
}

export type SupportedChainId = (typeof wagmiConfig)["chains"][number]["id"]
/** Narrow a runtime chain id to the ids wagmi is configured with. */
export const asChainId = (id: number) => id as SupportedChainId
