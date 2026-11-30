import * as React from "react"
import { cn } from "cn"

export type ChipTone = "ok" | "wait" | "err" | "info" | "white" | "plain"

/** A small rounded label: status, chain, counts. */
function Chip({ tone = "plain", className, ...props }: { tone?: ChipTone } & React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("chip", tone !== "plain" && tone, className)} {...props} />
}

export { Chip }
