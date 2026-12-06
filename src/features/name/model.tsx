import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useConnection } from "wagmi"
import type { Address } from "viem"
import { type AccountKind, useRecord, recordQueryKey } from "@/hooks/useRecord"
import { useBasename } from "@/hooks/useBasename"
import { BASE_CHAIN, baseClient, isBasename } from "@/lib/ens/basenames"
import { forgetBigName, hasBigName, waitForIndexer } from "@/lib/ens/bigname"
import { useNameOwner } from "@/hooks/useNameOwner"
import { useRenewInfo } from "@/hooks/useRenew"
import { isEthSecondLevel } from "@/lib/ens/renew"
import { useProfile } from "@/hooks/useProfile"
import { usePrimaryNamesFor } from "@/hooks/usePrimaryNames"
import { targetForCoin } from "@/lib/ens/primary"
import { useResolverLinks, linksQueryKey } from "@/hooks/useResolverLinks"
import { effectiveRecord, forgetResolverLinks, siblingsOf } from "@/lib/ens/links"
import { useResolverRoles } from "@/hooks/useResolverRoles"
import { adminBitsFor } from "@/lib/ens/roles"
import { usePublishAuthority } from "@/hooks/usePublishAuthority"
import { useDrafts } from "@/hooks/useDrafts"
import { chainById, DEFAULT_RECORDS_CHAIN } from "@/lib/ens/chains"
import type { PublishPlan } from "@/lib/ens/write"
import { type PublishGroup, usePublisher } from "@/hooks/usePublisher"
import { type ProofStatus, isOwned } from "@/lib/ensip28"
import { COIN_TYPE_DEFAULT, chainIdForCoinType, decodeValue, defFromId } from "@/lib/records"
import { fmtDate, sameAddr, shortAddr } from "@/lib/format"
import { chainName, recordTitle } from "./profile/site"

export type { PublishGroup }
/** A wallet on the record as shown: onchain rows merged with local drafts and removals. */
export type WalletRow = {
  chainId: number
  account: `0x${string}`
  kind: AccountKind
  status: ProofStatus | "draft" | "removing"
  reason: string
  expiresAt?: bigint
  /** present when the row is a local draft or a pending removal */
  pending?: "add" | "remove"
}

/** One change waiting to be published, discardable where it was staged. */
export type PendingRow = {
  key: string
  status: "draft" | "removing"
  label: string
  /** when the label is a wallet */
  address?: string
  detail: string
  /** a red warning after the detail */
  warn?: string
  tabular?: boolean
  onDiscard: () => void
}

/** Where a group's transaction is. */
/** the record kinds the profile editor writes, as a key may open them */
export type EditKind = "text" | "address" | "contenthash" | "abi" | "interface"

export type PublishState = {
  sending: boolean
  mining: boolean
  blocked: boolean
  txHash?: `0x${string}`
  mined: boolean
  /** published, and waiting for the indexer to reach its block before the lists show it */
  catchingUp: boolean
}

/** Why the connected wallet can't edit this name, most important reason first. */
export type EditBlock = {
  kind: "expired" | "gone" | "connect" | "not-yours" | "no-resolver" | "unsupported" | "checking"
  art: string
  tone: "err" | "wait" | "info"
  title: string
  body?: string
  /** the wallet that owns the name, for "not-yours" */
  owner?: Address | null
}

/**
 * Everything the name's mini apps share, computed once per name: its records, owner, profile,
 * wallets on the record, shared-profile links, access roles, what the connected wallet may do,
 * the staged drafts per group and the publisher that sends them. Read it with `useName()`.
 */
function useNameModel(name: string) {
  const recordsChain = DEFAULT_RECORDS_CHAIN
  // a Basename's records live on Base: edits go to its resolver there, by its owner there
  const basename = isBasename(name)
  const writeChain = basename ? chainById(BASE_CHAIN.id)! : recordsChain
  const recordsChainId = recordsChain.chain.id
  const explorer = writeChain.explorer

  const record = useRecord(name, recordsChainId)
  const owner = useNameOwner(name, recordsChainId)
  const drafts = useDrafts(name, recordsChainId)
  const { address, isConnected } = useConnection()
  const qc = useQueryClient()

  const data = record.data
  const auth = (needs: Parameters<typeof usePublishAuthority>[7]) =>
    usePublishAuthority(name, recordsChainId, data?.resolver, data?.capabilities, address, owner.data?.owner, owner.data?.manager, needs)
  // each group publishes its own transaction, so each asks for exactly the roles its writes need
  const stagedKinds = React.useMemo(() => new Set(Object.keys(drafts.records).map((id) => defFromId(id)?.kind)), [drafts.records])
  const stagedTextKeys = React.useMemo(() => Object.keys(drafts.records).filter((id) => id.startsWith("text:")).map((id) => id.slice(5)), [drafts.records])
  const adminBits = drafts.access.reduce((acc, c) => acc | adminBitsFor(c), 0n)
  const accountsAuthority = auth({ data: true })
  const stagedCoins = React.useMemo(() => Object.keys(drafts.records).map((id) => defFromId(id)).filter((d) => d?.kind === "address").map((d) => Number(d!.arg)), [drafts.records])
  const recordsAuthority = auth({
    data: stagedKinds.has("data"),
    text: stagedKinds.has("text"),
    addr: stagedKinds.has("address"),
    textKeys: stagedTextKeys,
    coins: stagedCoins,
    contenthash: stagedKinds.has("contenthash"),
    abi: stagedKinds.has("abi"),
    interface: stagedKinds.has("interface"),
  })
  const accessAuthority = auth({ adminBits: adminBits ? adminBits.toString() : undefined })
  const linkAuthority = auth({ link: true })
  // may the connected wallet change any profile record? (v1: owner or manager; v2: a text or address role)
  // the record kinds the profile editor writes, and whether this wallet holds a key for each kind whole
  const editTextAuthority = auth({ text: true })
  const editAddrAuthority = auth({ addr: true })
  const editSiteAuthority = auth({ contenthash: true })
  const editAbiAuthority = auth({ abi: true })
  const editIfaceAuthority = auth({ interface: true })
  const wholeChecks = [
    ["text", editTextAuthority],
    ["address", editAddrAuthority],
    ["contenthash", editSiteAuthority],
    ["abi", editAbiAuthority],
    ["interface", editIfaceAuthority],
  ] as const
  const l2 = useBasename(name, address)
  const l2Target = l2.data
  // who holds keys on the resolver (ENSv2), from the indexer
  const roles = !!data?.capabilities?.roles
  const resolverRoles = useResolverRoles(recordsChainId, data?.resolver, roles)
  const ownerish = sameAddr(owner.data?.owner, address) || sameAddr(owner.data?.manager, address)
  /**
   * What a key holder (not the owner or manager) may edit on an ENSv2 resolver: the kinds it holds a
   * key for whole, and the single records it holds keys for (one text key, one coin; from the
   * indexer), those not already covered by a whole kind. Null for owners, managers and everyone else.
   */
  const keyScope = React.useMemo(() => {
    if (basename || !roles || ownerish || !address) return null
    const whole = wholeChecks.filter(([, a]) => a.data?.canPublish).map(([k]) => k as EditKind)
    const mine = (resolverRoles.data ?? []).filter((r) => r.resource !== "0" && sameAddr(r.address, address))
    const textKeys = whole.includes("text") ? [] : [...new Set(mine.filter((r) => r.record?.kind === "text" && r.record.key && r.powers.includes("set_text")).map((r) => r.record!.key!))]
    const coins = whole.includes("address") ? [] : [...new Set(mine.filter((r) => r.record?.kind === "address" && r.record.coinType !== undefined && r.powers.includes("set_addr")).map((r) => r.record!.coinType!))]
    return whole.length || textKeys.length || coins.length ? { whole, textKeys, coins } : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basename, roles, ownerish, address, resolverRoles.data, ...wholeChecks.map(([, a]) => a.data?.canPublish)])
  /** may the connected wallet edit this record? everything, unless it's a key holder: then what its keys open */
  const mayEdit = (id: string) => {
    if (!keyScope) return true
    const def = defFromId(id)
    if (!def) return false
    if ((keyScope.whole as string[]).includes(def.kind)) return true
    if (def.kind === "text") return keyScope.textKeys.includes(def.arg as string)
    if (def.kind === "address") return keyScope.coins.includes(Number(def.arg))
    return false
  }
  const canEditProfile = basename ? !!l2Target?.canWrite : wholeChecks.some(([, a]) => a.data?.canPublish) || !!keyScope
  const checkingEdit = basename ? l2.isLoading : wholeChecks.some(([, a]) => a.isLoading) || (roles && !!address && resolverRoles.isLoading)
  const canPublishAccounts = accountsAuthority.data?.canPublish ?? false
  // while Base is being asked, don't call the name uneditable: the permission check shows instead
  const profileWritable = basename ? l2.isLoading || !!l2Target?.writable : !!data?.capabilities?.profileWrite
  const isOwnerOrManager = sameAddr(owner.data?.owner, address) || sameAddr(owner.data?.manager, address) || (basename && sameAddr(l2Target?.owner, address))
  const ownerAddr = (basename ? l2Target?.owner : null) ?? owner.data?.owner ?? null
  // an ENSv2 manager is only worth naming when it's another wallet
  const managerAddr = !basename && owner.data?.manager && !sameAddr(owner.data.manager, ownerAddr) ? owner.data.manager : null
  const notYours = !checkingEdit && !canEditProfile && !isOwnerOrManager && owner.data !== undefined

  const renewInfo = useRenewInfo(isEthSecondLevel(name) ? name : null)
  const expired = renewInfo.data && (renewInfo.data.status === "grace" || renewInfo.data.status === "expired") ? renewInfo.data : null
  const whoCanEdit = `Only the owner${data?.capabilities?.roles ? " or a wallet with a key" : owner.data?.manager ? " or manager" : ""} can edit.`
  const ownerBlock: EditBlock = { kind: "not-yours", art: "🔒", tone: "info", title: ownerAddr ? `Owned by ${shortAddr(ownerAddr)}` : "Owned by another wallet", body: whoCanEdit, owner: ownerAddr }
  const unregistered = renewInfo.data?.status === "unregistered"
  const editBlock: EditBlock | null = unregistered
    ? { kind: "gone", art: "🌱", tone: "info", title: `${name} isn't registered`, body: "Anyone can register it in the ENS App." }
    : expired
    ? expired.status === "grace"
      ? { kind: "expired", art: "⌛", tone: "err", title: `Grace period · extend by ${fmtDate(expired.graceEnds!).replace(/ /g, "\u00a0")}`, body: `It expired on ${fmtDate(expired.expiry!).replace(/ /g, "\u00a0")}.` }
      : { kind: "gone", art: "⌛", tone: "err", title: `${name} expired on ${fmtDate(expired.expiry!)}`, body: "It's too late to extend it." }
    : !isConnected
      ? { kind: "connect", art: "👛", tone: "info", title: `Is ${name} yours?`, body: "Connect the wallet that owns it to edit." }
      : notYours
        ? ownerBlock
        : data?.noResolver
          ? { kind: "no-resolver", art: "🛠️", tone: "info", title: `${name} isn't set up for a profile yet`, body: "Set it up in the ENS App, then edit it here." }
          : !profileWritable
            ? { kind: "unsupported", art: "🔒", tone: "info", title: basename ? "This Basename's profile can't be edited here" : "This name's profile can't be edited here" }
            : checkingEdit
              ? { kind: "checking", art: "⏳", tone: "wait", title: "Checking permissions…" }
              : !canEditProfile
                ? ownerBlock
                : null

  const hasLinks = !!data?.capabilities?.links
  const hasRoles = !!data?.capabilities?.roles
  const isV2 = !!data?.capabilities && (data.capabilities.writeFlavour === "name" || data.capabilities.canModifyName || !!data.capabilities.roles)
  const publisher = usePublisher(
    name,
    writeChain.chain.id,
    basename ? l2Target?.resolver : data?.resolver,
    basename ? { data: "node", profile: l2Target?.flavour ?? "node" } : { data: data?.capabilities?.writeFlavour ?? "node", profile: data?.capabilities?.profileWrite ?? "node" }
  )
  const [catching, setCatching] = React.useState<PublishGroup | null>(null)
  const stateFor = (group: PublishGroup): PublishState => ({
    sending: publisher.sending && publisher.active === group,
    mining: publisher.mining && publisher.active === group,
    blocked: publisher.busy && publisher.active !== group,
    txHash: publisher.active === group ? publisher.txHash : undefined,
    mined: publisher.active === group && publisher.mined,
    catchingUp: catching === group,
  })
  const links = useResolverLinks(name, recordsChainId, data?.resolver, hasLinks)
  const siblings = React.useMemo(() => siblingsOf(links.data?.rows, name), [links.data, name])
  // on ENSv2 the profile may be shared and the indexer may lag a link: read values from the chain
  const profile = useProfile(name, recordsChainId, Object.keys(drafts.records), basename && l2Target?.resolver && l2Target.readable ? { l2: { client: baseClient(), resolver: l2Target.resolver } } : { chainFirst: hasLinks, keyNames: siblings })
  const canLink = hasLinks && !!linkAuthority.data?.canPublish
  const defaultRecordId = links.data?.rows.find((r) => r.isDefault)?.recordId ?? "0"
  const myRecordId = effectiveRecord(links.data?.rows.find((r) => !r.isDefault && r.name === name), defaultRecordId)
  // can the connected wallet administer the three record kinds the grant sheet offers?
  const grantAdminNeeds = { adminBits: adminBitsFor({ account: "0x0000000000000000000000000000000000000000", resource: "0", roleBitmap: ((1n << 0n) | (1n << 4n) | (1n << 24n)).toString(), revoke: false, scope: "" }).toString() }
  const adminAuthority = usePublishAuthority(name, recordsChainId, data?.resolver, data?.capabilities, address, owner.data?.owner, owner.data?.manager, grantAdminNeeds)
  const canAdmin = hasRoles && !!adminAuthority.data?.canPublish
  /** still finding out whether the wallet may give keys or link names */
  const checkingAdmin = hasRoles && !!address && adminAuthority.isLoading
  const checkingLink = hasLinks && !!address && linkAuthority.isLoading

  // wallets on the record: onchain rows merged with local drafts and removals
  const walletRows: WalletRow[] = React.useMemo(() => {
    if (!data) return []
    const out: WalletRow[] = []
    for (const ch of data.chains) {
      for (const a of ch.accounts) {
        const removing = drafts.removals.some((r) => r.chainId === a.chainId && sameAddr(r.account, a.account))
        const draft = drafts.adds.find((d) => d.chainId === a.chainId && sameAddr(d.account, a.account))
        out.push({
          chainId: a.chainId,
          account: a.account,
          kind: draft?.kind ?? a.kind,
          status: removing ? "removing" : draft ? "draft" : a.check.status,
          reason: removing ? "Removed when published" : draft ? "Signed, not published" : a.check.reason,
          expiresAt: draft ? BigInt(draft.expiresAt) : a.check.expiresAt,
          pending: removing ? "remove" : draft ? "add" : undefined,
        })
      }
    }
    for (const d of drafts.adds) {
      if (out.some((r) => r.chainId === d.chainId && sameAddr(r.account, d.account))) continue
      out.push({ chainId: d.chainId, account: d.account, kind: d.kind, status: "draft", reason: "Signed, not published", expiresAt: BigInt(d.expiresAt), pending: "add" })
    }
    return out.sort((x, y) => x.chainId - y.chainId || x.account.localeCompare(y.account))
  }, [data, drafts.adds, drafts.removals])

  const onChain = React.useMemo(() => data?.chains.flatMap((c) => c.accounts) ?? [], [data])
  const verified = React.useMemo(() => onChain.filter((a) => isOwned(a.check.status)), [onChain])
  // payment address ↔ verified wallet, bound to the chain the consent names
  const consentedKeys = React.useMemo(() => new Set(verified.map((a) => `${a.chainId}:${a.account.toLowerCase()}`)), [verified])
  const consented = (coinType: number, addr: string) => {
    // the default address stands for every EVM chain: a consent on any chain marks it
    if (coinType === COIN_TYPE_DEFAULT) return verified.some((a) => a.account.toLowerCase() === addr.toLowerCase())
    const chainId = coinType === 60 ? 1 : chainIdForCoinType(coinType)
    return chainId !== null && consentedKeys.has(`${chainId}:${addr.toLowerCase()}`)
  }
  // does each payment address point back at this name as its primary, per chain?
  const cardAddresses = React.useMemo(() => [...new Set((profile.data?.addresses ?? []).filter((a) => a.evm).map((a) => a.address.toLowerCase() as Address))], [profile.data])
  const primaryQueries = usePrimaryNamesFor(cardAddresses, recordsChainId)
  const primaryFor = (coinType: number, addr: string): string | null => {
    const i = cardAddresses.indexOf(addr.toLowerCase() as Address)
    const rows = i >= 0 ? primaryQueries[i]?.data : undefined
    const target = targetForCoin(coinType, recordsChainId)
    if (!rows || !target) return null
    const row = rows.find((r) => r.target.kind === target.kind && r.target.chain.id === target.chain.id)
    return row && row.name === name ? target.label : null
  }
  const nextExpiry = verified.map((a) => a.check.expiresAt!).sort((a, b) => (a < b ? -1 : 1))[0]
  const chainCount = new Set(onChain.map((a) => a.chainId)).size
  const summary: "verified" | "expiring" | "expired" | null = record.isLoading || onChain.length === 0 ? null : verified.length === onChain.length ? "verified" : verified.length > 0 ? "expiring" : "expired"

  const refetchAll = () => {
    forgetBigName(name)
    forgetResolverLinks()
    qc.invalidateQueries({ queryKey: recordQueryKey(name, recordsChainId) })
    qc.invalidateQueries({ queryKey: ["profile", recordsChainId, name] })
    qc.invalidateQueries({ queryKey: ["resolver-roles", recordsChainId] })
    qc.invalidateQueries({ queryKey: linksQueryKey(recordsChainId, data?.resolver) })
    qc.invalidateQueries({ queryKey: ["history", recordsChainId, "name", name] })
  }
  // the staged changes go at once (they're onchain now); the lists, read from the indexer, refresh
  // again once it has read the block, so a change doesn't vanish and come back a minute later
  const publishGroup = (group: PublishGroup, plan: PublishPlan) =>
    publisher.publish(group, plan, (block) => {
      drafts.clearGroup(group)
      refetchAll()
      if (!hasBigName(recordsChainId)) return
      setCatching(group)
      void waitForIndexer(recordsChainId, block).then(() => {
        refetchAll()
        setCatching((g) => (g === group ? null : g))
      })
    })

  function publishAccounts() {
    if (!data || !data.resolver) return
    const plan: PublishPlan = { listings: {}, proofs: [], removals: drafts.removals }
    const chainIds = new Set<number>([...data.chains.map((c) => c.chainId), ...drafts.adds.map((d) => d.chainId)])
    for (const chainId of chainIds) {
      const existing = data.chains.find((c) => c.chainId === chainId)?.accounts.map((a) => a.account) ?? []
      const kept = existing.filter((a) => !drafts.removals.some((r) => r.chainId === chainId && sameAddr(r.account, a)))
      const added = drafts.adds.filter((d) => d.chainId === chainId).map((d) => d.account)
      const merged: Address[] = [...kept]
      for (const a of added) if (!merged.some((m) => sameAddr(m, a))) merged.push(a)
      plan.listings[chainId] = merged
    }
    plan.proofs = drafts.adds.map((d) => ({ chainId: d.chainId, account: d.account, expiresAt: BigInt(d.expiresAt), signature: d.signature }))
    if (drafts.accountCount === 0) plan.listings = {}
    void publishGroup("accounts", plan)
  }
  const empty: PublishPlan = { listings: {}, proofs: [], removals: [] }
  const publish: Record<PublishGroup, () => void> = {
    accounts: publishAccounts,
    records: () => void publishGroup("records", { ...empty, records: drafts.records }),
    access: () => void publishGroup("access", { ...empty, access: drafts.access }),
    links: () => void publishGroup("links", { ...empty, links: drafts.links }),
  }

  const pending: Record<PublishGroup, PendingRow[]> = {
    accounts: [
      ...drafts.adds.map((d) => ({ key: `a:${d.chainId}:${d.account}`, status: "draft" as const, label: shortAddr(d.account, 6), address: d.account, detail: `${chainName(chainById(d.chainId)?.label ?? "")} · valid until ${fmtDate(BigInt(d.expiresAt))}`, tabular: true, onDiscard: () => drafts.dropDraft(d) })),
      ...drafts.removals.map((r) => ({ key: `r:${r.chainId}:${r.account}`, status: "removing" as const, label: shortAddr(r.account, 6), address: r.account, detail: `${chainName(chainById(r.chainId)?.label ?? "")} · remove`, tabular: true, onDiscard: () => drafts.unmarkRemoval(r) })),
    ],
    records: Object.entries(drafts.records).flatMap(([id, value]) => {
      const def = defFromId(id)
      if (!def) return []
      const clearing = value === "" || value === "0x"
      const label = def.kind === "address" ? `${recordTitle(def, recordsChainId)} address` : recordTitle(def, recordsChainId)
      const shown = clearing ? "clear" : decodeValue(def, value)
      return [{ key: `rec:${id}`, status: clearing ? ("removing" as const) : ("draft" as const), label, detail: def.kind === "address" && !clearing && shown.length > 20 ? shortAddr(shown, 6) : shown, tabular: def.kind === "address", onDiscard: () => drafts.setRecord(id, null) }]
    }),
    access: drafts.access.map((c) => ({ key: `g:${c.account}:${c.resource}:${c.revoke}`, status: c.revoke ? ("removing" as const) : ("draft" as const), label: `${c.revoke ? "Take key from" : "Give key to"} ${shortAddr(c.account, 6)}`, detail: c.scope, warn: c.warn, onDiscard: () => drafts.dropAccess(c) })),
    links: drafts.links.map((l) => ({ key: `l:${l.sourceName}`, status: l.recordId === "0" ? ("removing" as const) : ("draft" as const), label: l.recordId === "0" ? "Stop sharing" : "Share profile", detail: l.scope, onDiscard: () => drafts.dropLink(l) })),
  }
  /** may the connected wallet publish this group, and can the resolver take it at all */
  const can: Record<PublishGroup, { allowed: boolean; checking: boolean; capable: boolean; incapable?: string }> = {
    accounts: { allowed: canPublishAccounts, checking: accountsAuthority.isLoading, capable: !!data?.supportsData, incapable: "This name can't hold proven wallets." },
    records: { allowed: basename ? canEditProfile : recordsAuthority.data?.canPublish ?? false, checking: basename ? l2.isLoading : recordsAuthority.isLoading, capable: profileWritable, incapable: basename ? (l2Target?.resolver ? "This Basename's profile can't be edited here." : `${name} isn't set up for a profile on Base yet.`) : data?.noResolver ? `${name} isn't set up for a profile yet.` : "This name's profile can't be edited here." },
    access: { allowed: accessAuthority.data?.canPublish ?? false, checking: accessAuthority.isLoading, capable: hasRoles },
    links: { allowed: canLink, checking: linkAuthority.isLoading, capable: hasLinks },
  }

  return {
    name,
    recordsChain,
    /** where this name's edits are written: Base for a Basename, else the records chain */
    writeChain,
    basename,
    recordsChainId,
    explorer,
    address,
    isConnected,
    record,
    data,
    owner,
    /** who holds the name (a Basename's owner on Base), and its manager when that's another wallet */
    ownerAddr,
    managerAddr,
    drafts,
    profile,
    links,
    siblings,
    resolverRoles,
    renewInfo,
    expired,
    editBlock,
    canEditProfile,
    /** may the connected wallet edit this record (false outside the keys it holds for single records) */
    mayEdit,
    /** a key holder's reach: the kinds it holds whole and the single records it holds keys for */
    keyScope,
    checkingEdit,
    profileWritable,
    isOwnerOrManager,
    canAddAccount: !!data?.supportsData,
    hasLinks,
    hasRoles,
    isV2,
    canLink,
    canAdmin,
    checkingAdmin,
    checkingLink,
    defaultRecordId,
    myRecordId,
    stagedTextKeys,
    walletRows,
    onChain,
    verified,
    consented,
    primaryFor,
    primaryLoading: primaryQueries.some((q) => q.isLoading),
    cardAddresses,
    nextExpiry,
    chainCount,
    summary,
    publisher,
    stateFor,
    publish,
    pending,
    can,
    refetchAll,
  }
}

export type NameModel = ReturnType<typeof useNameModel>
const Ctx = React.createContext<NameModel | null>(null)

/** Provides the name model to every mini app under /:name. */
function NameProvider({ name, children }: { name: string; children: React.ReactNode }) {
  const model = useNameModel(name)
  return <Ctx.Provider value={model}>{children}</Ctx.Provider>
}

/** The current name's shared state. Only inside /:name screens. */
function useName(): NameModel {
  const m = React.useContext(Ctx)
  if (!m) throw new Error("useName() outside a name screen")
  return m
}

export { NameProvider, useName }
