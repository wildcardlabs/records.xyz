import { describe, expect, it } from "vitest"
import { HEAD as ogHead } from "../og"

describe("HEAD", () => {
  it("the share image answers HEAD with the image's headers and no body", async () => {
    const res = await ogHead(new Request("http://localhost/api/og?page=home", { method: "HEAD" }))
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    expect(await res.text()).toBe("")
  }, 30_000)
})
