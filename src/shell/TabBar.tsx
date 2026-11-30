import { NavLink, useLocation } from "react-router-dom"
import { useConnection } from "wagmi"
import { Icon, SearchEnsIcon } from "@/kit"
import { sfx } from "@/game"
import { useShell } from "./context"

/**
 * Bazoo's tab bar: Home · the big raised button in the middle (look up a name) · You.
 * Solid glyphs in grey, the open tab in indigo. Full width on phones, a floating pill on wide screens.
 */
function TabBar() {
  const { openSearch, openWallet } = useShell()
  const { isConnected } = useConnection()
  const { pathname } = useLocation()
  const onYou = pathname === "/account" || pathname === "/names" || pathname === "/stickers" || /^\/0x[0-9a-fA-F]{40}$/.test(pathname)
  return (
    <nav className="tabbar" aria-label="Main">
      <NavLink to="/" end className="tab" onClick={() => sfx.pop()}>
        <Icon name="house" className="tab-ico" />
        <span>Home</span>
      </NavLink>
      <button type="button" className="tab-main" onClick={() => { sfx.pop(); openSearch() }} aria-label="Look up an ENS name">
        <SearchEnsIcon className="text-[36px]" />
      </button>
      {isConnected ? (
        <NavLink to="/account" className="tab" aria-current={onYou ? "page" : undefined} onClick={() => sfx.pop()}>
          <Icon name="you" className="tab-ico" />
          <span>You</span>
        </NavLink>
      ) : (
        <button type="button" className="tab" onClick={openWallet}>
          <Icon name="wallet" className="tab-ico" />
          <span>Connect</span>
        </button>
      )}
    </nav>
  )
}

export { TabBar }
