import type { Address } from "viem"
import { Empty, Screen, TopBar } from "@/kit"

/** Placeholder: this mini app is being built. `address` is set on /0x… pages. */
export default function AccountApp({ address }: { address?: Address }) {
  return (
    <Screen>
      <TopBar title="Your names" art="🗂️" sub={address} />
      <div className="col">
        <Empty art="🗂️" title="Coming soon" />
      </div>
    </Screen>
  )
}
