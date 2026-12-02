/**
 * The records.xyz mark: an R built from four pieces (a triangle, the bowl, and two quarter
 * circles), in ink with a purple bowl, set slightly apart with softened corners. The app
 * (src/kit/Logo.tsx) and the share images (api/og.ts) both draw it from here.
 */

export const INK = "#2a2550"
export const PURPLE = "#5b5bd6"

/** on a 32 × 32 grid; each piece shrinks a little about its own centre to leave the gaps */
export const MARK_PARTS = [
  { d: "M0 0H16L0 16Z", fill: INK, cx: 8, cy: 8 },
  { d: "M16 0H24A8 8 0 0 1 24 16H16Z", fill: PURPLE, cx: 24, cy: 8 },
  { d: "M0 16V32A16 16 0 0 0 16 16Z", fill: INK, cx: 8, cy: 24 },
  { d: "M16 32H32A16 16 0 0 0 16 16Z", fill: INK, cx: 24, cy: 24 },
] as const
export const MARK_GAP = 0.9
export const MARK_SOFT = 1.6
export const MARK_VIEWBOX = "-1 -1 34 34"

export const partTransform = (cx: number, cy: number) => `translate(${cx} ${cy}) scale(${MARK_GAP}) translate(${-cx} ${-cy})`

/** the mark as a standalone SVG file */
export function markSvg(): string {
  const parts = MARK_PARTS.map(
    (p) => `<path d="${p.d}" fill="${p.fill}" stroke="${p.fill}" stroke-width="${MARK_SOFT}" stroke-linejoin="round" transform="${partTransform(p.cx, p.cy)}"/>`
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK_VIEWBOX}">${parts.join("")}</svg>`
}
