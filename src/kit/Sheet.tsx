import * as React from "react"
import { Dialog as D } from "@base-ui/react/dialog"
import { cn } from "cn"
import { Art } from "./Art"
import { Icon } from "./Icon"

type SheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: React.ReactNode
  art?: string
  sub?: React.ReactNode
  children: React.ReactNode
  /** full height on phones, for search and long forms */
  tall?: boolean
  className?: string
}

/**
 * A bottom sheet on phones, a floating card on wider screens. Use it for every dialog: picking,
 * confirming, signing. Built on base-ui Dialog, so focus, escape and scroll lock are handled.
 */
function Sheet({ open, onOpenChange, title, art, sub, children, tall, className }: SheetProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-[70] bg-ink/40 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <D.Popup
          className={cn(
            "sheet fixed z-[71] flex flex-col bg-white text-ink outline-none",
            "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-card pb-[max(20px,env(safe-area-inset-bottom))]",
            "transition-transform duration-300 ease-[cubic-bezier(.22,.8,.24,1)] data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(560px,calc(100vw-32px))] sm:max-h-[86dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-card sm:pb-6 sm:shadow-[0_24px_60px_rgba(42,37,80,.25)]",
            "sm:data-[ending-style]:translate-y-[-46%] sm:data-[starting-style]:translate-y-[-46%] sm:data-[ending-style]:opacity-0 sm:data-[starting-style]:opacity-0 sm:transition-[transform,opacity]",
            tall && "h-[92dvh] sm:h-[80dvh]",
            className
          )}
        >
          <div className="mx-auto mt-2.5 mb-1 h-[5px] w-11 shrink-0 rounded-full bg-ink/15 sm:hidden" />
          {title ? (
            // a one-line title sits level with its picture; with a subtitle under it, both start at the top
            <div className={cn("flex shrink-0 gap-3 px-6 pt-3 pb-2 sm:pt-6", sub ? "items-start" : "items-center")}>
              {art ? <Art e={art} size={40} className={cn("shrink-0", sub && "mt-0.5")} /> : null}
              <div className="min-w-0 flex-1">
                <D.Title className="t-h2">{title}</D.Title>
                {sub ? <D.Description className="t-body mt-1">{sub}</D.Description> : null}
              </div>
              <D.Close className={cn("round sm -mr-2 shadow-none bg-sand", sub && "-mt-1")} aria-label="Close">
                <Icon name="close" className="text-[22px]" />
              </D.Close>
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-2 pb-1">{children}</div>
        </D.Popup>
      </D.Portal>
    </D.Root>
  )
}

export { Sheet }
