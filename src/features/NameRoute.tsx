import { useParams } from "react-router-dom"
import { useEffect } from "react"
import { getAddress, isAddress } from "viem"
import { award } from "@/game"
import AccountApp from "./account"
import NameLayout from "./name/NameLayout"

/** `/alice.eth/...` is a name and its mini apps; `/0x…` is that wallet's names. */
export default function NameRoute() {
  const { name = "" } = useParams()
  const isWallet = isAddress(name, { strict: false })
  useEffect(() => {
    if (isWallet) award("spotter")
  }, [isWallet])
  if (isWallet) return <AccountApp address={getAddress(name)} />
  return <NameLayout />
}
