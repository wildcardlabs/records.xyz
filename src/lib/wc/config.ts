/**
 * The WalletConnect project. Its id is public: it ships in every page. Its dashboard (Reown Cloud)
 * limits it to the domains listed there, so each domain this app runs on must be on that list.
 * VITE_WALLETCONNECT_PROJECT_ID overrides it; set it to "off" to hide WalletConnect.
 */
const env = (import.meta.env as Record<string, string | undefined>).VITE_WALLETCONNECT_PROJECT_ID?.trim()
export const WC_PROJECT_ID = env || "b061167ac236cfb75407f60bf4f2f927"
export const WALLETCONNECT = WC_PROJECT_ID !== "off"
/** The chains the session asks for, in this app's order (the first is where a new session starts). */
export const WC_CHAINS = [1, 8453, 10, 42161]
