import { ens_beautify, ens_normalize } from "@adraffy/ens-normalize"

/**
 * A .eth name as someone typed it, read the way ENS reads it (ENSIP-15).
 *
 * Normalizing can change what was typed and still be the same name: capitals, the Kelvin sign,
 * ligatures, circled letters, a decomposed accent, the emoji variation selector, and invisible
 * characters ENS ignores (a zero-width space, a soft hyphen). `changed` says when the name that would
 * be registered isn't the one on screen, so the page can say which name it really is.
 */
export type TypedName =
  | { ok: true; name: string; label: string; display: string; changed: boolean }
  | { ok: false; problem: string }

/** Read `typed` as a second-level .eth name ("alice" means alice.eth). Null when nothing is typed. */
export function readTypedName(typed: string): TypedName | null {
  const raw = typed.trim()
  if (!raw) return null
  const full = raw.includes(".") ? raw : `${raw}.eth`
  let name: string
  try {
    name = ens_normalize(full)
  } catch (e) {
    return { ok: false, problem: plainProblem(e) }
  }
  if (!name.endsWith(".eth") || name.split(".").length !== 2) return { ok: false, problem: "Only names like alice.eth can be registered here." }
  // capitals aside, does the name differ from what's on screen? (an emoji shown with its FE0F is the same)
  const display = ens_beautify(name)
  const seen = full.toLowerCase()
  return { ok: true, name, label: name.slice(0, -4), display, changed: name !== seen && display !== seen }
}

/**
 * The normalizer's reason, in plain words. Covers every reason ENSIP-15's reference normalizer gives
 * (the table in github.com/adraffy/ens-normalize.ts); anything else is passed on as it is.
 */
export function plainProblem(e: unknown): string {
  // `Invalid label "…": why`; quoted text is followed by U+200E, which is dropped here
  const why = ((e as Error)?.message ?? "").replace(/^Invalid label .*?: /, "").replace(/\u200E/g, "")
  let m: RegExpMatchArray | null
  if ((m = why.match(/^disallowed character: (?:("[^"]*") )?\{([0-9A-F]+)\}/i)))
    return m[1] === '" "' ? "Spaces can't be used in ENS names." : m[1] ? `${m[1]} can't be used in ENS names.` : `It has an invisible character (U+${m[2].padStart(4, "0")}) that can't be used in ENS names.`
  if ((m = why.match(/^illegal mixture: (\S+) \+ (?:(\S+) )?("[^"]*")/)))
    return m[2] ? `It mixes alphabets: ${m[3]} is ${m[2]}, the rest is ${m[1]}. Lookalike letters from another alphabet aren't allowed.` : `${m[3]} can't be used with ${m[1]} letters.`
  if ((m = why.match(/^whole-script confusable: (\S+)\/(\S+)/))) return `Every letter is ${m[1]} but looks ${m[2]}, so it could pass for a different name.`
  if (why.startsWith("underscore")) return "An underscore can only go at the very start."
  if (why.startsWith("invalid label extension")) return "Names can't have “--” as the 3rd and 4th characters."
  if (why.startsWith("empty label")) return "There's nothing between two dots."
  if (why.startsWith("illegal placement: leading combining mark")) return "A name can't start with an accent mark."
  if (why.startsWith("illegal placement: emoji + combining mark")) return "An accent mark can't follow an emoji."
  if ((m = why.match(/^illegal placement: (leading|trailing) (.+)$/))) return `A name can't ${m[1] === "leading" ? "start" : "end"} with ${article(m[2])}.`
  if ((m = why.match(/^illegal placement: (.+) \+ (.+)$/))) return `${cap(article(m[1]))} can't sit next to ${article(m[2])}.`
  if (why.startsWith("duplicate non-spacing marks")) return "The same accent mark is there twice in a row."
  if (why.startsWith("excessive non-spacing marks")) return "Too many accent marks in a row."
  return `ENS doesn't allow this name (${why || "not a valid name"}).`
}

const article = (thing: string) => `${/^[aeiou]/i.test(thing) ? "an" : "a"} ${thing}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
