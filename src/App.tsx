import { BrowserRouter, Route, Routes } from "react-router-dom"
import { AppShell } from "@/shell/AppShell"
import Home from "@/features/home"
import AccountApp from "@/features/account"
import RenewApp from "@/features/renew"
import PrimaryApp from "@/features/primary"
import ContractNamesApp from "@/features/contract"
import NameRoute from "@/features/NameRoute"
import NameHub from "@/features/name/NameHub"
import ProfileApp from "@/features/name/profile"
import WalletsApp from "@/features/name/wallets"
import HistoryApp from "@/features/name/history"
import AccessApp from "@/features/name/access"
import SharedApp from "@/features/name/access/shared"
import NotFound from "@/features/NotFound"
import StickerBook from "@/features/stickers"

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
          <Route path="account" element={<AccountApp />} />
          <Route path="names" element={<AccountApp />} />
          <Route path="renew" element={<RenewApp />} />
          <Route path="renew/:name" element={<RenewApp />} />
          <Route path="primary" element={<PrimaryApp />} />
          <Route path="contract-names" element={<ContractNamesApp />} />
          <Route path="stickers" element={<StickerBook />} />
          <Route path=":name" element={<NameRoute />}>
            <Route index element={<NameHub />} />
            <Route path="profile" element={<ProfileApp />} />
            <Route path="wallets" element={<WalletsApp />} />
            <Route path="history" element={<HistoryApp />} />
            <Route path="access" element={<AccessApp />} />
            <Route path="shared" element={<SharedApp />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
