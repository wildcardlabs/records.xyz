import type { Address } from "viem"
import { useConnection, useEnsName } from "wagmi"
import { Link } from "react-router-dom"
import { cn } from "cn"
import { Avatar, Skel } from "@/kit"
import { sameAddr, shortAddr, shortName } from "@/lib/format"
import type { NameModel } from "./model"

/**
 * Who holds the name: its owner, and its manager when that's another wallet. Each shows its primary
 * name (else its short address) and opens that wallet's page, so "who owns this?" is one tap.
 */
export function Holders({ m, className }: { m: NameModel; className?: string }) {
  if (m.owner.isLoading) return <Skel className={cn("h-9 w-44 !rounded-full", className)} />
  if (!m.ownerAddr) return null
  return (
    <div className={cn("flex flex-wrap justify-center gap-2", className)}>
      <Holder role="Owner" address={m.ownerAddr} />
      {m.managerAddr ? <Holder role="Manager" address={m.managerAddr} /> : null}
    </div>
  )
}

function Holder({ role, address }: { role: string; address: Address }) {
  const { address: me } = useConnection()
  const ens = useEnsName({ address, chainId: 1, query: { staleTime: 5 * 60_000 } })
  const label = sameAddr(address, me) ? "You" : ens.data ? shortName(ens.data, 22) : shortAddr(address, 4)
  return (
    <Link to={`/${ens.data ?? address}`} className="chip press !gap-1.5 !bg-paper !py-1 !pl-1.5" title={address}>
      <Avatar name={ens.data ?? null} seed={address} size={24} />
      <span className="text-soft">{role}</span>
      <span className="font-semibold text-ink">{label}</span>
    </Link>
  )
}
