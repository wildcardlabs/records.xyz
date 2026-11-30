import { cn } from "cn"
import { Art, Avatar, type ChipTone } from "@/kit"
import type { AccountKind } from "@/hooks/useRecord"
import { ACCOUNT_CHAINS, chainById } from "@/lib/ens/chains"
import type { WalletRow } from "../model"

/** How each chain a wallet can live on looks here: a friendly name and a 3D picture. */
const CHAIN_LOOK: Record<number, { title: string; art: string }> = {
  1: { title: "Ethereum", art: "💎" },
  8453: { title: "Base", art: "🔵" },
  10: { title: "Optimism", art: "🔴" },
  42161: { title: "Arbitrum", art: "🔷" },
}

export const chainLook = (chainId: number) =>
  CHAIN_LOOK[chainId] ?? { title: chainById(chainId)?.label ?? `Chain ${chainId}`, art: "🌐" }

export const chainExplorer = (chainId: number) => chainById(chainId)?.explorer ?? ACCOUNT_CHAINS[0].explorer

/** "Mar 4, 2027" */
export function niceDate(unixSeconds: bigint | number): string {
  const d = new Date(Number(unixSeconds) * 1000)
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"
}

/** "in 120 days", "tomorrow", "today", "3 days ago" */
export function inDays(days: number): string {
  if (days === 0) return "today"
  if (days === 1) return "tomorrow"
  if (days > 1) return `in ${days.toLocaleString()} days`
  return days === -1 ? "yesterday" : `${(-days).toLocaleString()} days ago`
}

export const KIND: Record<AccountKind, { art: string; title: string; hint: string }> = {
  eoa: { art: "👛", title: "Wallet", hint: "A regular wallet" },
  contract: { art: "🤖", title: "Smart account", hint: "A wallet that is a contract" },
  "7702": { art: "✨", title: "Upgraded wallet", hint: "A regular wallet with smart account features" },
}

export type Status = WalletRow["status"]

/** Every status a wallet on the record can have: its picture, chip and one plain line. */
export const STATUS: Record<Status, { art: string; chip: string; tone: ChipTone; line: string }> = {
  verified: { art: "✅", chip: "Proven", tone: "ok", line: "It signed for this name." },
  expiring: { art: "⏰", chip: "Ends soon", tone: "wait", line: "Proven. Its signature ends within 30 days." },
  expired: { art: "⌛", chip: "Ended", tone: "err", line: "Its signature ended. It can sign again." },
  invalid: { art: "❌", chip: "Doesn't match", tone: "err", line: "Its signature doesn't match this wallet, name or chain." },
  unverified: { art: "❔", chip: "Not signed", tone: "plain", line: "On the list, but it didn't sign." },
  "other-name": { art: "🧩", chip: "Other name", tone: "wait", line: "It signed for another name that shares this profile." },
  draft: { art: "✍️", chip: "Not published", tone: "info", line: "Signed. Everyone sees it after the owner publishes." },
  removing: { art: "🗑️", chip: "Removing", tone: "err", line: "Removed when the owner publishes." },
}

/** Why a signature isn't valid, in plain words (the checker's reasons are code-facing). */
export const INVALID_WHY: Record<string, string> = {
  "proof record is malformed": "The proof can't be read.",
  "expiry is zero": "It has no end date.",
  "signature is empty": "The signature is empty.",
  "expiry is more than two years ahead": "It lasts more than 2 years.",
}

/** The order the legend shows statuses in. */
export const LEGEND: Status[] = ["verified", "expiring", "expired", "invalid", "other-name", "unverified", "draft", "removing"]

/** A wallet's round face (a gradient picked from its address) with its status picture pinned on. */
export function WalletFace({ account, status, size = 48, className }: { account: string; status?: Status; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-grid shrink-0", className)} style={{ width: size, height: size }}>
      <Avatar seed={account} size={size} className="ring-[3px] ring-white" />
      <span className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-white p-[2px] shadow-[0_1px_3px_rgba(42,37,80,.18)]">
        <Art e={status ? STATUS[status].art : "👛"} size={Math.round(size * 0.4)} />
      </span>
    </span>
  )
}

/** A small round chain picture. */
export function ChainArt({ chainId, size = 22, className }: { chainId: number; size?: number; className?: string }) {
  return <Art e={chainLook(chainId).art} size={size} className={className} label={chainLook(chainId).title} />
}
