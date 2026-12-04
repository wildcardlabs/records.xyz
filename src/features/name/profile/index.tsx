import { useEffect, useRef } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { toast } from "sonner"
import { Art, Btn, Chip, Empty, Hero, Note, Screen, Skel, TopBar, ShareButton } from "@/kit"
import { award, sfx } from "@/game"
import type { Profile } from "@/lib/ens/profile"
import { type NameModel, useName } from "../model"
import { EditNote } from "../EditNote"
import { PublishDock } from "../PublishDock"
import { type Quest, useQuests } from "../quests"
import { DressUp, keyNames } from "./DressUp"
import { ProfileCard } from "./ProfileCard"
import { QuestCard } from "./QuestCard"
import { LinksShelf, OtherShelf, PayShelf, SectionsSkeleton, SiteShelf } from "./sections"
import { chainName, imageSrc } from "./site"
import { type StepId, stepById, useLast, useWardrobe } from "./wardrobe"
import { Holders } from "../Holders"

const SOCIAL_IDS = ["text:url", "text:email", "text:com.twitter", "text:com.github", "text:xyz.farcaster", "text:org.telegram", "text:com.discord", "text:com.linkedin", "text:com.reddit"]
/** the big line over the reason this wallet can't dress the name up */
const BLOCK_TITLE: Partial<Record<NonNullable<NameModel["editBlock"]>["kind"], string>> = {
  connect: "Connect to dress it up",
  expired: "Extend it first",
  gone: "This name has expired",
  "no-resolver": "It needs setting up first",
  unsupported: "Can't dress this one up here",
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

  // a quest link opened from elsewhere lands on Dress Up, at the top of the page
  useEffect(() => {
    if (editing) window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  if (editing) {
    const block = m.editBlock
    return (
      <Screen key="edit">
        <TopBar title={m.limitedEdit ? "Edit" : "Dress Up"} art={m.limitedEdit ? "🔑" : "🪄"} sub={m.name} back={`/${m.name}/profile`} />
        <div className="col">
          {block && block.kind === "checking" ? (
            <div className="mt-1 grid gap-4">
              <Skel className="h-[260px] !rounded-card" />
              <Skel className="h-[120px] !rounded-card" />
            </div>
          ) : block ? (
            <>
              <Empty mood="think" title={BLOCK_TITLE[block.kind] ?? "Only the owner can dress it up"} className="!pb-6" />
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
          <ShareButton path={`/${m.name}/profile`} title={`${m.name}'s profile`} />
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
          chips={mine ? <Chip tone="info">Yours</Chip> : null}
        />

        {m.profile.isError && !p ? (
          <Note tone="err" className="mt-4" title="Couldn't read this profile" action={<Btn size="sm" tone="white" onClick={() => m.profile.refetch()}>Try again</Btn>}>
            {chainName(m.recordsChain.label)} didn't answer.
          </Note>
        ) : null}

        {canEdit && !loading ? (
          m.limitedEdit ? (
            // keys for single records: say what they open, and go straight to them
            <Hero
              className="mt-5"
              art="🔑"
              title={`Edit ${m.name}`}
              sub={m.pending.records.length ? `${m.pending.records.length} ${m.pending.records.length === 1 ? "change" : "changes"} ready to publish` : `Your keys open: ${keyNames(m.limitedEdit, m.recordsChainId).join(", ")}`}
              to={editAt("picture")}
            />
          ) : (
            <Hero
              className="mt-5"
              art="🪄"
              title={mine ? "Dress Up Your Name" : `Dress Up ${m.name}`}
              sub={m.pending.records.length ? `${m.pending.records.length} ${m.pending.records.length === 1 ? "change" : "changes"} ready to publish` : empty ? "It's empty. Let's start!" : nextProfileQuest ? `Next: ${nextProfileQuest.title.toLowerCase()}` : "Picture, bio, links and more"}
              to={editAt(nextProfileQuest ? QUEST_STEP[nextProfileQuest.id]! : "picture")}
            />
          )
        ) : m.checkingEdit && m.isConnected && !loading ? (
          <Skel className="mt-5 h-[128px] !rounded-card" />
        ) : null}

        {isMyAddress && !loading ? (
          <Link to={`/primary?name=${encodeURIComponent(m.name)}`} className="press mt-4 flex items-center gap-3 rounded-box bg-butter p-4">
            <Art e="⭐" size={44} />
            <span className="min-w-0 flex-1">
              <span className="t-h3 block">{primaryOn ? "It's your primary name" : "Set it as your primary name"}</span>
              <span className="t-small block">{primaryOn ? "See where it's set" : `Apps then show ${m.name} for your wallet`}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-soft" strokeWidth={2.6} />
          </Link>
        ) : null}

        {loading ? (
          <SectionsSkeleton />
        ) : p ? (
          empty ? (
            canEdit ? null : mine ? (
              <Empty mood="wave" title="Nothing here yet" className="!pb-2" />
            ) : (
              <Empty mood="think" title="Nothing here yet" body={m.data?.noResolver ? `${m.name} isn't set up to hold a profile yet.` : `${m.name} hasn't set up a profile.`} action={<Holders m={m} />} />
            )
          ) : (
            <>
              <LinksShelf p={p} />
              <SiteShelf p={p} name={m.name} />
              <PayShelf p={p} m={m} />
              <OtherShelf p={p} />
            </>
          )
        ) : null}

        {!canEdit && m.editBlock?.kind !== "checking" ? (
          <EditNote className="mt-6" />
        ) : null}

        <PublishDock group="records" />
      </div>
    </Screen>
  )
}
