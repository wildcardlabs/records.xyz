import { celebrate } from "@/kit"
import { sfx } from "./sfx"

export { sfx, isMuted, setMuted, onMuted } from "./sfx"
export { STICKERS, award, hasSticker, earned, stickerById, setStickerOwner, onStickers } from "./stickers"
export type { Sticker, StickerId } from "./stickers"
export { useStickers } from "./useStickers"

/** Confetti from an element plus a happy chime: call it whenever something good lands. */
export function cheer(from?: Element | null) {
  sfx.yay()
  celebrate(from)
}
