import { cn } from "cn"

/** An on/off switch: a pill track with a knob. */
function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={cn("relative h-9 w-16 shrink-0 rounded-full transition-colors disabled:opacity-50", on ? "bg-grass" : "bg-[#dedbea]")}>
      <span className={cn("absolute top-1 left-1 size-7 rounded-full bg-white shadow-[0_2px_4px_rgba(42,37,80,.2)] transition-transform", on && "translate-x-7")} />
    </button>
  )
}

export { Switch }
