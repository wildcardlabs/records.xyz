import { Btn, Empty, Screen, TopBar } from "@/kit"

export default function NotFound() {
  return (
    <Screen>
      <TopBar title="Lost?" art="🧭" back="/" />
      <div className="col">
        <Empty art="🧭" title="Nothing lives here" body="This page doesn't exist. Try looking up a name instead." action={<Btn to="/">Go home</Btn>} />
      </div>
    </Screen>
  )
}
