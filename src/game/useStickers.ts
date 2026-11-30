import { useEffect, useState } from "react"
import { earned, onStickers } from "./stickers"

/** The open sticker book, re-rendering when a sticker is added. */
export function useStickers() {
  const [book, setBook] = useState(earned)
  useEffect(() => onStickers(() => setBook(earned())), [])
  return book
}
