import { Avatar, Screen, TopBar } from "@/kit"
import { useName } from "../model"
import { Story } from "./Story"

/** /:name/history — everything that ever happened to the name, as a storybook of moments. */
export default function HistoryApp() {
  const m = useName()
  return (
    <Screen>
      <TopBar title="History" art="🕰️" sub={m.name} back={`/${m.name}`} />
      <div className="col">
        <Story
          name={m.name}
          recordsChainId={m.recordsChainId}
          explorer={m.explorer}
          title={`The Story of ${m.name}`}
          badge={<Avatar src={m.profile.data?.avatarUrl ?? undefined} name={m.name} size={40} ring />}
        />
      </div>
    </Screen>
  )
}
