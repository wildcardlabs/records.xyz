import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { WagmiProvider } from "wagmi"
import { Toaster } from "@/components/ui/sonner"
import { wagmiConfig } from "@/lib/wagmi"
import { keepAnswers } from "@/lib/persist"
import { setStickerOwner } from "@/game"
import { getConnection } from "wagmi/actions"
import App from "./App"
import { MascotArt } from "@/kit/MascotArt"
import "./index.css"
// listen for the browser's install offer from the start: it can arrive before any screen asks
import "@/lib/install"
// a page open from before a deploy reloads onto the new build when a screen's code is gone
import "@/lib/stale"
import { Crash } from "@/kit/Crash"

const queryClient = new QueryClient()
// last visit's answers for the home screen, shown at once and checked again (lib/persist)
keepAnswers(queryClient)
// the wallet from last time is known now (wagmi restores it from this device): open its sticker
// book before the first frame rather than the guest's and then switching
setStickerOwner(getConnection(wagmiConfig).address)

// `?mascot-art` draws only the mascot, for brand art (scripts/x-brand.mjs)
const art = new URLSearchParams(window.location.search).get("mascot-art")

createRoot(document.getElementById("root")!).render(
  art !== null ? <MascotArt mood={art} /> :
  <StrictMode>
    {/* last resort: should the shell itself throw, a note with Reload rather than a blank page */}
    <Crash>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <App />
          <Toaster />
        </QueryClientProvider>
      </WagmiProvider>
    </Crash>
  </StrictMode>
)
