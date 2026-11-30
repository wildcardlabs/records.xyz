import { useEffect } from "react"
import { award, type StickerId } from "@/game"
import { daysUntil } from "@/lib/format"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { COIN_TYPE_DEFAULT } from "@/lib/records"
import type { NameModel } from "./model"

export type Quest = { id: StickerId; art: string; title: string; /** said once it is done */ doneTitle: string; /** said about someone else's name that hasn't done it */ missingTitle: string; done: boolean; to: string }

/**
 * A name's six quests: a picture, a bio, a link, a proven wallet, being someone's primary name and
 * being safe for a year. Each done quest is a star. Owners earn the matching sticker.
 */
export function useQuests(m: NameModel): { quests: Quest[]; stars: number; ready: boolean } {
  const p = m.profile.data
  const ready = !!p && !m.record.isLoading
  const days = m.renewInfo.data?.expiry ? daysUntil(m.renewInfo.data.expiry) : null
  const isPrimary = (p?.addresses ?? []).some((a) => a.evm && (a.coinType === 60 || a.coinType === COIN_TYPE_DEFAULT) && m.primaryFor(a.coinType, a.address) !== null)
  const quests: Quest[] = [
    { id: "picture", art: "🖼️", title: "Add a picture", doneTitle: "Has a picture", missingTitle: "No picture", done: !!p?.avatar, to: `/${m.name}/profile` },
    { id: "story", art: "✍️", title: "Write a bio", doneTitle: "Has a bio", missingTitle: "No bio", done: !!p?.description, to: `/${m.name}/profile` },
    { id: "linked", art: "🔗", title: "Add a link", doneTitle: "Has links", missingTitle: "No links", done: !!p && (p.socials.length > 0 || !!p.url), to: `/${m.name}/profile` },
    { id: "handshake", art: "🤝", title: "Prove a wallet", doneTitle: "Proven wallet", missingTitle: "No proven wallet", done: m.verified.length > 0, to: `/${m.name}/wallets` },
    { id: "primary", art: "⭐", title: "Be a primary name", doneTitle: "Primary name", missingTitle: "Not a primary name", done: isPrimary, to: `/primary?name=${encodeURIComponent(m.name)}` },
    ...(isEthSecondLevel(m.name) ? [{ id: "extender" as const, art: "🗓️", title: "Safe for a year", doneTitle: "Safe for a year", missingTitle: "Under a year left", done: days !== null && days >= 365, to: `/renew/${m.name}` }] : []),
  ]
  const stars = quests.filter((q) => q.done).length

  // owners collect the sticker for every quest their name has done
  const mine = m.isOwnerOrManager
  const key = quests.map((q) => (q.done ? 1 : 0)).join("")
  useEffect(() => {
    if (!mine || !ready) return
    for (const q of quests) if (q.done) award(q.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, ready, key])

  return { quests, stars, ready }
}
