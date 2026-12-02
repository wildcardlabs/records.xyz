import { useCallback, useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { type Address, type Hex, decodeErrorResult, erc20Abi } from "viem"
import { getWalletClient } from "wagmi/actions"
import { canBatch, sendBatch } from "@/lib/batch"
import { publicClient } from "@/lib/ens/clients"
import {
  REGISTER,
  type RegisterLimits,
  type Registration,
  approveCall,
  canHoldNames,
  commitCall,
  commitmentStatus,
  fetchLimits,
  makeCommitment,
  quoteRegistration,
  randomSecret,
  recordWrites,
  registerCall,
  registrarAbi,
  setupCall,
  sharedResolver,
} from "@/lib/ens/register"
import { asChainId, wagmiConfig } from "@/lib/wagmi"
import { onchainHash, safeWaiting } from "@/lib/safe"
import { type Pending, dropPending, pendingFor, savePending, updatePending } from "./store"

const MAINNET = 1
const client = () => publicClient(MAINNET)

/** what a wallet prompt is for */
export type What = "batch" | "approve" | "commit" | "setup" | "register"
export type Stage = { what: What; state: "sign" | "mining"; hash?: Hex }
export type Flow =
  | { kind: "idle" }
  | { kind: "committing"; stage: Stage }
  /** the commitment is on chain: ready from `readyAt` (local ms); the setup may run meanwhile */
  | { kind: "waiting"; readyAt: number; expiresAt: number }
  | { kind: "ready"; expiresAt: number }
  | { kind: "registering"; stage: Stage }
  | { kind: "expired" }
  | { kind: "done"; hash: Hex }

export type Setup = { state: "idle" | "sign" | "mining" | "done" | "failed"; hash?: Hex; error?: string }

export type StartInput = { name: string; label: string; owner: Address; duration: bigint; token: Address; amount: bigint; records: Record<string, string> }

const regOf = (p: Pending): Registration => ({ label: p.label, owner: p.owner, secret: p.secret, resolver: p.resolver, duration: BigInt(p.duration) })

function plain(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string; walk?: (f: (x: unknown) => boolean) => unknown }
  const msg = err.shortMessage ?? err.message?.split("\n")[0] ?? "Something went wrong"
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled in your wallet."
  if (/CommitmentTooNew/.test(msg)) return "It isn't ready yet. Wait a few more seconds."
  if (/CommitmentTooOld/.test(msg)) return "The wait ran out. Start again."
  if (/NameNotAvailable/.test(msg)) return "Someone else registered it first."
  if (/insufficient|exceeds balance/i.test(msg)) return "Not enough to pay for it."
  return msg.slice(0, 160)
}

/** a registrar revert, by name, in plain words */
function decodeRegistrarError(e: unknown): string | null {
  const data = (e as { walk?: (f: (x: unknown) => boolean) => unknown }).walk?.((x) => typeof (x as { data?: unknown }).data === "string") as { data?: Hex } | undefined
  if (!data?.data) return null
  try {
    const { errorName } = decodeErrorResult({ abi: registrarAbi, data: data.data })
    return plain(new Error(errorName))
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Registering one .eth name for the connected wallet. Before the wait: the approval (when the
 * allowance is short), the commitment and, where the wallet batches, the shared resolver with the
 * records, all in one prompt. Without batching, those go one by one and the resolver and records go
 * during the wait. After a minute of chain time: `register`. Every step is kept on the device, so
 * the flow picks up where it stopped.
 */
export function useRegister(name: string | null, owner: Address | undefined) {
  const qc = useQueryClient()
  const [flow, setFlow] = useState<Flow>({ kind: "idle" })
  const [setup, setSetup] = useState<Setup>({ state: "idle" })
  const [error, setError] = useState<string | null>(null)
  const limits = useRef<RegisterLimits | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  const getLimits = async () => (limits.current ??= await fetchLimits(client()))

  const wallet = async () => {
    const w = await getWalletClient(wagmiConfig, { chainId: asChainId(MAINNET) }).catch(() => null)
    if (!w || !owner) throw new Error("Connect your wallet first.")
    if ((await w.getChainId()) !== MAINNET) await w.switchChain({ id: MAINNET })
    return w
  }

  /** send one call and wait for it, reporting the stage */
  const send = async (what: What, call: { to: Address; data: Hex }, report: (s: Stage) => void) => {
    const w = await wallet()
    report({ what, state: "sign" })
    const hash = await onchainHash(wagmiConfig, await w.sendTransaction({ account: owner!, chain: w.chain, to: call.to, data: call.data }), safeWaiting)
    report({ what, state: "mining", hash })
    const receipt = await client().waitForTransactionReceipt({ hash })
    if (receipt.status !== "success") throw new Error("The transaction failed.")
    return hash
  }

  /** wait for the commitment to land, then count down to when `register` works */
  const watchCommitment = useCallback(async (p: Pending) => {
    const l = await getLimits()
    const commitment = makeCommitment(regOf(p))
    for (;;) {
      const status = await commitmentStatus(client(), commitment, l)
      if (!alive.current) return
      if (status.state === "none") {
        await sleep(3000)
        continue
      }
      const block = await client().getBlock()
      const offset = Number(block.timestamp) * 1000 - Date.now()
      const local = (chainSeconds: bigint) => Number(chainSeconds) * 1000 - offset
      if (status.state === "expired") return setFlow({ kind: "expired" })
      const at = await client().readContract({ address: REGISTER.registrar, abi: registrarAbi, functionName: "commitmentAt", args: [commitment] })
      updatePending(p.owner, p.name, { committedAt: String(at) })
      const expiresAt = local(BigInt(at) + l.maxCommitmentAge)
      if (status.state === "ready") return setFlow({ kind: "ready", expiresAt })
      // one second past the minimum keeps `register` out of the boundary block
      setFlow({ kind: "waiting", readyAt: local(status.readyAt + 1n), expiresAt })
      return
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** the resolver and records, when the batch didn't carry them */
  const runSetup = useCallback(
    async (p: Pending) => {
      if (p.setupDone) return setSetup({ state: "done" })
      try {
        setError(null)
        const resolver = await sharedResolver(client(), p.owner)
        if (resolver.address.toLowerCase() !== p.resolver.toLowerCase()) throw new Error("This registration was started for another resolver.")
        const call = setupCall(p.owner, resolver, recordWrites(p.name, p.owner, p.records))
        await send("setup", call, (s) => setSetup({ state: s.state, hash: s.hash }))
        updatePending(p.owner, p.name, { setupDone: true })
        setSetup({ state: "done" })
      } catch (e) {
        setSetup({ state: "failed", error: plain(e) })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [owner]
  )

  // pick up a registration under way for this name and wallet
  useEffect(() => {
    if (!name || !owner) return
    const p = pendingFor(owner, name)
    setError(null)
    setSetup({ state: p?.setupDone ? "done" : "idle" })
    if (!p) return setFlow({ kind: "idle" })
    if (!p.committedAt) {
      // committed, maybe: if it never landed this stays "none" and the person starts again
      void commitmentStatus(client(), makeCommitment(regOf(p)), { minCommitmentAge: 60n, maxCommitmentAge: 86_400n, minDuration: 0n }).then((s) => {
        if (s.state === "none") setFlow({ kind: "idle" })
        else void watchCommitment(p)
      })
      return
    }
    void watchCommitment(p)
  }, [name, owner, watchCommitment])

  // the countdown ends: check with the chain before offering `register`
  useEffect(() => {
    if (flow.kind !== "waiting") return
    const t = setTimeout(() => {
      const p = name && owner ? pendingFor(owner, name) : null
      if (p) void watchCommitment(p)
    }, Math.max(0, flow.readyAt - Date.now()))
    return () => clearTimeout(t)
  }, [flow, name, owner, watchCommitment])

  /** Commit (with the approval, and the resolver and records where the wallet batches). */
  async function start(input: StartInput) {
    setError(null)
    const report = (stage: Stage) => setFlow({ kind: "committing", stage })
    try {
      report({ what: "commit", state: "sign" })
      const c = client()
      if (!(await canHoldNames(c, input.owner))) throw new Error("This wallet can't hold ENSv2 names: it doesn't accept ERC-1155 tokens.")
      const resolver = await sharedResolver(c, input.owner)
      // a registration already under way for this name keeps its secret, so its commitment stays valid
      const was = pendingFor(input.owner, input.name)
      const same = was && was.duration === String(input.duration) && JSON.stringify(was.records) === JSON.stringify(input.records) && was.resolver.toLowerCase() === resolver.address.toLowerCase()
      const p: Pending = same
        ? { ...was, token: input.token }
        : { name: input.name, label: input.label, owner: input.owner, secret: randomSecret(), resolver: resolver.address, duration: String(input.duration), token: input.token, records: input.records, setupDone: false, startedAt: Date.now() }
      savePending(p)
      const commitment = makeCommitment(regOf(p))
      const allowance = await c.readContract({ address: input.token, abi: erc20Abi, functionName: "allowance", args: [input.owner, REGISTER.registrar] })
      const approve = allowance < input.amount ? [approveCall(input.token, input.amount)] : []
      const setupNow = p.setupDone ? [] : [setupCall(input.owner, resolver, recordWrites(p.name, p.owner, p.records))]

      const w = await wallet()
      if (await canBatch(w, input.owner, MAINNET)) {
        report({ what: "batch", state: "sign" })
        const id = await sendBatch(w, input.owner, [...approve, commitCall(commitment), ...setupNow])
        if (id) {
          report({ what: "batch", state: "mining" })
          // all or nothing: once the commitment is on chain, so are the approval and the setup
          const l = await getLimits()
          while ((await commitmentStatus(c, commitment, l)).state === "none") await sleep(3000)
          updatePending(p.owner, p.name, { setupDone: true })
          setSetup({ state: "done" })
          return await watchCommitment({ ...p, setupDone: true })
        }
      }
      // one by one: approve, commit, then the setup while the commitment ages
      if (approve.length) await send("approve", approve[0], report)
      await send("commit", commitCall(commitment), report)
      await watchCommitment(p)
      void runSetup(p)
    } catch (e) {
      setError(plain(e))
      setFlow({ kind: "idle" })
    }
  }

  /** After the wait: register. Checked against the chain first, so a failing call is never sent. */
  async function register() {
    if (!name || !owner) return
    const p = pendingFor(owner, name)
    if (!p) return
    setError(null)
    const report = (stage: Stage) => setFlow({ kind: "registering", stage })
    try {
      if (!p.setupDone) {
        await runSetup(p)
        if (!pendingFor(owner, name)?.setupDone) throw new Error("Set up the profile first, then register.")
      }
      report({ what: "register", state: "sign" })
      const c = client()
      const reg = regOf(p)
      const quote = await quoteRegistration(c, p.label, reg.duration, p.token)
      const allowance = await c.readContract({ address: p.token, abi: erc20Abi, functionName: "allowance", args: [owner, REGISTER.registrar] })
      if (allowance < quote.amount) await send("approve", approveCall(p.token, quote.amount), report)
      const call = registerCall(reg, p.token)
      // the same call, dry-run first: a commitment too new, or a name taken, shows here and costs nothing
      await c.call({ account: owner, to: call.to, data: call.data }).catch((e) => {
        throw new Error(decodeRegistrarError(e) ?? plain(e))
      })
      const hash = await send("register", call, report)
      dropPending(owner, name)
      setFlow({ kind: "done", hash })
      qc.invalidateQueries({ queryKey: ["my-names"] })
      qc.invalidateQueries({ queryKey: ["renew-info", name] })
    } catch (e) {
      setError(plain(e))
      void watchCommitment(p)
    }
  }

  /** The commitment expired before `register`: commit the same one again (nothing was paid). */
  async function recommit() {
    if (!name || !owner) return
    const p = pendingFor(owner, name)
    if (!p) return
    setError(null)
    try {
      const report = (stage: Stage) => setFlow({ kind: "committing", stage })
      await send("commit", commitCall(makeCommitment(regOf(p))), report)
      await watchCommitment(p)
      if (!p.setupDone) void runSetup(p)
    } catch (e) {
      setError(plain(e))
      setFlow({ kind: "expired" })
    }
  }

  /** Forget the registration under way (its commitment just expires). */
  function abandon() {
    if (name && owner) dropPending(owner, name)
    setFlow({ kind: "idle" })
    setSetup({ state: "idle" })
    setError(null)
  }

  const retrySetup = () => {
    const p = name && owner ? pendingFor(owner, name) : null
    if (p) void runSetup(p)
  }

  return { flow, setup, error, start, register, recommit, abandon, retrySetup, clearError: () => setError(null) }
}
