import { createConfig, fallback, http } from "wagmi"
import { rpcUrls } from "@/lib/ens/clients"
import { arbitrum, base, mainnet, optimism } from "wagmi/chains"
import { injected, walletConnect } from "wagmi/connectors"

const env = import.meta.env as Record<string, string | undefined>
/** WalletConnect needs a project id whose allowlist includes this site; without one the option is not offered. */
const projectId = env.VITE_WALLETCONNECT_PROJECT_ID?.trim()
// the same RPC list the app's own reads use (override first, then several public ones), so receipts
// and the wallet's name lookups have a backup too
const rpc = (id: number) => fallback(rpcUrls(id).map((u) => http(u, { batch: true, retryCount: 1, timeout: 12_000 })), { rank: false })
export const wagmiConfig = createConfig({
  chains: [mainnet, base, optimism, arbitrum],
  // browser wallets via EIP-6963 discovery (wagmi default) plus WalletConnect when a project id is set
  connectors: [
    injected(),
    ...(projectId
      ? [
          walletConnect({
            projectId,
            showQrModal: true,
            metadata: { name: "records.xyz", description: "Your ENS names, made fun", url: "https://records.xyz", icons: ["https://records.xyz/icons/icon-512.png"] },
          }),
        ]
      : []),
  ],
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
