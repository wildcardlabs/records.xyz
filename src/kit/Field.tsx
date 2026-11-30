import * as React from "react"
import { cn } from "cn"

/** A labelled big rounded input. Pass `hint` for grey help and `error` for a red one. */
function Field({ label, hint, error, className, inputClassName, ...props }: { label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; className?: string; inputClassName?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = React.useId()
  return (
    <label htmlFor={props.id ?? id} className={cn("block", className)}>
      {label ? <span className="mb-2 block px-1 text-[15px] font-semibold">{label}</span> : null}
      <input id={props.id ?? id} className={cn("field", inputClassName)} aria-invalid={error ? true : undefined} {...props} />
      {error ? <span className="mt-2 block px-1 text-[14px] font-medium text-err">{error}</span> : hint ? <span className="t-small mt-2 block px-1">{hint}</span> : null}
    </label>
  )
}

function TextArea({ label, hint, className, ...props }: { label?: React.ReactNode; hint?: React.ReactNode; className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = React.useId()
  return (
    <label htmlFor={props.id ?? id} className={cn("block", className)}>
      {label ? <span className="mb-2 block px-1 text-[15px] font-semibold">{label}</span> : null}
      <textarea id={props.id ?? id} className="field" {...props} />
      {hint ? <span className="t-small mt-2 block px-1">{hint}</span> : null}
    </label>
  )
}

export { Field, TextArea }
