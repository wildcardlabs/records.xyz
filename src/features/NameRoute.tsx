import { useParams } from "react-router-dom"
import { getAddress, isAddress } from "viem"
import AccountApp from "./account"
import NameLayout from "./name/NameLayout"

/** `/alice.eth/...` is a name and its mini apps; `/0x…` is that wallet's names. */
export default function NameRoute() {
  const { name = "" } = useParams()
  if (isAddress(name, { strict: false })) return <AccountApp address={getAddress(name)} />
  return <NameLayout />
}
