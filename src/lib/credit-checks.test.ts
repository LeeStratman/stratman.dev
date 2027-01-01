import { describe, expect, it, vi } from "vitest"
import { Atom } from "lucide-react"
import { buildLibrary } from "@/lib/articles"
import { CreditCheckError, checkCredit, reportCreditProblems } from "@/lib/credit-checks"
import { getLibrary } from "@/lib/library"
import type { CreditRule } from "@/lib/credit-checks"
import type { Topic, Track } from "@/lib/topics"
import type * as Vizzes from "@/lib/vizzes"

// Adds a figure id to test with to the ones the site's own articles use.
vi.mock("@/lib/vizzes", async (importOriginal) => {
  const { isVizId } = await importOriginal<typeof Vizzes>()
  return { isVizId: (id: string) => id === "sorting" || isVizId(id) }
})

function raw(body: string, extra = ""): string {
  return `---\ntitle: "T"\nexcerpt: "E"\ndate: "2026-01-01"\nreadTime: "1 min"\n${extra}---\n\n${body}\n`
}

const BROOKS = `
brooks1987:
  kind: article
  authors: [{ family: Brooks, given: Frederick P. }]
  year: 1987
  title: No Silver Bullet
  container: Computer
`

/**
 * Each topic gets one track ("main") listing its slugs, or the tracks given. The
 * default is one software track listing every post, so each has a home topic.
 */
function rules(
  posts: Record<string, string>,
  bibliography = BROOKS,
  tracksByTopic: Partial<Record<Topic["slug"], string[] | Track[]>> = { software: Object.keys(posts) },
): CreditRule[] {
  const topics = Object.entries(tracksByTopic).map(
    ([slug, listed]): Topic => ({
      slug: slug as Topic["slug"],
      title: slug,
      subtitle: "",
      description: "",
      tags: [],
      path: `/writing/${slug as Topic["slug"]}`,
      tracks: listed.every((item) => typeof item === "string")
        ? [{ slug: "main", title: "Main", description: "", articles: listed }]
        : listed,
      hero: { tag: "", title: "", description: "", icon: Atom },
      metaDescription: "",
    }),
  )
  const lib = buildLibrary({
    rawPosts: Object.fromEntries(Object.entries(posts).map(([slug, body]) => [`${slug}.md`, body])),
    bibliographyYaml: bibliography,
    topics,
  })
  return checkCredit(lib).map((problem) => problem.rule)
}

const CITES_BROOKS = raw("Claim [@brooks1987].")

describe("checkCredit", () => {
  it("passes a fully credited article", () => {
    expect(rules({ a: CITES_BROOKS })).toEqual([])
  })

  it("reports a citation with no bibliography entry", () => {
    expect(rules({ a: CITES_BROOKS, b: raw("Claim [@ghost2020].") })).toEqual(["unknown-source"])
  })

  it("reports an unknown further-reading key", () => {
    expect(rules({ a: raw("Claim [@brooks1987].", "furtherReading: [ghost2020]\n") })).toEqual(["unknown-source"])
  })

  it("counts further reading as using a source", () => {
    expect(rules({ a: raw("No citations.", "furtherReading: [brooks1987]\n") })).toEqual([])
  })

  it("reports a source no post uses", () => {
    expect(rules({ a: raw("No citations.") })).toEqual(["unused-source"])
  })

  it("reports a source missing the fields its kind needs", () => {
    const incomplete = "web1:\n  kind: web\n  authors: [{ family: A, given: B }]\n  year: 2020\n  title: Page\n"
    expect(rules({ a: raw("See [@web1].") }, incomplete)).toEqual(["incomplete-source"])
  })

  it("reports an uncited quotation", () => {
    expect(rules({ a: CITES_BROOKS, b: raw("> Somebody else's words.") })).toEqual(["uncited-quotation"])
  })

  it("reports a quotation over the length limit even when cited", () => {
    const long = Array.from({ length: 101 }, () => "word").join(" ")
    expect(rules({ a: raw(`> ${long} [@brooks1987]`) })).toEqual(["long-quotation"])
  })

  it("reports a figure without credit and one with an unknown viz", () => {
    const figure = (fields: string) => raw("```figure\n" + fields + "\ncaption: C\n```")
    expect(rules({ a: CITES_BROOKS, b: figure("viz: sorting") })).toEqual(["figure-without-credit"])
    expect(rules({ a: CITES_BROOKS, b: figure("viz: nope\ncredit: original") })).toEqual(["unknown-figure"])
    expect(rules({ a: CITES_BROOKS, b: figure("viz: sorting\ncredit: adapted\nsource: ghost") })).toEqual(["unknown-source"])
  })

  it("accepts a reproduced figure only with permission", () => {
    const figure = (extra: string) => raw("```figure\nimage: /f.png\nalt: A\ncaption: C\ncredit: reproduced\nsource: brooks1987\n" + extra + "```")
    expect(rules({ a: figure("") })).toEqual(["figure-without-credit", "unused-source"])
    expect(rules({ a: figure("permission: Used with permission.\n") })).toEqual([])
  })

  it("reports a link to an article that doesn't exist", () => {
    expect(rules({ a: raw("See [x](/articles/missing) [@brooks1987].") })).toEqual(["broken-link"])
  })

  it("reports a link that still uses the old /blog/ address", () => {
    expect(rules({ a: CITES_BROOKS, b: raw("See [a](/blog/a).") })).toEqual(["legacy-link"])
  })

  it("reports an article that isn't in any track", () => {
    expect(rules({ a: CITES_BROOKS, b: raw("Loose.") }, BROOKS, { software: ["a"] })).toEqual(["article-without-topic"])
  })

  it("reports unknown and repeated track slugs", () => {
    expect(rules({ a: CITES_BROOKS }, BROOKS, { software: ["a", "ghost"] })).toEqual(["path-unknown-article"])
    expect(rules({ a: CITES_BROOKS }, BROOKS, { software: ["a"], physics: ["a"] })).toEqual(["path-duplicate"])
    const track = (slug: string, articles: string[]): Track => ({ slug, title: slug, description: "", articles })
    expect(rules({ a: CITES_BROOKS }, BROOKS, { software: [track("one", ["a"]), track("two", ["a"])] })).toEqual(["path-duplicate"])
    expect(rules({ a: CITES_BROOKS }, BROOKS, { software: [track("one", ["a"]), track("one", [])] })).toEqual(["path-duplicate"])
  })
})

describe("reportCreditProblems", () => {
  const problem = { rule: "broken-link" as const, message: "Links to /articles/x.", slug: "a", line: 9 }

  it("throws every problem at once when failing", () => {
    expect(() => reportCreditProblems([problem, problem], "fail")).toThrow(CreditCheckError)
    expect(() => reportCreditProblems([problem], "fail")).toThrow(/\[broken-link\] a:9/)
  })

  it("does nothing when there are no problems", () => {
    expect(() => reportCreditProblems([], "fail")).not.toThrow()
  })
})

describe("the site's content", () => {
  it("passes every credit check", () => {
    expect(checkCredit(getLibrary())).toEqual([])
  })
})
