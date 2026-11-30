import { Fragment } from "react"

/** A full ENS name that, when it must wrap, wraps after a dot rather than mid-word. */
function NameText({ name }: { name: string }) {
  const parts = name.split(".")
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {p}
          {i < parts.length - 1 ? (
            <>
              .<wbr />
            </>
          ) : null}
        </Fragment>
      ))}
    </>
  )
}

export { NameText }
