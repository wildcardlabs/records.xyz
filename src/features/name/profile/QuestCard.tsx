import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { cn } from "cn"
import { Art, Mascot } from "@/kit"
import type { Quest } from "../quests"

/**
 * The name's quests at a glance: how many stars it has, a bar, and the quests still to do as
 * pills that take you straight to where each is done.
 */
function QuestCard({ quests, stars, linkFor, skip, className }: { quests: Quest[]; stars: number; linkFor: (q: Quest) => string; /** a quest the screen's hero already offers */ skip?: Quest["id"]; className?: string }) {
  const all = stars === quests.length
  const todo = quests.filter((q) => !q.done && q.id !== skip)
  return (
    <section className={cn("card relative overflow-hidden p-4 sm:p-5", className)}>
      <div className="pointer-events-none absolute -top-16 -right-14 size-44 rounded-full bg-butter/60" />
      <div className="relative flex items-center gap-3">
        {/* the mascot points at the quests still to do, and cheers once they are all done */}
        <Mascot size={58} mood={all ? "happy" : "point"} className="-my-2 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="t-h3">{all ? "All Quests Done!" : "Name Quests"}</h2>
          <div className="t-small">
            <b className="font-semibold text-ink">{stars}</b> of {quests.length} stars
          </div>
        </div>
      </div>
      <div className="relative mt-4 h-3 overflow-hidden rounded-full bg-sand">
        <div className="h-full rounded-full bg-sun shadow-[inset_0_-3px_0_rgba(0,0,0,.08)] transition-[width] duration-700" style={{ width: `${(stars / quests.length) * 100}%` }} />
      </div>
      {todo.length > 0 ? (
        <div className="no-scrollbar relative -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:flex-wrap sm:px-5">
          {todo.map((q) => (
            <Link key={q.id} to={linkFor(q)} className="press flex shrink-0 items-center gap-2 rounded-full bg-lilac py-1.5 pr-3 pl-2 text-[15px] font-semibold text-primary-d">
              <Art e={q.art} size={24} />
              {q.title}
              <ChevronRight className="size-4" strokeWidth={3} />
            </Link>
          ))}
        </div>
      ) : all ? (
        <p className="t-body relative mt-3">Every star collected. Nice one!</p>
      ) : null}
    </section>
  )
}

export { QuestCard }
