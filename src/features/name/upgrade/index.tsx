import { useQuery } from "@tanstack/react-query"
import { useEffect } from "react"
import { Addr, Art, Btn, Chip, Empty, Facts, Note, Screen, Skel, TopBar, TxSteps, type TxPhase } from "@/kit"
import { award, cheer, sfx } from "@/game"
import { publicClient } from "@/lib/ens/clients"
import { type UpgradeBlock, type UpgradePlan, checkUpgrade } from "@/lib/ens/upgrade"
import { type RecordDef, defFromId } from "@/lib/records"
import { fmtDate } from "@/lib/format"
import { ConnectCard } from "@/features/primary/bits"
import { useName } from "../model"
import { useUpgrade } from "./useUpgrade"

const ENS_APP = (name: string) => `https://app.ens.domains/${name}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** a record as people know it: "Avatar", "X", "Ethereum address", "Content" */
const recordName = (d: RecordDef) => (d.kind === "address" ? `${cap(d.longName ?? d.label)} address` : cap(d.label))

/**
 * Upgrade to ENSv2: check the name can move, say exactly what moves with it and what doesn't, then
 * move it (lib/ens/upgrade). Only the wallet holding the name's token can; names this doesn't handle
 * (locked, with subnames) are pointed at the ENS app.
 */
export default function UpgradeApp() {
  const m = useName()
  const account = m.address
  const check = useQuery({
    queryKey: ["upgrade-check", m.name, account],
    queryFn: () => checkUpgrade(publicClient(1), m.name, account!),
    enabled: !!account,
    staleTime: 15_000,
    retry: 1,
  })
  const { flow, upgrade, reset } = useUpgrade(m.name)

  useEffect(() => {
    if (flow.kind !== "done") return
    sfx.yay()
    cheer()
    award("upgraded")
  }, [flow.kind])

  return (
    <Screen>
      <TopBar title="Upgrade to ENSv2" sub={m.name} art="🌟" />
      <div className="col">
        {!m.isConnected ? (
          <ConnectCard art="🌟" title={`Upgrade ${m.name}`} body="Connect the wallet that holds it.">
            <span className="flex items-center gap-2">
              <span className="pill text-soft">ENSv1</span>
              <span className="text-title3 font-bold text-primary">→</span>
            </span>
            <span className="pill animate-popin [animation-delay:.3s]"><Art e="🌟" size={22} /> ENSv2</span>
          </ConnectCard>
        ) : flow.kind === "done" ? (
          <Empty
            art="🌟"
            title={`${m.name} is on ENSv2!`}
            action={<Btn to={`/${m.name}`}>Open {m.name}</Btn>}
          />
        ) : check.isLoading ? (
          <div className="card mt-1 grid gap-3 p-5">
            <Skel className="h-6 w-2/3" />
            <Skel className="h-4 w-full" />
            <Skel className="h-24 w-full" />
          </div>
        ) : check.isError || !check.data ? (
          <Empty mood="sad" title="Couldn't check this name" action={<Btn tone="white" onClick={() => void check.refetch()}>Try again</Btn>} />
        ) : check.data.kind === "upgraded" ? (
          <Empty art="🌟" title={`${m.name} is already on ENSv2`} action={<Btn to={`/${m.name}`}>Open {m.name}</Btn>} />
        ) : check.data.kind === "blocked" ? (
          <Blocked name={m.name} block={check.data.block} onRetry={() => void check.refetch()} />
        ) : flow.kind === "sending" || flow.kind === "failed" ? (
          <Sending flow={flow} explorer={m.explorer} onRetry={() => { reset(); void check.refetch() }} />
        ) : (
          <Ready plan={check.data.plan} onUpgrade={() => { sfx.pop(); void upgrade((check.data as { plan: UpgradePlan }).plan) }} />
        )}
      </div>
    </Screen>
  )
}

/** What moves with the name, the dates, and the button. */
function Ready({ plan, onUpgrade }: { plan: UpgradePlan; onUpgrade: () => void }) {
  const records = Object.keys(plan.records).map((id) => defFromId(id)).filter((d) => !!d)
  const steps = plan.shared && (!plan.shared.deployed || records.length) ? 2 : 1
  return (
    <>
      <section className="card mt-1 p-5">
        <div className="flex items-center gap-3">
          <Art e="🌟" size={52} />
          <h2 className="t-h2">Move {plan.name} to ENSv2</h2>
        </div>

        {plan.resolverKind === "custom" ? (
          <p className="t-small mt-4">Keeps its resolver, <Addr value={plan.oldResolver} /></p>
        ) : records.length ? (
          <div className="mt-4">
            <p className="t-small">{plan.shared?.deployed ? "Records move to your resolver" : "Records move to your new resolver"}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {records.map((d) => <Chip key={d.id} tone="info">{recordName(d)}</Chip>)}
            </div>
          </div>
        ) : null}

        <Facts
          className="mt-5"
          items={[
            { label: "Expires", value: fmtDate(plan.v1Expiry) },
            { label: "On ENSv2", value: <>{fmtDate(plan.expiry)} <span className="font-medium text-ok">+{bonusDays(plan)} days</span></> },
            { label: "Signatures", value: steps === 1 ? "1" : "1 or 2" },
          ]}
        />
      </section>

      {plan.dropped.length ? (
        <Note tone="wait" art="📦" className="mt-4" title="Not carried over">
          {plan.dropped.join(", ")}
        </Note>
      ) : null}
      {plan.manager ? (
        <Note tone="wait" art="🔑" className="mt-4" title="Manager loses access">
          <Addr value={plan.manager} />
        </Note>
      ) : null}
      <Note tone="info" art="↪️" className="mt-4" title="Can't be undone" />

      <Btn block size="lg" className="mt-5" onClick={onUpgrade}>
        <Art e="🌟" size={26} /> Upgrade {plan.name}
      </Btn>
    </>
  )
}

/** the days ENSv2's reservation adds to the v1 date (62 at launch) */
const bonusDays = (plan: UpgradePlan) => Math.round((plan.expiry - plan.v1Expiry) / 86_400)

function Sending({ flow, explorer, onRetry }: { flow: ReturnType<typeof useUpgrade>["flow"]; explorer?: string; onRetry: () => void }) {
  const step = flow.kind === "sending" ? flow.step : flow.kind === "failed" ? flow.step : undefined
  const phase: TxPhase = flow.kind === "failed" ? "failed" : step?.state ?? "sign"
  const title = !step ? "Upgrading" : step.what === "both" ? "Upgrading in one go" : step.what === "resolver" ? `Step ${step.index + 1} of ${step.total}: your resolver` : step.total > 1 ? `Step ${step.index + 1} of ${step.total}: the upgrade` : "Upgrading"
  return (
    <section className="card mt-1 grid gap-4 p-5">
      <p className="t-h3 text-center">{title}</p>
      <TxSteps phase={phase} hash={step?.hash} explorer={explorer} error={flow.kind === "failed" ? flow.error : undefined} />
      {flow.kind === "failed" ? (
        <Btn block onClick={onRetry}>Try again</Btn>
      ) : (
        <p className="t-small text-center">{step?.state === "mining" ? "You can leave this screen" : null}</p>
      )}
    </section>
  )
}

/** Why it can't move here, and where to go instead. */
function Blocked({ name, block, onRetry }: { name: string; block: UpgradeBlock; onRetry: () => void }) {
  const ensApp = <Btn tone="white" href={ENS_APP(name)}>Open in the ENS app</Btn>
  switch (block.why) {
    case "grace":
      return <Empty mood="think" title={`${name} has expired`} body={`Extend it by ${fmtDate(block.graceEnds)} first`} action={<Btn tone="butter" to={`/renew/${name}`}>Extend {name}</Btn>} />
    case "expired":
      return <Empty mood="sad" title={`${name} has expired`} action={<Btn to={`/register/${name}`}>See if it's free</Btn>} />
    case "not-holder":
      return <Empty mood="think" title="Only its holder can upgrade it" body={<>Held by <Addr value={block.holder} /></>} />
    case "locked":
      return <Empty mood="think" title={`${name} is locked`} body="Upgrade it in the ENS app." action={ensApp} />
    case "cannot-transfer":
      return <Empty mood="think" title={`${name} can't be moved`} body="A fuse blocks transfers." action={ensApp} />
    case "subnames":
      return <Empty mood="think" title={`${name} has ${block.count} ${block.count === 1 ? "subname" : "subnames"}`} body="Names with subnames can't upgrade here yet." action={ensApp} />
    case "subnames-unknown":
      return <Empty mood="sad" title="Couldn't check its subnames" action={<Btn tone="white" onClick={onRetry}>Try again</Btn>} />
    case "cannot-receive":
      return <Empty mood="think" title="This wallet can't hold ENSv2 names" action={ensApp} />
    case "not-reserved":
      return <Empty mood="think" title={`${name} can't be upgraded`} action={ensApp} />
  }
}
