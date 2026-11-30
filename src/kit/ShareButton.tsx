import { toast } from "sonner"
import { Round } from "./Btn"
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

export { ShareButton }
