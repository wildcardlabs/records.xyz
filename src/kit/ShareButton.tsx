import { siX } from "simple-icons"
import { toast } from "sonner"
import { Btn, Round } from "./Btn"
import { Icon } from "./Icon"

/** Phones and tablets get the system share sheet; a mouse gets copy-link. */
const touch = () => typeof window !== "undefined" && typeof navigator.share === "function" && window.matchMedia?.("(pointer: coarse)").matches

/**
 * The round button in a top bar for passing this page on: the share sheet on touch devices (its
 * share icon), copy-to-clipboard elsewhere (a link icon). Same size as the back button.
 */
function ShareButton({ path, title }: { path: string; title: string }) {
  const share = touch()
  const url = `${window.location.origin}${path}`
  const go = async () => {
    if (share) {
      try {
        await navigator.share({ title, url })
      } catch {
        /* closed the sheet: nothing to do */
      }
      return
    }
    await navigator.clipboard?.writeText(url)
    toast.success("Link copied")
  }
  return (
    <Round label={share ? "Share" : "Copy link"} onClick={go}>
      <Icon name={share ? "share" : "link"} className="text-[26px]" />
    </Round>
  )
}



/**
 * Pass a moment on (after registering or extending a name): the share sheet on phones, else
 * "Post on X" and "Copy link". The link opens the name's page with a celebration card.
 */
function ShareWin({ url, text, className }: { url: string; text: string; className?: string }) {
  if (touch())
    return (
      <Btn
        block
        className={className}
        onClick={async () => {
          try {
            await navigator.share({ text, url })
          } catch {
            /* closed the sheet */
          }
        }}
      >
        <Icon name="share" className="text-[24px]" /> Share it
      </Btn>
    )
  return (
    <div className={`grid grid-cols-2 gap-3 ${className ?? ""}`}>
      <Btn href={`https://x.com/intent/post?${new URLSearchParams({ text, url })}`}>
        <svg viewBox="0 0 24 24" aria-hidden className="size-[18px]" fill="currentColor"><path d={siX.path} /></svg> Post on X
      </Btn>
      <Btn
        tone="white"
        onClick={async () => {
          await navigator.clipboard?.writeText(url)
          toast.success("Link copied")
        }}
      >
        <Icon name="link" className="text-[24px]" /> Copy link
      </Btn>
    </div>
  )
}

export { ShareButton, ShareWin }
