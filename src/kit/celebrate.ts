/**
 * Confetti from a point (an element or the middle of the screen): little 3D pictures that fly out
 * and fade. Call it when something good lands onchain.
 */
const PIECES = ["🎉", "✨", "⭐", "🎈", "🌟"]
const code = (e: string) => [...e.replace(/️/g, "")].map((c) => c.codePointAt(0)!.toString(16)).join("-")

export function celebrate(from?: Element | null, count = 18, pieces: string[] = PIECES) {
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
  const r = from?.getBoundingClientRect()
  const x = r ? r.left + r.width / 2 : window.innerWidth / 2
  const y = r ? r.top + r.height / 2 : window.innerHeight / 2.4
  for (let i = 0; i < count; i++) {
    const img = document.createElement("img")
    img.src = `/art/${code(pieces[i % pieces.length])}.webp`
    img.alt = ""
    img.className = "burst"
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const d = 90 + Math.random() * 120
    const s = 22 + Math.random() * 26
    img.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 40}px;--r:${(Math.random() - 0.5) * 540}deg;animation-delay:${Math.random() * 80}ms`
    document.body.appendChild(img)
    setTimeout(() => img.remove(), 1100)
  }
}
