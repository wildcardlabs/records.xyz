import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { inject, metaFor } from "./_lib/meta.js"

/**
 * Every page of the app is the same index.html; this puts the page's own title, description,
 * canonical address and share image into its head, so search engines and link previews (which
 * don't run the app) see what the page is about. vercel.json sends every address that isn't a
 * file here; `/` itself is the static index.html, which already carries the home page's tags.
 */

let template: string | undefined

async function load(request: Request, origin: string): Promise<string> {
  if (template) return template
  try {
    // bundled with the function (vercel.json includeFiles)
    template = await readFile(join(process.cwd(), "dist", "index.html"), "utf8")
  } catch {
    // otherwise the deployment's own copy; the visitor's cookies get it past preview protection
    const res = await fetch(`${origin}/index.html`, { headers: { cookie: request.headers.get("cookie") ?? "" } })
    if (!res.ok) throw new Error(`index.html: ${res.status}`)
    const html = await res.text()
    if (html.includes("<!-- page-meta -->")) template = html
    return html
  }
  return template
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const host = request.headers.get("x-forwarded-host") ?? url.host
  const proto = request.headers.get("x-forwarded-proto") ?? "https"
  const origin = `${proto}://${host}`
  // vercel.json passes the address that was asked for
  const path = `/${url.searchParams.get("path") ?? ""}`
  const html = await load(request, origin)
  // the rest of the query is the page's own (a share link's ?share=…)
  const rest = new URLSearchParams(url.searchParams)
  rest.delete("path")
  const meta = metaFor(path, rest.toString())
  return new Response(inject(html, meta, origin), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // the CDN keeps each page's copy until the next deploy; browsers always ask again
      "cache-control": "public, max-age=0, must-revalidate",
      "cdn-cache-control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  })
}

/** link checkers and some crawlers ask with HEAD first: the same answer, without the body */
export async function HEAD(request: Request): Promise<Response> {
  const res = await GET(request)
  return new Response(null, { status: res.status, headers: res.headers })
}
