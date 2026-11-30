import { Empty, Screen, TopBar } from "@/kit"

/** Placeholder: this mini app is being built. */
export default function Placeholder() {
  return (
    <Screen>
      <TopBar title="Who can edit" art="🔑" />
      <div className="col">
        <Empty art="🔑" title="Coming soon" />
      </div>
    </Screen>
  )
}
