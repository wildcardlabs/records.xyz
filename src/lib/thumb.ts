import { useEffect, useState } from "react"

/**
 * A small copy of your own avatar, kept on this device, so a reload draws it in the first frame
 * instead of an empty circle while the picture downloads again (avatar hosts often don't let the
 * browser cache it). The real picture still loads on top. Only the connected wallet's primary
 * name's picture is kept, about 10 KB. Hosts that don't allow reading the picture are skipped.
 */
const STORE = "records.xyz:avatar-thumb"
const SIZE = 192 // covers the 84 px hero at 2x

type Thumb = { name: string; src: string; data: string }

const readThumb = (): Thumb | null => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "null") as Thumb | null
  } catch {
    return null
  }
}

async function makeThumb(src: string): Promise<string | null> {
  try {
    const res = await fetch(src, { mode: "cors", referrerPolicy: "no-referrer" })
    if (!res.ok) return null
    const bitmap = await createImageBitmap(await res.blob())
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = SIZE
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    // cover: the middle square, like object-cover
    const s = Math.min(bitmap.width, bitmap.height)
    ctx.drawImage(bitmap, (bitmap.width - s) / 2, (bitmap.height - s) / 2, s, s, 0, 0, SIZE, SIZE)
    return canvas.toDataURL("image/webp", 0.82)
  } catch {
    return null
  }
}

/** the kept picture for `name` (once known), refreshed whenever its avatar url changes */
export function useAvatarThumb(name: string | null | undefined, src: string | null | undefined): string | undefined {
  const [thumb, setThumb] = useState(readThumb)
  useEffect(() => {
    if (!name || !src || (thumb?.name === name && thumb.src === src)) return
    let live = true
    void makeThumb(src).then((data) => {
      if (!live || !data) return
      const next = { name, src, data }
      try {
        localStorage.setItem(STORE, JSON.stringify(next))
      } catch {
        /* full: just no kept picture */
      }
      setThumb(next)
    })
    return () => {
      live = false
    }
  }, [name, src, thumb])
  return name && thumb?.name === name ? thumb.data : undefined
}
