import { useId } from "react"
import { cn } from "cn"

export type MascotMood = "idle" | "wave" | "happy" | "sleep" | "think" | "sad" | "point"

/**
 * The records.xyz mascot: a little name tag with a key ring, drawn as layered vector art with soft
 * 3D shading so it sits beside the Fluent 3D pictures. It breathes and blinks on its own; `mood`
 * makes it wave, hop for joy, doze, wonder, look sorry (errors) or point to the right (what's next). `label` writes on its belly (a name, "hi!"). Sizes
 * like an image: set `size` or a width.
 */
function Mascot({ size = 160, mood = "idle", label, className, still }: { size?: number | string; mood?: MascotMood; label?: string; className?: string; still?: boolean }) {
  const id = useId().replace(/:/g, "")
  const g = (n: string) => `${n}-${id}`
  const u = (n: string) => `url(#${g(n)})`
  const text = label && label.length > 9 ? `${label.slice(0, 8)}…` : label
  return (
    <svg
      viewBox="0 0 200 220"
      width={size}
      height={typeof size === "number" ? (size * 220) / 200 : undefined}
      role="img"
      aria-label="records.xyz mascot"
      className={cn("mascot overflow-visible", `m-${mood}`, still && "m-still", className)}
    >
      <defs>
        <linearGradient id={g("body")} x1="0.2" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#ffe36e" />
          <stop offset="0.55" stopColor="#ffc93a" />
          <stop offset="1" stopColor="#ffa41b" />
        </linearGradient>
        <linearGradient id={g("limb")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffcf45" />
          <stop offset="1" stopColor="#f59a12" />
        </linearGradient>
        <linearGradient id={g("ring")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9d2ff" />
          <stop offset="0.5" stopColor="#a99cf5" />
          <stop offset="1" stopColor="#7c6cf0" />
        </linearGradient>
        <radialGradient id={g("hole")} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#c46a00" />
          <stop offset="1" stopColor="#e89220" />
        </radialGradient>
        <radialGradient id={g("eye")} cx="0.4" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#4a4385" />
          <stop offset="1" stopColor="#221d45" />
        </radialGradient>
        <filter id={g("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={g("softer")} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
        <clipPath id={g("clip")}>
          <path d="M100 26c6 0 10 3 14 7l32 29c5 5 8 10 8 17v89c0 12-8 20-20 20H66c-12 0-20-8-20-20V79c0-7 3-12 8-17l32-29c4-4 8-7 14-7z" />
        </clipPath>
      </defs>

      {/* ground shadow */}
      <ellipse className="m-shadow" cx="100" cy="204" rx="50" ry="7" fill="rgba(42,37,80,.16)" />

      <g className="m-body">
        {/* key ring, behind the tag */}
        <ellipse cx="121" cy="34" rx="22" ry="19" transform="rotate(-24 121 34)" fill="none" stroke={u("ring")} strokeWidth="7" />
        <ellipse cx="121" cy="34" rx="22" ry="19" transform="rotate(-24 121 34)" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeDasharray="10 120" strokeDashoffset="-6" />

        {/* feet */}
        <ellipse cx="78" cy="193" rx="15" ry="8.5" fill={u("limb")} />
        <ellipse cx="122" cy="193" rx="15" ry="8.5" fill={u("limb")} />
        <ellipse cx="74" cy="195" rx="6" ry="2.5" fill="#fff" opacity=".4" />
        <ellipse cx="118" cy="195" rx="6" ry="2.5" fill="#fff" opacity=".4" />

        {/* arms */}
        <g className="m-arm-l">
          <ellipse cx="40" cy="138" rx="10" ry="17" transform="rotate(28 40 138)" fill={u("limb")} />
          <ellipse cx="36" cy="131" rx="3.5" ry="6" transform="rotate(28 36 131)" fill="#fff" opacity=".45" />
        </g>
        <g className="m-arm-r">
          {mood === "point" ? (
            <>
              <ellipse cx="164" cy="125" rx="10" ry="19" transform="rotate(-72 164 125)" fill={u("limb")} />
              <ellipse cx="168" cy="120" rx="3.5" ry="7" transform="rotate(-72 168 120)" fill="#fff" opacity=".45" />
            </>
          ) : (
            <>
              <ellipse cx="160" cy="138" rx="10" ry="17" transform="rotate(-28 160 138)" fill={u("limb")} />
              <ellipse cx="163" cy="131" rx="3.5" ry="6" transform="rotate(-28 163 131)" fill="#fff" opacity=".45" />
            </>
          )}
        </g>

        {/* the tag */}
        <path d="M100 26c6 0 10 3 14 7l32 29c5 5 8 10 8 17v89c0 12-8 20-20 20H66c-12 0-20-8-20-20V79c0-7 3-12 8-17l32-29c4-4 8-7 14-7z" fill={u("body")} />
        <g clipPath={u("clip")}>
          {/* light from the top left, shade at the bottom right: the 3D */}
          <ellipse cx="74" cy="78" rx="34" ry="26" fill="#fff" opacity=".55" filter={u("soft")} />
          <ellipse cx="132" cy="186" rx="52" ry="26" fill="#e07800" opacity=".35" filter={u("soft")} />
          <path d="M46 168c0 12 8 20 20 20h68c12 0 20-8 20-20" fill="none" stroke="#d97a00" strokeOpacity=".35" strokeWidth="6" filter={u("softer")} />
        </g>
        {/* the hole and the ring threaded through it */}
        <circle cx="100" cy="58" r="9" fill={u("hole")} />
        <circle cx="98" cy="56" r="3" fill="#fff" opacity=".25" />
        <path d="M100 51c2-6 6-11 11-14" fill="none" stroke={u("ring")} strokeWidth="7" strokeLinecap="round" />

        {/* face */}
        <g className="m-eyes">
          {mood === "sleep" ? (
            <>
              <path d="M73 112q9 7 18 0" fill="none" stroke="#2a2550" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M109 112q9 7 18 0" fill="none" stroke="#2a2550" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : mood === "happy" ? (
            <>
              <path d="M73 114q9-11 18 0" fill="none" stroke="#2a2550" strokeWidth="5" strokeLinecap="round" />
              <path d="M109 114q9-11 18 0" fill="none" stroke="#2a2550" strokeWidth="5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="82" cy="110" rx="9.5" ry="11.5" fill={u("eye")} />
              <ellipse cx="118" cy="110" rx="9.5" ry="11.5" fill={u("eye")} />
              {mood === "sad" ? (
                <>
                  <path d="M71 98q8-2 16-7" fill="none" stroke="#c97a00" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M129 98q-8-2-16-7" fill="none" stroke="#c97a00" strokeWidth="3.5" strokeLinecap="round" />
                </>
              ) : null}
              <g className="m-pupils" transform={mood === "point" ? "translate(3 0)" : undefined}>
                <circle cx="85.5" cy="105" r="3.8" fill="#fff" />
                <circle cx="121.5" cy="105" r="3.8" fill="#fff" />
                <circle cx="79" cy="115" r="1.7" fill="#fff" opacity=".8" />
                <circle cx="115" cy="115" r="1.7" fill="#fff" opacity=".8" />
              </g>
            </>
          )}
        </g>
        <ellipse cx="67" cy="128" rx="9" ry="6" fill="#ff8fa3" opacity=".7" filter={u("softer")} />
        <ellipse cx="133" cy="128" rx="9" ry="6" fill="#ff8fa3" opacity=".7" filter={u("softer")} />
        {mood === "sad" ? (
          <path d="M91 134q9-8 18 0" fill="none" stroke="#7a2b3a" strokeWidth="4" strokeLinecap="round" />
        ) : mood === "think" ? (
          <path d="M93 132q4-4 8-1t8-2" fill="none" stroke="#7a2b3a" strokeWidth="4" strokeLinecap="round" />
        ) : mood === "sleep" ? (
          <ellipse cx="100" cy="131" rx="4" ry="3" fill="#7a2b3a" />
        ) : (
          <g className="m-mouth">
            <path d="M89 126q11 15 22 0q-11 4-22 0z" fill="#7a2b3a" />
            <ellipse cx="100" cy="133" rx="5.5" ry="3" fill="#ff6b81" />
          </g>
        )}

        {/* belly label */}
        {text ? (
          <g>
            <rect x="64" y="148" width="72" height="24" rx="9" fill="#fff" opacity=".92" />
            <text x="100" y="165" textAnchor="middle" fontFamily="Fredoka, ui-rounded, sans-serif" fontWeight="600" fontSize={text.length > 6 ? 13 : 15} fill="#2a2550">
              {text}
            </text>
          </g>
        ) : null}

        {mood === "sleep" ? (
          <text className="m-z" x="150" y="80" fontFamily="Fredoka, ui-rounded, sans-serif" fontWeight="700" fontSize="22" fill="#7c6cf0">z</text>
        ) : null}
      </g>
    </svg>
  )
}

export { Mascot }
