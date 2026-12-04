import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Tint } from "@/kit"
import { featuredAddressDefs, profileFromRecordSet, withLabel } from "@/lib/ens/profile"
import type { RecordSet } from "@/lib/ens/recordset"
import { type RecordDef, TEXT_SPECS, abiDef, addressDef, contenthashDef, decodeValue, defFromId, encodeValue, textDef, validateValue } from "@/lib/records"
import type { NameModel } from "../model"
import { imageSrc } from "./site"

/** The six steps of dressing up a name. Every record a name can carry lives in exactly one. */
export type StepId = "picture" | "about" | "links" | "pay" | "site" | "more"

export const STEPS: { id: StepId; art: string; tile: string; title: string; sub: string; tint: Tint }[] = [
  { id: "picture", art: "🖼️", tile: "Picture", title: "Pick a Picture", sub: "A face and a banner", tint: "rose" },
  { id: "about", art: "✍️", tile: "Bio", title: "Write Your Bio", sub: "Your name, a line about you", tint: "butter" },
  { id: "links", art: "🔗", tile: "Links", title: "Add Your Links", sub: "Where people can find you", tint: "ice" },
  { id: "pay", art: "🪙", tile: "Addresses", title: "Where to Pay You", sub: "An address for each chain", tint: "mint" },
  { id: "site", art: "🪐", tile: "Site", title: "Your Onchain Site", sub: "A site that opens at this name", tint: "aqua" },
  { id: "more", art: "🧰", tile: "Extras", title: "Extras", sub: "Custom keys, ABI and more", tint: "lilac" },
]
export const stepById = (id: string | null | undefined) => STEPS.find((s) => s.id === id)

const PICTURE_KEYS = new Set(["avatar", "header", "theme"])

/** which step a record is edited in */
export function stepOf(def: RecordDef): StepId {
  if (def.kind === "address") return "pay"
  if (def.kind === "contenthash") return "site"
  if (def.kind === "text") {
    const key = def.arg as string
    if (PICTURE_KEYS.has(key)) return "picture"
    const spec = TEXT_SPECS.find((s) => s.key === key)
    if (spec?.section === "profile") return "about"
    if (spec?.section === "links") return "links"
  }
  return "more"
}

/** records each step shows before anything is added */
function baseIds(step: StepId, recordsChainId: number): string[] {
  switch (step) {
    case "picture":
      return ["text:avatar", "text:header"]
    case "about":
      return ["text:name", "text:description", "text:location"]
    case "links":
      return ["text:url", "text:com.twitter", "text:com.github"]
    case "pay":
      return featuredAddressDefs(recordsChainId).map((d) => d.id)
    case "site":
      return [contenthashDef.id]
    case "more":
      return [abiDef(1).id]
  }
}

/** records a step can add with one tap */
export function addableIds(step: StepId): string[] {
  if (step === "about") return ["timezone", "keywords", "notice"].map((k) => `text:${k}`)
  if (step === "links") return ["email", "xyz.farcaster", "org.telegram", "com.discord", "com.linkedin", "com.reddit"].map((k) => `text:${k}`)
  return []
}

const norm = (v: string | undefined) => (!v || v === "0x" ? "" : v)
const editable = (def: RecordDef | null): def is RecordDef => !!def && def.kind !== "data" && def.kind !== "name"

/** keep the last value a query had while it refetches with a new key, so nothing flickers */
export function useLast<T>(v: T | undefined): T | undefined {
  const [last, setLast] = useState<T | undefined>(v)
  if (v !== undefined && v !== last) setLast(v)
  return v ?? last
}

/**
 * The form behind "Dress Up": one value per record, seeded from what is published and what is
 * already staged. Typing validates at once and stages the change a moment later with the same
 * validators and encoders the record editor always used, so the publish dock is always up to date.
 * Discarding a change in the dock puts the field back.
 */
export function useWardrobe(m: NameModel) {
  const set: RecordSet | undefined = useLast(m.profile.set)
  const current = useMemo(() => set?.values ?? {}, [set])
  const records = m.drafts.records
  const setRecord = m.drafts.setRecord
  const chainId = m.recordsChainId

  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [added, setAdded] = useState<string[]>([])
  /** fields the person has typed in: their text wins over what is published or staged */
  const touched = useRef(new Set<string>())
  /** ids this form staged, so a discard in the dock can be told apart */
  const mine = useRef(new Set<string>())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const latest = useRef({ values, current, records })
  useEffect(() => {
    latest.current = { values, current, records }
  })

  // seed from published + staged; a change discarded in the dock (or published) resets its field
  useEffect(() => {
    for (const id of mine.current) {
      if (!(id in records)) {
        mine.current.delete(id)
        touched.current.delete(id)
      }
    }
    setValues((prev) => {
      const next: Record<string, string> = {}
      for (const id of touched.current) if (id in prev) next[id] = prev[id]
      for (const [id, raw] of Object.entries({ ...current, ...records })) {
        if (touched.current.has(id)) continue
        const def = defFromId(id)
        if (!editable(def)) continue
        next[id] = decodeValue(def, raw)
      }
      return next
    })
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => touched.current.has(id))))
  }, [current, records])

  /** stage one field's text if it is valid; false when it is not */
  const stage = useCallback(
    (def: RecordDef, text: string): boolean => {
      const t = timers.current.get(def.id)
      if (t) clearTimeout(t)
      timers.current.delete(def.id)
      const trimmed = text.trim()
      const err = validateValue(def, trimmed)
      if (err) return false
      let encoded: string
      try {
        encoded = encodeValue(def, trimmed)
      } catch (e) {
        setErrors((x) => ({ ...x, [def.id]: (e as Error).message }))
        return false
      }
      const was = norm(latest.current.current[def.id])
      const same = def.kind === "text" ? encoded === was : norm(encoded).toLowerCase() === was.toLowerCase()
      if (same) {
        mine.current.delete(def.id)
        if (def.id in latest.current.records) setRecord(def.id, null)
      } else {
        mine.current.add(def.id)
        if (latest.current.records[def.id] !== encoded) setRecord(def.id, encoded)
      }
      return true
    },
    [setRecord]
  )

  const edit = useCallback(
    (def: RecordDef, text: string) => {
      touched.current.add(def.id)
      setValues((v) => ({ ...v, [def.id]: text }))
      const err = validateValue(def, text)
      setErrors((e) => {
        const next = { ...e }
        if (err) next[def.id] = err
        else delete next[def.id]
        return next
      })
      const t = timers.current.get(def.id)
      if (t) clearTimeout(t)
      timers.current.set(def.id, setTimeout(() => stage(def, text), 600))
    },
    [stage]
  )

  /** stage every pending field now; returns the first field that is still wrong, if any */
  const flush = useCallback(
    (ids?: string[]): RecordDef | null => {
      const pool = ids ?? [...touched.current]
      let bad: RecordDef | null = null
      for (const id of pool) {
        if (!touched.current.has(id)) continue
        const def = defFromId(id)
        if (!editable(def)) continue
        const text = latest.current.values[id] ?? ""
        const err = validateValue(def, text.trim())
        if (err) {
          setErrors((e) => ({ ...e, [id]: err }))
          bad ??= def
          continue
        }
        if (!stage(def, text)) bad ??= def
      }
      return bad
    },
    [stage]
  )

  // leaving the screen mid-word still keeps what was typed
  useEffect(() => {
    const pending = timers.current
    return () => {
      if (pending.size) flush([...pending.keys()])
    }
  }, [flush])

  const add = useCallback((id: string) => setAdded((a) => (a.includes(id) ? a : [...a, id])), [])

  /** the records a step shows: its base set, then anything published, staged or added there */
  const idsFor = useCallback(
    (step: StepId): RecordDef[] => {
      const out: RecordDef[] = []
      const seen = new Set<string>()
      const push = (id: string) => {
        if (seen.has(id)) return
        const def = defFromId(id)
        if (!editable(def) || stepOf(def) !== step || !m.mayEdit(def.id)) return
        if (def.id === "text:theme") return // the swatches edit it
        seen.add(id)
        out.push(withLabel(def, chainId))
      }
      baseIds(step, chainId).forEach(push)
      // a wallet with keys for single records sees those records wherever they belong
      if (m.limitedEdit) [...m.limitedEdit.textKeys.map((k) => textDef(k).id), ...m.limitedEdit.coins.map((c) => addressDef(c).id)].forEach(push)
      Object.keys(current).filter((id) => norm(current[id]) !== "").forEach(push)
      Object.keys(records).forEach(push)
      added.forEach(push)
      return out
    },
    [chainId, current, records, added, m]
  )

  /** staged changes per step, for the tile badges */
  const stagedPer = useMemo(() => {
    const out: Partial<Record<StepId, number>> = {}
    for (const id of Object.keys(records)) {
      const def = defFromId(id)
      if (!def || def.kind === "data") continue
      const s = stepOf(def)
      out[s] = (out[s] ?? 0) + 1
    }
    return out
  }, [records])

  /** what the profile will look like once published: published + staged + valid typed text */
  const preview = useMemo(() => {
    if (!set) return undefined
    const vals: Record<string, string> = { ...current, ...records }
    for (const [id, text] of Object.entries(values)) {
      if (!touched.current.has(id)) continue
      const def = defFromId(id)
      if (!editable(def) || validateValue(def, text.trim())) continue
      try {
        vals[id] = encodeValue(def, text.trim())
      } catch {
        /* keep the last good value */
      }
    }
    const p = profileFromRecordSet({ ...set, values: vals }, m.name, chainId)
    const pub = m.profile.data
    return {
      profile: p,
      avatarSrc: p.avatar && p.avatar === pub?.avatar ? pub.avatarUrl : imageSrc(p.avatar, m.name, "avatar", false),
      headerSrc: imageSrc(p.header, m.name, "header", p.header === pub?.header),
    }
  }, [set, current, records, values, m.name, m.profile.data, chainId])

  return { set, current, values, errors, edit, stage, flush, add, added, idsFor, stagedPer, preview, records, ready: !!set }
}

export type Wardrobe = ReturnType<typeof useWardrobe>

/** "text:com.github" → its def, for the one-tap add chips */
export const defOf = (id: string) => defFromId(id) ?? textDef(id)
