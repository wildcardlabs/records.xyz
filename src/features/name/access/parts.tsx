import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "cn"
import { Art, TINTS, type Tint } from "@/kit"
import { sfx } from "@/game"

/** Tints the key holders and team members cycle through, so neighbours differ. */
export const CYCLE: Tint[] = ["butter", "mint", "rose", "peach", "lilac", "aqua"]

/** A round pastel bubble holding a 3D picture, with an optional little badge on its corner. */
export function Bubble({ art, tint = "lilac", size = 60, badge, className, artClassName }: { art: string; tint?: Tint; size?: number; badge?: React.ReactNode; className?: string; artClassName?: string }) {
  return (
    <span className={cn("relative grid shrink-0 place-items-center rounded-full", className)} style={{ width: size, height: size, background: TINTS[tint] }}>
      <Art e={art} size={size * 0.62} className={cn("drop-shadow-[0_2px_1px_rgba(42,37,80,.14)]", artClassName)} />
      {badge ? <span className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-white p-[3px] shadow-[var(--shadow)]">{badge}</span> : null}
    </span>
  )
}

/**
 * A big tappable choice card (a radio or checkbox that looks like a toy): a picture, a title and a
 * grey line, a round check that fills when chosen.
 */
export function Choice({ art, title, sub, on, disabled, onClick, className, children, multi }: { art?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; on: boolean; disabled?: boolean; onClick: () => void; className?: string; children?: React.ReactNode; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={on}
      disabled={disabled}
      onClick={() => {
        sfx.pop()
        onClick()
      }}
      className={cn(
        "press relative flex w-full items-center gap-3 rounded-inner border-[3px] p-3 text-left transition-[background,border-color] duration-150",
        on ? "border-primary bg-lilac" : "border-transparent bg-paper",
        disabled && "cursor-not-allowed opacity-45",
        className
      )}
    >
      {typeof art === "string" ? <Art e={art} size={36} className="shrink-0" /> : art}
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold leading-tight">{title}</span>
        {sub ? <span className="t-small mt-0.5 block">{sub}</span> : null}
        {children}
      </span>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full transition-colors", on ? "bg-primary text-white" : "bg-white shadow-[inset_0_0_0_2px_var(--line)]")}>
        {on ? <Check className="size-4 animate-popin" strokeWidth={3.4} /> : null}
      </span>
    </button>
  )
}

/** A small pill you can pick from a group (a text key, a chain). */
export function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        sfx.pop()
        onClick()
      }}
      className={cn("press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sub font-semibold transition-colors", on ? "bg-primary text-white shadow-[0_3px_0_var(--primary-d)]" : "bg-white text-ink shadow-[var(--shadow)]")}
    >
      {children}
    </button>
  )
}

/** The keyframes for the keys swinging on Who Can Edit's key ring. */
export function Motion() {
  return (
    <style>{`
      @keyframes acc-swing { 0%, 100% { transform: rotate(var(--rot, 0deg)); } 50% { transform: rotate(calc(var(--rot, 0deg) + 7deg)); } }
      @media (prefers-reduced-motion: reduce) { .acc-swing { animation: none !important; } }
    `}</style>
  )
}
