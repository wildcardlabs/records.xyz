import * as React from "react"
import { cn } from "cn"
import { Art } from "./Art"
import { HScroll } from "./HScroll"

export type SegOption<T extends string> = { value: T; label: React.ReactNode; art?: string; count?: number }

/** A pill toggle between a few views. The chosen one rises as a white pill. */
function Segmented<T extends string>({ options, value, onChange, className, scroll }: { options: SegOption<T>[]; value: T; onChange: (v: T) => void; className?: string; scroll?: boolean }) {
  const Row = scroll ? HScroll : "div"
  return (
    <div className={cn("rounded-full bg-[#efe7da] p-1.5", !scroll && "w-full", scroll && "overflow-hidden", className)}>
    {/* scrolling: the options slide inside the pill, fading only the side with more */}
    <Row role="tablist" className={cn("flex gap-1", scroll ? "!m-0 !py-0 [--gap:4px] [--pad:0px] [--fade:28px]" : "w-full")}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap transition-[background,color,box-shadow] duration-200",
              scroll ? "shrink-0" : "flex-1",
              on ? "bg-white text-ink shadow-[0_2px_0_rgba(42,37,80,.06),0_6px_14px_rgba(42,37,80,.1)]" : "text-soft"
            )}
          >
            {o.art ? <Art e={o.art} size={20} /> : null}
            {o.label}
            {o.count ? <span className={cn("rounded-full px-1.5 text-[12px] leading-5", on ? "bg-lilac text-primary-d" : "bg-white/70")}>{o.count}</span> : null}
          </button>
        )
      })}
    </Row>
    </div>
  )
}

export { Segmented }
