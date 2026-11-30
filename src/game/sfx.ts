/**
 * Tiny synthesized sounds (Web Audio, no files): a pop, a happy chime and a sticker fanfare.
 * Muted with setMuted(true); the choice is remembered in this browser.
 */
const KEY = "records.xyz:muted"
let ctx: AudioContext | null = null
let muted = (() => {
  try {
    return localStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
})()
const listeners = new Set<(m: boolean) => void>()

export const isMuted = () => muted
export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(KEY, m ? "1" : "0")
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f(m))
}
export function onMuted(f: (m: boolean) => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}

function ac(): AudioContext | null {
  if (muted || typeof window === "undefined") return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx ??= new AC()
  if (ctx.state === "suspended") void ctx.resume()
  return ctx
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", gain = 0.18, slideTo?: number) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + at
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export const sfx = {
  /** a soft bubble pop: taps that matter */
  pop: () => tone(520, 0, 0.12, "sine", 0.14, 880),
  /** two rising notes: something worked */
  yay: () => {
    tone(660, 0, 0.16, "triangle", 0.16)
    tone(990, 0.09, 0.22, "triangle", 0.16)
  },
  /** a little fanfare: a new sticker */
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.45 : 0.16, "triangle", 0.15)),
  /** a gentle low boop: something went wrong */
  oops: () => tone(300, 0, 0.22, "sine", 0.14, 200),
}
