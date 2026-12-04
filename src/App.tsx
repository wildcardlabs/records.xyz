import { Suspense, lazy } from "react"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import { AppShell } from "@/shell/AppShell"
import { Loading } from "@/kit"
import Home from "@/features/home"
import NameRoute from "@/features/NameRoute"
import NameHub from "@/features/name/NameHub"
import NotFound from "@/features/NotFound"

// each mini app loads when first opened, so the first screen arrives fast on a phone
const AccountApp = lazy(() => import("@/features/account"))
const RenewApp = lazy(() => import("@/features/renew"))
const RegisterApp = lazy(() => import("@/features/register"))
const PrimaryApp = lazy(() => import("@/features/primary"))
const ContractNamesApp = lazy(() => import("@/features/contract"))
const StickerBook = lazy(() => import("@/features/stickers"))
const ProfileApp = lazy(() => import("@/features/name/profile"))
const WalletsApp = lazy(() => import("@/features/name/wallets"))
const HistoryApp = lazy(() => import("@/features/name/history"))
const AccessApp = lazy(() => import("@/features/name/access"))
const SharedApp = lazy(() => import("@/features/name/access/shared"))
const RedirectApp = lazy(() => import("@/features/name/redirect"))
const UpgradeApp = lazy(() => import("@/features/name/upgrade"))


const L = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

/**
 * Every screen is a mini app under one shell. Names live at /alice.eth with their apps under it
 * (/alice.eth/profile, /wallets, /history, /access, /shared); wallets at /0x… and /account.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="account" element={L(<AccountApp />)} />
          <Route path="names" element={L(<AccountApp />)} />
          <Route path="renew" element={L(<RenewApp />)} />
          <Route path="renew/:name" element={L(<RenewApp />)} />
          <Route path="register" element={L(<RegisterApp />)} />
          <Route path="register/:name" element={L(<RegisterApp />)} />
          <Route path="primary" element={L(<PrimaryApp />)} />
          <Route path="contract-names" element={L(<ContractNamesApp />)} />
          <Route path="stickers" element={L(<StickerBook />)} />
          <Route path=":name" element={<NameRoute />}>
            <Route index element={<NameHub />} />
            <Route path="profile" element={L(<ProfileApp />)} />
            <Route path="wallets" element={L(<WalletsApp />)} />
            <Route path="history" element={L(<HistoryApp />)} />
            <Route path="access" element={L(<AccessApp />)} />
            <Route path="shared" element={L(<SharedApp />)} />
            <Route path="redirect" element={L(<RedirectApp />)} />
            <Route path="upgrade" element={L(<UpgradeApp />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
