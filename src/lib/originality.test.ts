import { describe, expect, it } from "vitest"
import { formatReport, reviewOriginality, words } from "@/lib/originality"

const SOURCE =
  "Complexity is anything related to the structure of a software system that makes it hard to understand and modify the system. " +
  "It takes many forms, and it accumulates in small increments over time."

const NOW = new Date("2026-11-15T00:00:00Z")

function review(text: string, sources = new Map([["ousterhout2018", SOURCE]]), keys = ["ousterhout2018"]) {
  return reviewOriginality({ slug: "post", prose: [{ line: 12, text }], sourceKeys: keys }, sources, undefined, NOW)
}

describe("words", () => {
  it("lowercases, drops punctuation, and joins contractions", () => {
    expect(words("It's a System, isn’t it?")).toEqual(["its", "a", "system", "isnt", "it"])
  })
})

describe("reviewOriginality", () => {
  it("reports a long run of the source's exact wording", () => {
    const report = review("In my view, complexity is anything related to the structure of a software system that makes it hard to change.")
    expect(report.matches).toHaveLength(1)
    expect(report.matches[0]).toMatchObject({ line: 12, sourceKey: "ousterhout2018", sharedWords: 16 })
    expect(report.matches[0].articleExcerpt).toBe("complexity is anything related to the structure of a software system that makes it hard to")
  })

  it("passes the author's own wording on the same idea", () => {
    expect(review("A system is complex when its structure makes it hard to change and hard to reason about.").matches).toEqual([])
  })

  it("reports a paragraph that shares many short runs with the source", () => {
    const patchwork =
      "structure of a software system that is wide. it takes many forms and it grows. accumulates in small increments over time slowly."
    const [match] = review(patchwork, undefined, undefined).matches
    expect(match.sharedWords).toBeLessThan(8)
    expect(match.score).toBeGreaterThanOrEqual(0.3)
  })

  it("lists sources with no saved text as unchecked", () => {
    const report = review("Anything.", new Map(), ["ousterhout2018", "brooks1987"])
    expect(report.checkedSources).toEqual([])
    expect(report.uncheckedSources).toEqual(["ousterhout2018", "brooks1987"])
  })
})

describe("formatReport", () => {
  it("says when nothing could be compared", () => {
    expect(formatReport(review("Anything.", new Map(), []))).toContain("This post cites no sources, so nothing was compared.")
    expect(formatReport(review("Anything.", new Map(), ["x"]))).toContain("Save each as sources/<key>.txt")
  })

  it("shows each match with both excerpts", () => {
    const text = formatReport(review("Complexity is anything related to the structure of a software system that makes it hard."))
    expect(text).toContain("### Line 12 · ousterhout2018")
    expect(text).toContain('- Source: "complexity is anything related to the structure of a software system that makes it hard')
  })
})
