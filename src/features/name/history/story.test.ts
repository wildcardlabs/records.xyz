import { describe, expect, test } from "vitest"
import type { HistoryAction } from "@/lib/ens/actions"
import { chapters, kindOf, line, pieces, reverseLabel, whenFull } from "./story"

const act = (text: string, at = 1_795_051_247, groups: HistoryAction["groups"] = ["name"]): HistoryAction => ({ id: `${at}:${text}`, at, tx: "0x1", groups, names: ["alice.eth"], text, events: [] })

describe("kindOf", () => {
  test.each([
    ["registered until 2026-10-16 · updated ethereum address", "registered", "🎉"],
    ["upgraded to ENSv2 · profile copied: content hash", "upgraded", "🌟"],
    ["reserved on ENSv2", "reserved", "🎟️"],
    ["extended until 2027-01-01", "extended", "🗓️"],
    ["released · new owner 0xda02…b7f6", "released", "🎈"],
    ["new owner 0x9530…42e5 · resolver set to 0x4976…ba41", "owner", "🎁"],
    ["resolver set to 0x231b…8e63", "resolver", "⚙️"],
    ["started using alice.eth's profile", "shared", "🧩"],
    ["stopped using a shared profile", "shared", "🧩"],
    ["added wallet 0x0000…a11c", "wallet-added", "🤝"],
    ["added 3 wallets", "wallet-added", "🤝"],
    ["removed wallet 0x0000…a11c", "wallet-removed", "👋"],
    ["updated proven wallets", "wallets", "🤝"],
    ["primary name changed", "primary", "⭐"],
    ["set as primary name for 0x0000…a11c", "primary", "⭐"],
    ["allowed 0x0000…a11c to edit avatar", "access", "🔑"],
    ["removed 0x0000…a11c's access", "access", "🔑"],
    ["took back 0x0000…a11c's key to text records", "access", "🔑"],
    ["let 0xe946…ab53 manage all the owner's names", "access", "🔑"],
    ["stopped 0x014d…684d managing the owner's names", "access", "🔑"],
    ["updated avatar", "picture", "🖼️"],
    ["updated content hash", "website", "🌐"],
    ["updated scroll address, linea address and 3 more", "profile", "✏️"],
    ["cleared avatar", "cleared", "🧽"],
  ])("%s", (text, kind, art) => {
    const k = kindOf(act(text))
    expect(k.kind).toBe(kind)
    expect(k.art).toBe(art)
  })
})

test("line spells dates out and starts with a capital", () => {
  expect(line("extended until 2027-01-01")).toBe("Extended until Jan 1, 2027")
  expect(line("registered until 2026-10-16")).toBe("Registered until Oct 16, 2026")
  expect(line("updated scroll address, linea address and pgp")).toBe("Updated Scroll address, Linea address and PGP")
  expect(line("updated content hash")).toBe("Updated site")
  expect(line("updated avatar, x and description")).toBe("Updated picture, X and bio")
  expect(line("resolver set to 0x231b…8e63")).toBe("Records contract set to 0x231b…8e63")
  expect(line("started using base.eth's profile")).toBe("Started using base.eth's profile")
  expect(pieces("registered until 2026-10-16 · updated ethereum address")).toEqual(["registered until 2026-10-16", "updated ethereum address"])
})

test("whenFull is UTC", () => {
  expect(whenFull(0)).toBe("Jan 1, 1970 · 00:00 UTC")
})

test("chapters group by month and mark new years", () => {
  const jan2027 = Date.UTC(2027, 0, 5) / 1000
  const dec2026a = Date.UTC(2026, 11, 20) / 1000
  const dec2026b = Date.UTC(2026, 11, 2) / 1000
  const nov2026 = Date.UTC(2026, 10, 30) / 1000
  const cs = chapters([act("a", jan2027), act("b", dec2026a), act("c", dec2026b), act("d", nov2026)])
  expect(cs.map((c) => [c.month, c.year, c.newYear, c.actions.length])).toEqual([
    ["January", 2027, true, 1],
    ["December", 2026, true, 2],
    ["November", 2026, false, 1],
  ])
})

test("reverseLabel names the wallet's own reverse node", () => {
  const hash = `0x${"ab".repeat(32)}`
  expect(reverseLabel(`[${"ab".repeat(32)}].addr.reverse`, { hash, label: "0x0000…a11c" })).toBe("0x0000…a11c")
  expect(reverseLabel(`[${"cd".repeat(32)}].addr.reverse`, { hash, label: "0x0000…a11c" })).toBe("another wallet")
})
