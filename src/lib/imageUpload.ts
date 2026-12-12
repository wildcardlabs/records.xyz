import type { Address } from "viem"
import { createSiweMessage } from "viem/siwe"

/**
 * Picture and banner uploads, straight to Namespace's metadata service (the routes its
 * @thenamespace/avatar SDK calls, without the SDK):
 *
 * 1. POST /auth/nonce with the wallet and what it's for ("avatar" or "header") gives a one-time code
 * 2. the wallet signs a sign-in message (EIP-4361) carrying that code
 * 3. POST /profile/mainnet/<name>/avatar (or /header) with the file, the message, the signature
 *    and the wallet
 *
 * The service checks the wallet owns or manages the name and keeps the picture at a fixed link
 * for it (https://avtr.cc/<name>, the banner at …/h). That link is what goes in the record.
 * Uploading again replaces the picture behind the same link.
 */

const API = "https://metadata.namespace.ninja"

export type ImageKind = "avatar" | "header"

/** the service's limits */
const MAX_BYTES: Record<ImageKind, number> = { avatar: 2 * 1024 * 1024, header: 5 * 1024 * 1024 }
const FORMATS = ["image/jpeg", "image/png", "image/gif", "image/webp"]
/** the longest side a picture is shrunk to when it is too big to send as it is */
const MAX_SIDE: Record<ImageKind, number> = { avatar: 1024, header: 2400 }

export const ACCEPT = FORMATS.join(",")

const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`

/**
 * The file as the service takes it: as picked when it fits, otherwise redrawn smaller (big phone
 * photos, HEIC). An animated GIF can't be redrawn without losing its frames, so a big one is refused.
 */
export async function fitImage(file: File, kind: ImageKind): Promise<File> {
  const max = MAX_BYTES[kind]
  if (FORMATS.includes(file.type) && file.size <= max) return file
  if (file.type === "image/gif") throw new Error(`That GIF is over ${mb(max)}. Pick a smaller one.`)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error("Can't open that file. Try a JPG or PNG.")
  }
  const scale = Math.min(1, MAX_SIDE[kind] / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.9, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality))
    if (blob && blob.size <= max) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" })
  }
  throw new Error(`That picture is over ${mb(max)}. Pick a smaller one.`)
}

/** What went wrong, in plain words, from the service's error code or message. */
function plain(code: string | undefined, msg: string, name: string): Error {
  const c = (code ?? "").toUpperCase()
  if (/reject|denied|cancel/i.test(msg)) return new Error("You cancelled in your wallet.")
  // a bare UNAUTHORIZED is its signature check, not ownership
  // the service's own ownership check said no (NOT_SUBNAME_OWNER); it misses some owners, such as a
  // DNS name's (enscodes.com), so say it's the service's view and offer the way that always works
  if (/OWNER/.test(c) || /not (the )?owner|does not own/i.test(msg)) return new Error(`The picture service doesn't see this wallet as ${name}'s owner. Paste a picture link instead.`)
  if (/UNAUTHORI[SZ]ED|FORBIDDEN/.test(c) || /not authori[sz]ed/i.test(msg)) return new Error("The picture service didn't accept this. Paste a picture link instead.")
  if (/FILE|FORMAT|TOO_LARGE/.test(c)) return new Error("That picture can't be used. Try a JPG or PNG.")
  if (/SIGNATURE|NONCE|AUTH/.test(c)) return new Error("Signature not accepted. Try again.")
  return new Error(msg.slice(0, 160) || "The upload didn't work. Try again.")
}

type Failure = { status: number; code?: string; message: string }

/** the service's error reply: { error: { code, message, details } } or { code, message } */
function failure(status: number, body: unknown): Failure {
  const b = (body ?? {}) as { code?: string; message?: string; error?: { code?: string; message?: string; details?: { code?: string; message?: string } } }
  const e = b.error
  return { status, code: e?.details?.code ?? e?.code ?? b.code, message: e?.message ?? e?.details?.message ?? b.message ?? `The upload service answered ${status}.` }
}

async function nonce(address: Address, kind: ImageKind): Promise<string> {
  let res: Response
  try {
    res = await fetch(`${API}/auth/nonce`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, scope: kind }) })
  } catch {
    throw { status: 0, message: "Couldn't reach the upload service." } satisfies Failure
  }
  const body = await res.json().catch(() => null)
  if (!res.ok || typeof body?.nonce !== "string") throw failure(res.status, body)
  return body.nonce
}

/** the upload itself; XMLHttpRequest because fetch can't report upload progress */
function send(path: string, form: FormData, onProgress: (pct: number) => void): Promise<{ avatarUrl?: string; headerUrl?: string; url?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("POST", `${API}${path}`)
    xhr.timeout = 60_000
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((e.loaded / e.total) * 100)
    xhr.onload = () => {
      let body: unknown = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body) resolve(body as { url?: string })
      else reject(failure(xhr.status, body))
    }
    const offline = () => reject({ status: 0, message: "Couldn't reach the upload service." } satisfies Failure)
    xhr.onerror = offline
    xhr.ontimeout = offline
    xhr.send(form)
  })
}

/**
 * Upload a picture (or banner) for a name and return its link for the record. `sign` is asked to
 * sign the sign-in message (the wallet's personal_sign); `onStage` follows along.
 */
export async function uploadImage(opts: {
  name: string
  kind: ImageKind
  file: File
  address: Address
  sign: (message: string) => Promise<string>
  onStage?: (stage: "sign" | "upload", progress?: number) => void
}): Promise<string> {
  const { name, kind, file, address, sign, onStage } = opts
  try {
    const message = createSiweMessage({
      domain: window.location.host,
      address,
      statement: "Authorize a metadata update",
      uri: window.location.origin,
      version: "1",
      chainId: 1,
      nonce: await nonce(address, kind),
      issuedAt: new Date(),
    })
    onStage?.("sign")
    const signature = await sign(message)
    onStage?.("upload", 0)
    const form = new FormData()
    form.append(kind, file)
    form.append("siweMessage", message)
    form.append("siweSignature", signature)
    form.append("address", address)
    const res = await send(`/profile/mainnet/${encodeURIComponent(name)}/${kind}`, form, (p) => onStage?.("upload", p))
    const url = (kind === "avatar" ? res.avatarUrl : res.headerUrl) ?? res.url
    if (!url || !/^https:\/\//i.test(url)) throw { status: 502, message: "The upload service didn't return a link. Try again." } satisfies Failure
    return url
  } catch (e) {
    const f = e as Partial<Failure> & Error
    throw plain(f.code, f.message ?? "", name)
  }
}
