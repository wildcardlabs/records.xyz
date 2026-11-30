import { useState } from "react"
import { cn } from "cn"

const code = (e: string) => [...e.replace(/️/g, "")].map((c) => c.codePointAt(0)!.toString(16)).join("-")

/**
 * A 3D picture for an emoji (Microsoft Fluent Emoji, in public/art). It sizes like text: set the
 * font-size of the parent or pass `size`. Falls back to the plain emoji when no picture exists yet;
 * run `npm run art` after using a new emoji to fetch its picture.
 */
function Art({ e, size, className, label }: { e: string; size?: number | string; className?: string; label?: string }) {
  const [broken, setBroken] = useState(false)
  const style = size !== undefined ? { fontSize: typeof size === "number" ? `${size}px` : size } : undefined
  if (broken) {
    return (
      <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("inline-block leading-none", className)} style={style}>
        {e}
      </span>
    )
  }
  return (
    <img
      src={`/art/${code(e)}.webp`}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      draggable={false}
      decoding="async"
      onError={() => setBroken(true)}
      className={cn("inline-block h-[1em] w-[1em] shrink-0 select-none object-contain align-[-0.15em]", className)}
      style={style}
    />
  )
}

export { Art }
