import { useEffect, useState } from "react"
import { isMuted, onMuted, setMuted } from "./sfx"

export function useMute() {
  const [m, setM] = useState(isMuted)
  useEffect(() => onMuted(setM), [])
  return [m, setMuted] as const
}
