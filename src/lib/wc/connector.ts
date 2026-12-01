import { createConnector } from "wagmi"
import { type Address, type EIP1193Provider, numberToHex, UserRejectedRequestError } from "viem"
import * as wc from "./client"
import { WC_CHAINS } from "./config"
import { getPairing, setPairing } from "./pairing"

/** WalletConnect's own icon (blue circle), from its brand assets. */
const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><circle cx="200" cy="200" r="200" fill="#3396ff"/><path fill="#fff" d="m122.519 148.965c42.791-41.729 112.171-41.729 154.962 0l5.15 5.022c2.14 2.086 2.14 5.469 0 7.555l-17.617 17.18c-1.07 1.043-2.804 1.043-3.874 0l-7.087-6.911c-29.853-29.111-78.253-29.111-108.106 0l-7.59 7.401c-1.07 1.043-2.804 1.043-3.874 0l-17.617-17.18c-2.14-2.086-2.14-5.469 0-7.555zm191.397 35.529 15.679 15.29c2.14 2.086 2.14 5.469 0 7.555l-70.7 68.944c-2.139 2.087-5.608 2.087-7.748 0l-50.178-48.931c-.535-.522-1.402-.522-1.937 0l-50.178 48.931c-2.139 2.087-5.608 2.087-7.748 0l-70.7015-68.945c-2.1396-2.086-2.1396-5.469 0-7.555l15.6795-15.29c2.1396-2.086 5.6085-2.086 7.7481 0l50.1789 48.932c.535.522 1.402.522 1.937 0l50.177-48.932c2.139-2.087 5.608-2.087 7.748 0l50.179 48.932c.535.522 1.402.522 1.937 0l50.179-48.931c2.139-2.087 5.608-2.087 7.748 0z"/></svg>')}`

/**
 * Connected through WalletConnect last time, so a reload picks the session up again. Without it the
 * large WalletConnect client isn't loaded at all on page load.
 */
const REMEMBER = "records.xyz:walletconnect"
const remembered = () => {
  try {
    return localStorage.getItem(REMEMBER) === "1"
  } catch {
    return false
  }
}
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(REMEMBER, "1")
    else localStorage.removeItem(REMEMBER)
  } catch {
    // storage is unavailable (private mode): the session just isn't picked up after a reload
  }
}

const CHAIN_NAMES: Record<number, string> = { 1: "Ethereum", 8453: "Base", 10: "OP", 42161: "Arbitrum" }

/**
 * wagmi connector over our own WalletConnect client (./client) and pairing screen
 * (shell/WalletConnectView), so every hook in the app works with it as with a browser wallet.
 *
 * The session covers all four chains the wallet agreed to, so a chain switch is answered here with
 * no trip to the wallet (and no lost tap on a phone, see client.openWallet). Reads go to our own
 * nodes; only signing and sending go to the wallet.
 */
export function walletConnectLite() {
  let session: wc.Session | null = null
  let chainId = WC_CHAINS[0]
  let watching = false

  return createConnector<EIP1193Provider>((config) => {
    const adopt = (s: wc.Session, want?: number) => {
      session = s
      chainId = want && s.chains.includes(want) ? want : s.chains.includes(chainId) ? chainId : s.chains[0]
      remember(true)
      if (watching) return
      watching = true
      void wc.watchSession((next) => {
        if (!session) return
        if (!next) {
          session = null
          remember(false)
          config.emitter.emit("disconnect")
          return
        }
        const moved = next.address !== session.address
        session = next
        if (moved) config.emitter.emit("change", { accounts: [next.address] })
        if (!next.chains.includes(chainId)) {
          chainId = next.chains[0]
          config.emitter.emit("change", { chainId })
        }
      })
    }

    const switchTo = (id: number) => {
      if (!session) throw Object.assign(new Error("WalletConnect isn't connected. Connect again."), { code: 4900 })
      if (!session.chains.includes(id)) {
        const name = CHAIN_NAMES[id] ?? `chain ${id}`
        throw Object.assign(new Error(`${session.name} didn't connect ${name}. Disconnect, connect again and allow ${name}.`), { code: 4902 })
      }
      if (id !== chainId) {
        chainId = id
        config.emitter.emit("change", { chainId: id })
      }
    }

    const provider = {
      async request({ method, params }: { method: string; params?: unknown }) {
        if (method === "eth_chainId") return numberToHex(chainId)
        if (method === "eth_accounts" || method === "eth_requestAccounts") return session ? [session.address] : []
        if (method === "wallet_switchEthereumChain") {
          switchTo(Number((params as [{ chainId: string }])[0].chainId))
          return null
        }
        if (method === "wallet_getCapabilities") return wc.capabilities(chainId)
        if (method === "wallet_getCallsStatus") return wc.quietRequest(chainId, method, params)
        if (wc.WALLET_METHODS.includes(method)) return wc.walletRequest(chainId, method, params)
        if (method.startsWith("wallet_")) throw Object.assign(new Error(`${method} isn't available over WalletConnect.`), { code: 4200 })
        return wc.readRequest(chainId, method, params)
      },
      on() {},
      removeListener() {},
    } as unknown as EIP1193Provider

    return {
      id: "walletConnect",
      name: "WalletConnect",
      type: "walletConnect",
      icon: ICON,

      async setup() {
        // The page reloaded while a wallet app had the pairing open (Android does this to background
        // tabs): its approval can still arrive, and connects the page when it does.
        if (!wc.pairingPending()) return
        await wc.watchPending((s) => {
          if (session) return
          adopt(s)
          setPairing(null)
          config.emitter.emit("connect", { accounts: [s.address], chainId })
        })
      },

      async connect(params = {}) {
        let s: wc.Session | null
        if (params.isReconnecting) {
          s = await wc.resume()
          if (!s) throw new Error("No WalletConnect session")
        } else {
          setPairing({ uri: null, error: null })
          try {
            s = await wc.pair((uri) => getPairing() && setPairing({ uri, error: null }))
          } catch (err) {
            const e = err as { message?: string; code?: number }
            const message = e.code === 5000 || /reject/i.test(e.message ?? "") ? "You said no in your wallet." : (e.message ?? "Couldn't connect.")
            if (getPairing()) setPairing({ uri: null, error: message })
            throw err
          }
          // the pairing screen was closed first
          if (!s) throw new UserRejectedRequestError(new Error("Pairing closed"))
          setPairing(null)
          // while the wallet is still in front: can it batch? (asked once, kept for later)
          void wc.learnCapabilities().catch(() => {})
        }
        adopt(s, params.chainId)
        const accounts = params.withCapabilities ? [{ address: s.address, capabilities: {} }] : [s.address]
        return { accounts, chainId } as never
      },

      async disconnect() {
        session = null
        remember(false)
        await wc.endSession()
      },

      async getAccounts() {
        return session ? [session.address] : []
      },

      async getChainId() {
        return chainId
      },

      async getProvider() {
        return provider
      },

      async isAuthorized() {
        if (!remembered()) return false
        try {
          const s = await wc.resume()
          if (!s) remember(false)
          return !!s
        } catch {
          return false
        }
      },

      async switchChain({ chainId: id }) {
        switchTo(id)
        const chain = config.chains.find((c) => c.id === id)
        if (!chain) throw new Error(`Chain ${id} isn't set up`)
        return chain
      },

      onAccountsChanged(accounts) {
        if (accounts.length) config.emitter.emit("change", { accounts: accounts as Address[] })
        else this.onDisconnect()
      },
      onChainChanged(id) {
        config.emitter.emit("change", { chainId: Number(id) })
      },
      onDisconnect() {
        session = null
        remember(false)
        config.emitter.emit("disconnect")
      },
    }
  })
}

/** The person closed the pairing screen: stop waiting for the wallet. */
export function closePairing() {
  wc.stopPairing()
  setPairing(null)
}
