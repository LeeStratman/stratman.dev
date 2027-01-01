import { describe, expect, it } from "vitest"
import { missingFields, parseBibliography } from "@/lib/bibliography"

const BROOKS = `
brooks1987:
  kind: article
  authors: [{ family: Brooks, given: Frederick P. }]
  year: 1987
  title: No Silver Bullet
  container: Computer
  volume: 20
  pages: 10–19
`

describe("parseBibliography", () => {
  it("reads sources keyed by their key, keeping numeric fields as text", () => {
    const source = parseBibliography(BROOKS).get("brooks1987")
    expect(source).toMatchObject({ key: "brooks1987", kind: "article", year: 1987, volume: "20", pages: "10–19" })
  })

  it("treats an empty or comment-only file as no sources", () => {
    expect(parseBibliography("# nothing yet\n").size).toBe(0)
  })

  it("names the key of an invalid source", () => {
    expect(() => parseBibliography("bad:\n  kind: article\n  title: T\n")).toThrow(/source "bad" is invalid/)
  })

  it("rejects keys a citation couldn't refer to", () => {
    expect(() => parseBibliography(BROOKS.replace("brooks1987:", '"brooks 1987":'))).toThrow(/may only use/)
  })
})

describe("missingFields", () => {
  it("lists what a web source needs", () => {
    const [web] = parseBibliography("w:\n  kind: web\n  authors: [{ family: A, given: B }]\n  year: 2020\n  title: T\n  url: https://x\n").values()
    expect(missingFields(web)).toEqual(["accessed"])
  })
})
