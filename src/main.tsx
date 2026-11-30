import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { WagmiProvider } from "wagmi"
import { Toaster } from "@/components/ui/sonner"
import { wagmiConfig } from "@/lib/wagmi"
import App from "./App"
import { MascotArt } from "@/kit/MascotArt"
import "./index.css"

const queryClient = new QueryClient()

// `?mascot-art` draws only the mascot, for making icons and launch art (scripts/icons.cjs)
const art = new URLSearchParams(window.location.search).get("mascot-art")

createRoot(document.getElementById("root")!).render(
  art !== null ? <MascotArt mood={art} /> :
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <App />
        <Toaster />
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>
)
