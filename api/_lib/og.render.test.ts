import { writeFile } from "node:fs/promises"
import { describe, it } from "vitest"
import { GET } from "../og"

const OUT = process.env.OG_OUT
describe.skipIf(!OUT)("share images (OG_OUT=dir)", () => {
  for (const q of ["page=home", "page=register", "page=renew", "page=primary", "page=stickers", "page=contract-names", "page=account", "name=vitalik.eth", "name=nick.eth&kind=renew", "name=levelupyourname.eth&kind=register", "name=🦊🦊🦊.eth", "name=averyveryverylongnamethatgoesonandon.eth", "name=nick.eth&kind=extended&until=1900000000", "name=nick.eth&kind=extended&until=2900000000", "name=zzqqxxnotreal42.eth&kind=registered", "name=safari.eth&kind=renew"]) {
    it(q, async () => {
      const res = await GET(new Request(`http://localhost/api/og?${q}`))
      await writeFile(`${OUT}/${q.replace(/[^a-z0-9]+/gi, "_")}.png`, Buffer.from(await res.arrayBuffer()))
    }, 30_000)
  }
})
