import { useEffect, useMemo, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { metaFor } from "../../api/_lib/meta"
import { useConnection } from "wagmi"
import { StickerPop } from "@/game/StickerPop"
import { award, setStickerOwner } from "@/game"
import { useMyNames } from "@/hooks/useMyNames"
import { onIndexerFallback } from "@/lib/ens/bigname"
import { toast } from "sonner"
import { ShellProvider } from "./context"
import { TabBar } from "./TabBar"
import { SearchSheet } from "./SearchSheet"
import { WalletSheet } from "./WalletSheet"
import { SettingsSheet } from "./SettingsSheet"
import { Splash } from "./Splash"
import { standalone } from "@/lib/install"
import { Crash } from "@/kit"

/** Every screen sits in here: the tab bar along the bottom and the search and wallet sheets on call. */
function AppShell() {
  const [search, setSearch] = useState(false)
  const [wallet, setWallet] = useState(false)
  const [settings, setSettings] = useState(false)
  const { pathname } = useLocation()
  const { address } = useConnection()
  const mine = useMyNames(address)
  const value = useMemo(() => ({ openSearch: () => setSearch(true), openWallet: () => setWallet(true), openSettings: () => setSettings(true) }), [])

  // the tab's title follows the page (the server gives the first page its title, api/page.ts)
  useEffect(() => {
    document.title = metaFor(pathname).title
  }, [pathname])

  // whose sticker book is open, and the stickers that come from just being here
  useEffect(() => {
    setStickerOwner(address)
    if (address) award("hello")
    // opened from the home screen: the only sign of an install iPhones give
    if (standalone()) award("home")
  }, [address])
  useEffect(() => {
    const names = mine.data?.names ?? []
    if (names.length >= 5) award("collector")
    if (names.some((n) => n.authority === "ens_v2")) award("upgraded")
  }, [mine.data])

  // when the main indexer is down and the backup answers, say so once: lists may be shorter than usual
  useEffect(() => {
    let told = false
    return onIndexerFallback(() => {
      if (told) return
      told = true
      toast("Some names or history may be missing", { description: "Our name service isn't answering right now.", duration: 7000 })
    })
  }, [])

  // a new screen starts at the top
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  // "/" opens search from anywhere, like most apps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <ShellProvider value={value}>
      {/* a screen that throws shows a note instead of a blank page; the tab bar stays */}
      <Crash resetKey={pathname}>
        <Outlet />
      </Crash>
      <TabBar />
      <SearchSheet open={search} onOpenChange={setSearch} />
      <WalletSheet open={wallet} onOpenChange={setWallet} />
      <SettingsSheet open={settings} onOpenChange={setSettings} />
      <StickerPop />
      <Splash />
    </ShellProvider>
  )
}

export { AppShell }
