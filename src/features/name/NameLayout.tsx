import { useEffect } from "react"
import { Outlet, useParams } from "react-router-dom"
import { normalize } from "viem/ens"
import { Btn, Empty, Screen, TopBar } from "@/kit"
import { recentNames, rememberName } from "@/lib/recent"
import { award } from "@/game"
import { NameProvider } from "./model"

/** /:name and its mini apps: checks the name, then shares one model with every screen under it. */
export default function NameLayout() {
  const { name: raw = "" } = useParams()
  let name: string | null = null
  try {
    name = normalize(raw)
  } catch {
    name = null
  }
  useEffect(() => {
    if (name && /\./.test(name)) {
      rememberName(name)
      if (recentNames().length >= 3) award("explorer")
    }
  }, [name])

  if (!name || !/\./.test(name)) {
    return (
      <Screen>
        <TopBar title="Hmm, That's Not a Name" art="🧐" back="/" />
        <div className="col">
          <Empty art="🧐" title={`"${raw}" can't be an ENS name`} body="Check the spelling and the ending, like alice.eth." action={<Btn to="/">Go home</Btn>} />
        </div>
      </Screen>
    )
  }
  return (
    <NameProvider key={name} name={name}>
      <Outlet />
    </NameProvider>
  )
}
