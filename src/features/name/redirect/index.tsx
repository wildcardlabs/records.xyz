import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Art, Btn, Danger, Empty, Field, Icon, Note, Screen, Skel, Switch, TopBar } from "@/kit"
import { award, cheer } from "@/game"
import { CONTENTHASH_ID, REDIRECT_CONTENTHASH, URL_ID, cleanDestination, isRedirect, limoLink } from "@/lib/ens/redirect"
import { contenthashDef, decodeValue } from "@/lib/records"
import { EditNote } from "../EditNote"
import { PublishDock } from "../PublishDock"
import { useName } from "../model"

const host = (u: string) => {
  try {
    return new URL(u).host
  } catch {
    return u
  }
}

/**
 * Redirect: send visitors of name.eth to a site you already have. Turning it on points the name's
 * contenthash at namepoint's redirect page and saves the destination in its `url` record (the same
 * record as the profile's website); changing where it goes is editing that record; turning it off
 * clears the contenthash and keeps the destination.
 */
export default function RedirectApp() {
  const m = useName()
  const values = m.profile.set?.values
  const loading = m.profile.isLoading || m.record.isLoading
  const currentCh = values?.[CONTENTHASH_ID] ?? null
  const currentUrl = values?.[URL_ID] ?? ""
  const liveNow = isRedirect(currentCh)
  const otherSite = !!currentCh && currentCh !== "0x" && !liveNow
  const canEdit = !m.editBlock
  // only .eth names on Ethereum: eth.limo serves .eth, and the redirect page can't follow a Basename's offchain lookup
  const supported = m.name.endsWith(".eth") && !m.basename

  const staged = m.drafts.records
  const [on, setOn] = useState(false)
  const [dest, setDest] = useState("")
  const ready = useRef(false)
  // start from what is staged, else from what is onchain, once it has loaded
  useEffect(() => {
    if (ready.current || loading || !values) return
    ready.current = true
    const stagedCh = staged[CONTENTHASH_ID]
    setOn(stagedCh !== undefined ? isRedirect(stagedCh) : liveNow)
    setDest(staged[URL_ID] ?? currentUrl)
  }, [loading, values, staged, liveNow, currentUrl])

  const cleaned = cleanDestination(dest)
  const destError = dest.trim() && !cleaned ? "Use a web address, like jesse.xyz or https://…" : on && !dest.trim() ? "Where should it go?" : null

  // keep the staged changes in step with the switch and the field (the publish dock below sends them)
  const { setRecord } = m.drafts
  useEffect(() => {
    if (!ready.current || !canEdit || !supported) return
    const t = setTimeout(() => {
      if (cleaned && cleaned !== currentUrl) setRecord(URL_ID, cleaned)
      else if (staged[URL_ID] !== undefined && (!cleaned || cleaned === currentUrl)) setRecord(URL_ID, null)
      const wantCh = on && cleaned ? REDIRECT_CONTENTHASH : !on && liveNow ? "0x" : null
      const needed = wantCh !== null && !(wantCh === REDIRECT_CONTENTHASH && liveNow)
      if (needed && staged[CONTENTHASH_ID] !== wantCh) setRecord(CONTENTHASH_ID, wantCh)
      else if (!needed && staged[CONTENTHASH_ID] !== undefined) setRecord(CONTENTHASH_ID, null)
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, cleaned, currentUrl, liveNow, canEdit, supported])

  // celebrate when a publish that turned the redirect on lands
  const sentOn = useRef(false)
  if (staged[CONTENTHASH_ID] !== undefined) sentOn.current = isRedirect(staged[CONTENTHASH_ID])
  const state = m.stateFor("records")
  const [justLive, setJustLive] = useState(false)
  const seen = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (state.mined && state.txHash && seen.current !== state.txHash) {
      seen.current = state.txHash
      if (sentOn.current) {
        setJustLive(true)
        award("signpost")
        cheer()
      }
    }
  }, [state.mined, state.txHash])

  const siteName = useMemo(() => (otherSite && currentCh ? decodeValue(contenthashDef, currentCh) : ""), [otherSite, currentCh])
  const link = limoLink(m.name)
  const share = async () => {
    if (typeof navigator.share === "function" && window.matchMedia?.("(pointer: coarse)").matches) {
      await navigator.share({ title: m.name, url: link }).catch(() => {})
      return
    }
    await navigator.clipboard?.writeText(link)
    toast.success("Link copied")
  }

  if (!supported) {
    return (
      <Screen>
        <TopBar title="Redirect" art="🪧" sub={m.name} back={`/${m.name}`} />
        <div className="col">
          <Empty mood="think" title="Redirects need a .eth name on Ethereum" body={m.basename ? "Basenames live on Base, where the redirect page can't read them yet." : "eth.limo, which opens the redirect in any browser, only serves .eth names."} />
        </div>
      </Screen>
    )
  }

  const status = liveNow ? (currentUrl ? `${m.name} → ${host(currentUrl)}` : `${m.name} is on, but has no destination yet`) : "Off. Visitors see nothing at this name."
  return (
    <Screen>
      <TopBar title="Redirect" art="🪧" sub={m.name} back={`/${m.name}`} />
      <div className="col">
        {/* where the name goes now */}
        <section className="card mt-1 flex items-center gap-4 p-5">
          <Art e="🪧" size={64} className={liveNow ? "animate-floaty" : "opacity-60 grayscale"} />
          <div className="min-w-0 flex-1">
            <div className="t-h2">{loading ? "Checking…" : liveNow ? "Redirect is on" : "Redirect is off"}</div>
            {loading ? <Skel className="mt-2 h-4 w-48" /> : <p className="t-body mt-1">{status}</p>}
          </div>
        </section>

        {liveNow && currentUrl && !justLive ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn size="sm" tone="white" href={link}>
              <Art e="🚀" size={20} /> Open {m.name}.limo
            </Btn>
            <Btn size="sm" tone="white" onClick={share}>
              <Icon name="link" className="text-[18px]" /> Share link
            </Btn>
          </div>
        ) : null}

        {justLive ? (
          <Note tone="ok" art="🎉" className="mt-4" title={`${m.name} now goes to ${host(cleaned ?? currentUrl)}`} action={
            <div className="flex flex-wrap gap-2">
              <Btn size="sm" href={link}>Open {m.name}.limo</Btn>
              <Btn size="sm" tone="white" onClick={share}>Share link</Btn>
            </div>
          }>
            eth.limo can take a few minutes to catch up.
          </Note>
        ) : null}

        {!canEdit ? <EditNote className="mt-5" /> : null}

        {/* the controls */}
        <section className={`card mt-5 p-5 ${!canEdit ? "pointer-events-none opacity-60" : ""}`} aria-disabled={!canEdit}>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="t-h3">Send visitors to my site</div>
              <div className="t-small mt-0.5">Anyone who opens {m.name} lands on it</div>
            </div>
            <Switch label="Redirect" on={on} onChange={setOn} disabled={!canEdit || loading} />
          </div>
          <Field
            className="mt-5"
            label="Destination"
            placeholder="jesse.xyz"
            value={dest}
            onChange={(e) => setDest(e.target.value)}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            error={destError}
            hint="Also your profile's website. Change either one and both follow."
            disabled={!canEdit}
          />
        </section>

        {on && otherSite ? (
          <Danger className="mt-4" title={`This replaces ${m.name}'s onchain site`}>
            It currently opens {siteName.length > 40 ? `${siteName.slice(0, 36)}…` : siteName}. Publishing points it at the redirect instead.
          </Danger>
        ) : null}

        <PublishDock group="records" />

        <p className="t-small mt-8 px-1 pb-2 text-center">
          The redirect page is pinned on IPFS and reads the destination from {m.name} on every visit, so changing where it goes later costs just one record. Same page as{" "}
          <a className="font-semibold underline decoration-faint underline-offset-2 hover:text-primary" href="https://github.com/stevegachau/namepoint" target="_blank" rel="noreferrer">namepoint</a>.
        </p>
      </div>
    </Screen>
  )
}
