import { Btn, Empty, Screen, TopBar } from "@/kit"
import { useShell } from "@/shell/context"

/** The one "nothing here" screen: a bad address in the bar, or something that can't be an ENS name. */
export function Lost({ title, body }: { title: React.ReactNode; body: React.ReactNode }) {
  const { openSearch } = useShell()
  return (
    <Screen>
      <TopBar title="Lost?" art="🧭" />
      <div className="col">
        <Empty
          title={title}
          body={body}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Btn onClick={openSearch}>Look up a name</Btn>
              <Btn tone="white" to="/">Go home</Btn>
            </div>
          }
        />
      </div>
    </Screen>
  )
}

export default function NotFound() {
  return <Lost title="Nothing lives here" body="This page doesn't exist." />
}
