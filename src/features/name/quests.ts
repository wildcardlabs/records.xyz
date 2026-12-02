import { useEffect } from "react"
import { award, type StickerId } from "@/game"
import { daysUntil } from "@/lib/format"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { COIN_TYPE_DEFAULT } from "@/lib/records"
import type { NameModel } from "./model"

export type Quest = { id: StickerId; art: string; title: string; /** said once it is done */ doneTitle: string; /** said about someone else's name that hasn't done it */ missingTitle: string; done: boolean; to: string }

const SMALL = new Set(["a", "an", "as", "the", "for", "of", "to", "by", "on", "in", "and", "or"])

/** A quest title as a hero title: "Write a bio" → "Write a Bio". */
export const questHeadline = (title: string) => title.split(" ").map((w, i) => (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(" ")

/**
 * A name's quests: a picture, a bio, a link, a proven wallet (where the name can hold one), being
 * someone's primary name and being safe for a year (.eth names). Each done quest is a star. Owners earn the matching sticker.
 */
export function useQuests(m: NameModel): { quests: Quest[]; stars: number; ready: boolean } {
  const p = m.profile.data
  // every quest knows its answer: no quest flips from missing to done just after showing
  const ready = !!p && !m.record.isLoading && !m.primaryLoading
  const days = m.renewInfo.data?.expiry ? daysUntil(m.renewInfo.data.expiry) : null
  const isPrimary = (p?.addresses ?? []).some((a) => a.evm && (a.coinType === 60 || a.coinType === COIN_TYPE_DEFAULT) && m.primaryFor(a.coinType, a.address) !== null)
  const quests: Quest[] = [
    { id: "picture", art: "🖼️", title: "Add a picture", doneTitle: "Has a picture", missingTitle: "No picture", done: !!p?.avatar, to: `/${m.name}/profile` },
    { id: "story", art: "✍️", title: "Write a bio", doneTitle: "Has a bio", missingTitle: "No bio", done: !!p?.description, to: `/${m.name}/profile` },
    { id: "linked", art: "🔗", title: "Add a link", doneTitle: "Has links", missingTitle: "No links", done: !!p && (p.socials.length > 0 || !!p.url), to: `/${m.name}/profile` },
    // only where the name can hold proofs (not a Basename, nor a resolver without data records)
    ...(m.canAddAccount ? [{ id: "handshake" as const, art: "🤝", title: "Prove a wallet", doneTitle: "Has a proven wallet", missingTitle: "No proven wallet", done: m.verified.length > 0, to: `/${m.name}/wallets` }] : []),
    { id: "primary", art: "⭐", title: "Set as primary", doneTitle: "Is a primary name", missingTitle: "Not a primary name", done: isPrimary, to: `/primary?name=${encodeURIComponent(m.name)}` },
    ...(isEthSecondLevel(m.name) ? [{ id: "extender" as const, art: "🗓️", title: "Extend for a year", doneTitle: "Safe for a year", missingTitle: "Under a year left", done: days !== null && days >= 365, to: `/renew/${m.name}` }] : []),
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
