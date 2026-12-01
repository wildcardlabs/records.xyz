import { type Address, type BaseError, type Hex, type WalletClient, numberToHex } from "viem"

/**
 * Several calls as one all-or-nothing batch (EIP-5792), where the wallet can, as ens.codes does.
 * Over WalletConnect the connector answers `wallet_getCapabilities` without bringing the wallet forward.
 */

type Caps = { atomic?: { status?: string }; atomicBatch?: { supported?: boolean } }

/**
 * Whether the wallet can send calls as one batch on `chainId` right now. A wallet that could only
 * after upgrading the account (`ready`, as MetaMask says for a plain account) is left alone: the
 * upgrade would be a prompt of its own, about something other than this.
 */
export async function canBatch(wallet: WalletClient, account: Address, chainId: number): Promise<boolean> {
  try {
    const ask = wallet.request({ method: "wallet_getCapabilities", params: [account, [numberToHex(chainId)]] } as never) as Promise<Record<string, Caps>>
    const all = await Promise.race([ask, new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), 3000))])
    // listed per chain, and under 0x0 for every chain
    const caps: Caps = {}
    for (const [id, c] of Object.entries(all ?? {})) if (Number(id) === 0 || Number(id) === chainId) Object.assign(caps, c)
    return caps.atomic?.status === "supported" || caps.atomicBatch?.supported === true
  } catch {
    return false
  }
}

/** The wallet doesn't do this kind of request (as opposed to the person saying no). */
export function unsupported(err: unknown): boolean {
  // 4200 and -32601: no such method. EIP-5792: 5700 a required capability is missing, 5710 the
  // chain isn't supported, 5720 duplicate id, 5740 too many calls, 5750 the account upgrade was
  // declined, 5760 this account can't run calls as one batch.
  const codes = new Set([4200, -32601, 5700, 5710, 5720, 5740, 5750, 5760])
  return !!(err as BaseError).walk?.((e) => codes.has((e as { code?: number }).code ?? 0))
}

/** Send `calls` as one atomic batch. Null when the wallet turned it down as unsupported. */
export async function sendBatch(wallet: WalletClient, account: Address, calls: { to: Address; data: Hex }[]): Promise<string | null> {
  try {
    const { id } = await wallet.sendCalls({ account, chain: wallet.chain, calls, forceAtomic: true })
    return id
  } catch (err) {
    if (unsupported(err)) return null
    throw err
  }
}
