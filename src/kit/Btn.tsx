import * as React from "react"
import { Link } from "react-router-dom"
import { cn } from "cn"

export type BtnTone = "primary" | "green" | "blue" | "sun" | "butter" | "pink" | "white" | "danger" | "soft-danger"
type Common = { tone?: BtnTone; size?: "sm" | "md" | "lg"; block?: boolean; className?: string; children?: React.ReactNode }

/** The chunky pressable button: a coloured face sitting on a darker ledge it sinks into when pressed. */
function Btn({ tone = "primary", size = "md", block, className, to, href, ...props }: Common & { to?: string; href?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  const cls = cn("btn", tone !== "primary" && tone, size !== "md" && size, block && "btn-wide", className)
  if (to) return <Link to={to} className={cls}>{props.children}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{props.children}</a>
  return <button type="button" className={cls} {...props} />
}

/** A white circle holding one icon or picture: back, settings, copy, close. */
function Round({ size, className, to, label, ...props }: { size?: "sm" | "lg"; className?: string; to?: string; label: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  const cls = cn("round", size, className)
  if (to) return <Link to={to} className={cls} aria-label={label} title={label}>{props.children}</Link>
  return <button type="button" className={cls} aria-label={label} title={label} {...props} />
}

export { Btn, Round }
