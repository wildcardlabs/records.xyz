import { useState } from "react"
import type { LucideIcon } from "lucide-react"
import {
  AlarmClock, Archive, BadgeCheck, Ban, Bookmark, BookOpen, Bot, Building2, CalendarDays, CircleCheck, CircleHelp, CircleX, Coins, Compass, Copy, Crown, Eye,
  Folders, Gift, Globe, Hand, Handshake, History, Hourglass, House, Image, Key, Link, Lock, LockOpen, MapPin, Megaphone, MessageCircle, NotebookPen, Orbit,
  Palette, PartyPopper, PenLine, PiggyBank, Plug, Puzzle, Rocket, ScrollText, Search, Send, Settings, Share, Signpost, Smartphone, Sparkles, Star, Sun, Tag, Trash2,
  TrendingDown, TriangleAlert, Wallet, Wrench, Toolbox, KeyRound, Lightbulb, Users, LayoutGrid, Trophy,
} from "lucide-react"
import { cn } from "cn"

const code = (e: string) => [...e.replace(/️/g, "")].map((c) => c.codePointAt(0)!.toString(16)).join("-")

/**
 * At text size (20 px and under) a 3D picture is clutter: inside chips, fact rows, tabs and short
 * lines these line icons stand in, in the text's own colour. The 3D pictures stay for heroes, tiles,
 * notes, empty states and celebrations. Emoji with no fitting line icon (chain marks) keep their picture.
 */
const LINE: Record<string, LucideIcon> = {
  "⌛": Hourglass, "⏳": Hourglass, "⏰": AlarmClock, "🗓️": CalendarDays, "🕰️": History,
  "🤝": Handshake, "⭐": Star, "🌟": Sparkles, "✨": Sparkles, "✅": CircleCheck, "❌": CircleX, "❔": CircleHelp, "⚠️": TriangleAlert,
  "👀": Eye, "🗂️": Folders, "📍": MapPin, "🌐": Globe, "🏠": House, "🎉": PartyPopper, "📉": TrendingDown,
  "🔒": Lock, "🔓": LockOpen, "🪙": Coins, "💰": Coins, "💸": Coins, "✍️": PenLine, "✏️": PenLine, "📝": NotebookPen, "🗑️": Trash2, "📋": Copy, "📤": Share,
  "🧩": Puzzle, "⚙️": Settings, "🛠️": Wrench, "👑": Crown, "🔑": Key, "🗃️": Archive, "🗄️": Archive, "🏷️": Tag, "🔖": Bookmark, "🧭": Compass,
  "🚀": Rocket, "☀️": Sun, "🐷": PiggyBank, "🔗": Link, "👛": Wallet, "🤖": Bot, "🔍": Search, "📜": ScrollText, "🔌": Plug, "🪐": Orbit,
  "🖼️": Image, "🏞️": Image, "📣": Megaphone, "🎨": Palette, "🎁": Gift, "📖": BookOpen, "🪧": Signpost, "🏗️": Building2, "📱": Smartphone,
  "💬": MessageCircle, "🙋": Hand, "🚫": Ban, "🏅": BadgeCheck, "📨": Send,
  "🧰": Toolbox, "🗝️": KeyRound, "💡": Lightbulb, "👥": Users, "🏘️": LayoutGrid, "🏆": Trophy, "🙌": Sparkles,
}
/** stars and warnings carry their colour wherever they sit */
const TINT: Record<string, { color: string; fill?: string }> = {
  "⭐": { color: "var(--sun-d, #e0a400)", fill: "var(--sun, #ffc800)" },
  "⚠️": { color: "var(--wait)" },
}
/**
 * A 3D picture for an emoji (Microsoft Fluent Emoji, in public/art). It sizes like text: set the
 * font-size of the parent or pass `size`. Falls back to the plain emoji when no picture exists yet;
 * run `npm run art` after using a new emoji to fetch its picture. At 20 px and under, a line icon
 * stands in where there is one (see LINE).
 */
function Art({ e, size, className, label, hue }: { e: string; size?: number | string; className?: string; label?: string; /** a tile tint: the picture recoloured in that tile's hue (scripts/art-hue.mjs), else the plain one */ hue?: string }) {
  const [broken, setBroken] = useState(false)
  const [noHue, setNoHue] = useState(false)
  const tinted = !!hue && !noHue
  const style = size !== undefined ? { fontSize: typeof size === "number" ? `${size}px` : size } : undefined
  const Line = typeof size === "number" && size <= 20 ? LINE[e] ?? LINE[e.replace(/️/g, "")] ?? LINE[`${e}️`] : undefined
  if (Line) {
    const tint = TINT[e]
    return (
      <Line
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={cn("inline-block shrink-0 align-[-0.15em]", className)}
        style={{ width: size, height: size, color: tint?.color }}
        fill={tint?.fill ?? "none"}
        strokeWidth={2.2}
      />
    )
  }
  if (broken) {
    return (
      <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("inline-block leading-none", className)} style={style}>
        {e}
      </span>
    )
  }
  return (
    <img
      src={tinted ? `/art/hue/${hue}/${code(e)}.webp` : `/art/${code(e)}.webp`}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      draggable={false}
      decoding="async"
      onError={() => (tinted ? setNoHue(true) : setBroken(true))}
      className={cn("inline-block h-[1em] w-[1em] shrink-0 select-none object-contain align-[-0.15em]", className)}
      style={style}
    />
  )
}

export { Art }
