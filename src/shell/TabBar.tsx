import { NavLink, useLocation } from "react-router-dom"
import { useConnection } from "wagmi"
import { Icon } from "@/kit"
import { sfx } from "@/game"
import { useShell } from "./context"

/**
 * The tab bar: Home · the big raised button in the middle (look up a name) · My Names.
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
      <button type="button" className="tab-main" onClick={() => { sfx.pop(); openSearch() }} aria-label="Look Up a Name">
        <Icon name="search" />
      </button>
      {isConnected ? (
        <NavLink to="/account" className="tab" aria-current={onYou ? "page" : undefined} onClick={() => sfx.pop()}>
          <Icon name="you" className="tab-ico" />
          <span>My Names</span>
        </NavLink>
      ) : (
        <button type="button" className="tab" onClick={openWallet}>
          <Icon name="wallet" className="tab-ico" />
          <span>Connect wallet</span>
        </button>
      )}
    </nav>
  )
}

export { TabBar }
