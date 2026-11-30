/** Names this browser opened lately, newest first. Kept in localStorage; never sent anywhere. */
const KEY = "records.xyz:recent"
const MAX = 8

export function recentNames(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX) : []
  } catch {
    return []
  }
}

export function rememberName(name: string) {
  try {
    const next = [name, ...recentNames().filter((n) => n !== name)].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* private mode: nothing to remember */
  }
}

export function forgetRecent() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
