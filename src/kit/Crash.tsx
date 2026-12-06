import * as React from "react"
import { isStaleBuild, reloadOnce } from "@/lib/stale"
import { Btn } from "./Btn"
import { Empty } from "./Bits"

type Props = { children: React.ReactNode; /** clears a crash when it changes (the page's address) */ resetKey?: string; className?: string }
type State = { error: unknown; reloading: boolean }

/**
 * Catches a screen that throws, so the app never goes blank. A screen whose code didn't load
 * (a page open from before a deploy) reloads once and comes back on the new build; anything else
 * shows a short note with a way to reload, and the rest of the app (tab bar, sheets) keeps working.
 */
class Crash extends React.Component<Props, State> {
  state: State = { error: null, reloading: false }

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error }
  }

  componentDidCatch(error: unknown) {
    if (isStaleBuild(error) && reloadOnce()) this.setState({ reloading: true })
    else console.error(error)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null, reloading: false })
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.state.reloading) return null
    return (
      <main className={this.props.className ?? "screen"}>
        <div className="col">
          <Empty
            mood="sad"
            title="Something went wrong"
            body={isStaleBuild(this.state.error) ? "A new version of the app is out. Reload to get it." : "This screen hit a snag. Reloading usually fixes it."}
            action={<Btn onClick={() => window.location.reload()}>Reload</Btn>}
          />
        </div>
      </main>
    )
  }
}

export { Crash }
