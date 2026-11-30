import { useParams } from "react-router-dom"
import { Suspense, lazy, useEffect } from "react"
import { getAddress, isAddress } from "viem"
import { award } from "@/game"
import NameLayout from "./name/NameLayout"
import { Loading } from "@/kit"

const AccountApp = lazy(() => import("./account"))

/** `/alice.eth/...` is a name and its mini apps; `/0x…` is that wallet's names. */
export default function NameRoute() {
  const { name = "" } = useParams()
  const isWallet = isAddress(name, { strict: false })
  useEffect(() => {
    if (isWallet) award("spotter")
  }, [isWallet])
  if (isWallet)
    return (
      <Suspense fallback={<Loading />}>
        <AccountApp address={getAddress(name)} />
      </Suspense>
    )
  return <NameLayout />
}
