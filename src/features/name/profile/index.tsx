import { useEffect, useRef } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { toast } from "sonner"
import { Art, Btn, Chip, Empty, Hero, Icon, Note, Round, Screen, Skel, TopBar } from "@/kit"
import { award, sfx } from "@/game"
import { useShell } from "@/shell/context"
import type { Profile } from "@/lib/ens/profile"
import { type NameModel, useName } from "../model"
import { EditNote } from "../EditNote"
import { PublishDock } from "../PublishDock"
import { type Quest, useQuests } from "../quests"
import { DressUp } from "./DressUp"
import { ProfileCard } from "./ProfileCard"
import { QuestCard } from "./QuestCard"
import { LinksShelf, OtherShelf, PayShelf, SectionsSkeleton, SiteShelf, SourceLine } from "./sections"
import { imageSrc } from "./site"
import { type StepId, stepById, useLast, useWardrobe } from "./wardrobe"

const SOCIAL_IDS = ["text:url", "text:email", "text:com.twitter", "text:com.github", "text:xyz.farcaster", "text:org.telegram", "text:com.discord", "text:com.linkedin", "text:com.reddit"]
/** the big line over the reason this wallet can't dress the name up */
const BLOCK_TITLE: Partial<Record<NonNullable<NameModel["editBlock"]>["kind"], string>> = {
  connect: "Connect to Dress It Up",
  expired: "Extend It First",
  gone: "This Name Has Expired",
  "no-resolver": "It Needs a Resolver First",
  unsupported: "Can't Dress This One Up Here",
}
const QUEST_STEP: Partial<Record<Quest["id"], StepId>> = { picture: "picture", story: "about", linked: "links" }

/**
 * When a profile publish is mined, give the sticker for each profile quest it completed: a picture,
 * a bio, a link. What was published is remembered as the transaction starts, since the drafts are
 * cleared the moment it lands.
 */
function usePublishAwards(m: NameModel) {
  const st = m.stateFor("records")
  const busy = st.sending || st.mining
  const snap = useRef<Record<string, string>>({})
  const seen = useRef<string | null | undefined>(st.mined ? st.txHash : null)
  useEffect(() => {
    if (!st.mined || !st.txHash || seen.current === st.txHash) return
    seen.current = st.txHash
    const set = (id: string) => !!snap.current[id] && snap.current[id] !== "0x"
    if (set("text:avatar")) award("picture")
    if (set("text:description")) award("story")
    if (SOCIAL_IDS.some(set)) award("linked")
  }, [st.mined, st.txHash])
  useEffect(() => {
    if (!busy) snap.current = m.drafts.records
  }, [busy, m.drafts.records])
}

const isEmptyProfile = (p: Profile) =>
  !p.avatar && !p.header && !p.displayName && !p.description && !p.location && !p.url && !p.contenthash && p.socials.length === 0 && p.other.length === 0 && p.addresses.length === 0

/**
 * Profile: who the name is (picture, bio, links, site, where to pay it) and, for its owner, a
 * dress-up game that stages every kind of record and publishes them in one go.
 * `?edit=<step>` opens Dress Up at that step.
 */
export default function ProfileApp() {
  const m = useName()
  const { openWallet } = useShell()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const editing = params.has("edit")
  const step: StepId = stepById(params.get("edit"))?.id ?? "picture"
  const w = useWardrobe(m)
  const { quests, stars, ready: questsReady } = useQuests(m)
  usePublishAwards(m)

  const p = useLast(m.profile.data)
  const loading = !p && (m.record.isLoading || m.profile.isLoading)
  const mine = m.isOwnerOrManager
  const canEdit = !m.editBlock
  const lower = m.address?.toLowerCase()
  const myRows = lower ? (p?.addresses ?? []).filter((a) => a.evm && a.address.toLowerCase() === lower) : []
  const isMyAddress = myRows.length > 0
  const primaryOn = myRows.map((a) => m.primaryFor(a.coinType, a.address)).find(Boolean)
  const empty = !!p && isEmptyProfile(p)
  const nextProfileQuest = quests.find((q) => !q.done && QUEST_STEP[q.id])

  const editAt = (s: StepId) => `/${m.name}/profile?edit=${s}`
  const linkFor = (q: Quest) => (QUEST_STEP[q.id] ? editAt(QUEST_STEP[q.id]!) : q.to)
  const setStep = (s: StepId) => setParams({ edit: s }, { replace: true })
  const done = () => {
    sfx.pop()
    nav(`/${m.name}/profile`)
    window.scrollTo({ top: 0, behavior: "smooth" })
    if (m.pending.records.length) toast.success("Looking good! Publish below to save it.")
  }
  const copy = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/${m.name}`)
    toast.success("Link copied")
  }

  // a quest link opened from elsewhere lands on Dress Up, at the top of the page
  useEffect(() => {
    if (editing) window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  if (editing) {
    const block = m.editBlock
    return (
      <Screen key="edit">
        <TopBar title="Dress Up" art="🪄" sub={m.name} back={`/${m.name}/profile`} />
        <div className="col">
          {block && block.kind === "checking" ? (
            <div className="mt-1 grid gap-4">
              <Skel className="h-[260px] !rounded-[28px]" />
              <Skel className="h-[120px] !rounded-[28px]" />
            </div>
          ) : block ? (
            <>
              <Empty mood="think" title={BLOCK_TITLE[block.kind] ?? "Only the Owner Can Dress It Up"} className="!pb-6" />
              <EditNote />
              <div className="mt-5 flex justify-center">
                <Btn tone="white" to={`/${m.name}/profile`}>See the profile</Btn>
              </div>
            </>
          ) : (
            <DressUp m={m} w={w} step={step} setStep={setStep} onDone={done} />
          )}
          <PublishDock group="records" />
        </div>
      </Screen>
    )
  }

  return (
    <Screen key="view">
      <TopBar
        title="Profile"
        art="😎"
        sub={m.name}
        back={`/${m.name}`}
        right={
          <Round label="Copy link" size="sm" onClick={copy}>
            <Icon name="link" className="text-[24px]" />
          </Round>
        }
      />
      <div className="col">
        {mine && questsReady ? <QuestCard quests={quests} stars={stars} linkFor={linkFor} skip={canEdit ? nextProfileQuest?.id : undefined} className="mt-1 mb-5" /> : null}

        <ProfileCard
          name={m.name}
          profile={p}
          loading={loading}
          headerSrc={imageSrc(p?.header, m.name, "header", true)}
          className="mt-1"
          chips={mine ? <Chip tone="info"><Art e="⭐" size={16} /> Yours</Chip> : null}
        />

        {m.profile.isError && !p ? (
          <Note tone="err" className="mt-4" title="Couldn't read this profile" action={<Btn size="sm" tone="white" onClick={() => m.profile.refetch()}>Try again</Btn>}>
            {m.recordsChain.label} didn't answer.
          </Note>
        ) : null}

        {canEdit && !loading ? (
          <Hero
            className="mt-5"
            art="🪄"
            title={mine ? "Dress Up Your Name" : `Dress Up ${m.name}`}
            sub={m.pending.records.length ? `${m.pending.records.length} ${m.pending.records.length === 1 ? "change" : "changes"} ready to publish` : empty ? "It's a blank canvas. Let's play!" : nextProfileQuest ? `Next: ${nextProfileQuest.title.toLowerCase()}` : "Picture, bio, links and more"}
            to={editAt(nextProfileQuest ? QUEST_STEP[nextProfileQuest.id]! : "picture")}
          />
        ) : m.checkingEdit && m.isConnected && !loading ? (
          <Skel className="mt-5 h-[128px] !rounded-[32px]" />
        ) : null}

        {isMyAddress && !loading ? (
          <Link to={`/primary?name=${encodeURIComponent(m.name)}`} className="press mt-4 flex items-center gap-3 rounded-[24px] bg-butter p-4">
            <Art e={primaryOn ? "👑" : "⭐"} size={44} />
            <span className="min-w-0 flex-1">
              <span className="t-h3 block">{primaryOn ? "It's your primary name" : "Make it my primary name"}</span>
              <span className="t-small block">{primaryOn ? "See where it's set" : `Apps will show ${m.name} for your wallet`}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-soft" strokeWidth={2.6} />
          </Link>
        ) : null}

        {loading ? (
          <SectionsSkeleton />
        ) : p ? (
          empty ? (
            canEdit ? null : mine ? (
              <Empty mood="wave" title="A Blank Canvas" className="!pb-2" />
            ) : (
              <Empty mood="think" title="Nothing Here Yet" body={m.data?.noResolver ? `${m.name} has no resolver, so it can't hold a profile yet.` : `${m.name} hasn't set up a profile.`} />
            )
          ) : (
            <>
              <LinksShelf p={p} />
              <SiteShelf p={p} name={m.name} />
              <PayShelf p={p} m={m} />
              <OtherShelf p={p} />
              <SourceLine p={p} />
            </>
          )
        ) : null}

        {m.editBlock?.kind === "connect" ? (
          <Note tone="info" art="👛" className="mt-6" title={`Is ${m.name} yours?`} action={<Btn size="sm" onClick={openWallet}>Connect wallet</Btn>}>
            Connect the wallet that owns it to edit.
          </Note>
        ) : !canEdit && m.editBlock?.kind !== "checking" ? (
          <EditNote className="mt-6" />
        ) : null}

        <PublishDock group="records" />
      </div>
    </Screen>
  )
}
