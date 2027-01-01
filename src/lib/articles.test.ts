import { describe, expect, it } from "vitest"
import { Atom } from "lucide-react"
import {
  buildLibrary,
  citedKeys,
  getArticleView,
  getTopicTracks,
  parseArticle,
  parseCitationGroup,
  reviewableProse,
} from "@/lib/articles"
import type { LibraryInput } from "@/lib/articles"
import type { Topic, Track } from "@/lib/topics"

function raw(body: string, extra = ""): string {
  return `---\ntitle: "T"\nexcerpt: "E"\ndate: "2026-01-01"\nreadTime: "1 min"\n${extra}---\n\n${body}\n`
}

const FRONTMATTER_LINES = 7 // "---" … "---" plus the blank line

/** A topic with one track ("main") listing `articles`, or the tracks given. */
function topic(slug: Topic["slug"], articles: string[] | Track[]): Topic {
  const tracks = articles.every((a) => typeof a === "string")
    ? [{ slug: "main", title: "Main", description: "", articles }]
    : articles
  return { slug, title: slug, subtitle: "", description: "", tags: [], path: `/writing/${slug}`, tracks, hero: { tag: "", title: "", description: "", icon: Atom }, metaDescription: "" }
}

const BIBLIOGRAPHY = `
brooks1987:
  kind: article
  authors: [{ family: Brooks, given: Frederick P. }]
  year: 1987
  title: No Silver Bullet
  container: Computer
parnas1972:
  kind: article
  authors: [{ family: Parnas, given: David L. }]
  year: 1972
  title: On the Criteria
  container: Communications of the ACM
`

function input(posts: Record<string, string>, topics: Topic[] = []): LibraryInput {
  return {
    rawPosts: Object.fromEntries(Object.entries(posts).map(([slug, body]) => [`../content/articles/${slug}.md`, body])),
    bibliographyYaml: BIBLIOGRAPHY,
    topics,
  }
}

describe("parseCitationGroup", () => {
  it("reads one key", () => {
    expect(parseCitationGroup("@brooks1987")).toEqual([{ key: "brooks1987" }])
  })

  it("reads several keys with their own locators", () => {
    expect(parseCitationGroup("@a, p. 5; @b")).toEqual([{ key: "a", locator: "p. 5" }, { key: "b" }])
  })

  it("rejects a group that isn't a citation", () => {
    expect(parseCitationGroup("@a and some text; not-a-key")).toBeUndefined()
  })
})

describe("parseArticle", () => {
  it("finds citations with the line they're on in the file", () => {
    const article = parseArticle("../content/articles/x.md", raw("First [@brooks1987].\n\nSecond [@parnas1972, p. 3]."))
    expect(article.citations).toEqual([
      { items: [{ key: "brooks1987" }], line: FRONTMATTER_LINES + 1 },
      { items: [{ key: "parnas1972", locator: "p. 3" }], line: FRONTMATTER_LINES + 3 },
    ])
  })

  it("leaves ordinary bracketed text alone", () => {
    expect(parseArticle("x.md", raw("An [aside] and an @mention.")).citations).toEqual([])
  })

  it("collects footnotes as notes", () => {
    const article = parseArticle("x.md", raw("Claim.[^a]\n\n[^a]: The *aside*."))
    expect(article.notes).toEqual([{ id: "a", markdown: "The *aside*.", line: FRONTMATTER_LINES + 3 }])
  })

  it("reads a figure with its credit and counts caption citations", () => {
    const body = "```figure\nviz: change-impact\ncaption: Equal size [@brooks1987].\ncredit: adapted\nsource: parnas1972\n```"
    const article = parseArticle("x.md", raw(body))
    expect(article.figures).toEqual([
      {
        number: 1,
        content: { viz: "change-impact" },
        caption: "Equal size [@brooks1987].",
        credit: { kind: "adapted", source: "parnas1972" },
        line: FRONTMATTER_LINES + 1,
      },
    ])
    expect(article.citations.map((c) => c.items[0].key)).toEqual(["brooks1987"])
  })

  it("marks a figure's credit missing when an adapted figure names no source", () => {
    const body = "```figure\nviz: sorting\ncaption: Sorts.\ncredit: adapted\n```"
    expect(parseArticle("x.md", raw(body)).figures[0].credit).toBeNull()
  })

  it("throws, naming the file and line, when a figure has no caption", () => {
    expect(() => parseArticle("../content/articles/x.md", raw("```figure\nviz: sorting\ncredit: original\n```"))).toThrow(
      /x\.md, figure at line 8: needs a "caption"/,
    )
  })

  it("finds block quotes and whether they're cited", () => {
    const article = parseArticle("x.md", raw("> Quoted words here. [@brooks1987]\n\n> Uncited words."))
    expect(article.quotations).toEqual([
      { kind: "block", words: 3, cited: true, line: FRONTMATTER_LINES + 1 },
      { kind: "block", words: 2, cited: false, line: FRONTMATTER_LINES + 3 },
    ])
  })

  it("flags long inline quotes and accepts a citation after them", () => {
    const quote = '"one two three four five six seven eight"'
    const article = parseArticle("x.md", raw(`He said ${quote}.\n\nShe said ${quote} [@brooks1987].`))
    expect(article.quotations.map((q) => q.cited)).toEqual([false, true])
  })

  it("ignores short scare quotes and quoted questions", () => {
    const article = parseArticle("x.md", raw('It\'s "simple". Ask "how many things does this braid together in the end?" first.'))
    expect(article.quotations).toEqual([])
  })

  it("doesn't count inline quotes inside a block quote twice", () => {
    const article = parseArticle("x.md", raw('> He said "one two three four five six seven eight". [@brooks1987]'))
    expect(article.quotations).toHaveLength(1)
  })

  it("finds links to other articles in either relative or absolute form", () => {
    const article = parseArticle(
      "x.md",
      raw("[a](/articles/alpha) [b](https://writing.stratman.dev/articles/beta#x) [c](https://example.com/articles/no)"),
    )
    expect(article.links.map((l) => [l.slug, l.legacy])).toEqual([
      ["alpha", false],
      ["beta", false],
    ])
  })

  it("marks links written with the old /blog/ address", () => {
    const article = parseArticle("x.md", raw("[a](/blog/alpha) [b](https://writing.stratman.dev/blog/beta)"))
    expect(article.links.map((l) => [l.slug, l.legacy])).toEqual([
      ["alpha", true],
      ["beta", true],
    ])
  })

  it("falls back to the excerpt for the abstract", () => {
    expect(parseArticle("x.md", raw("Body")).abstract).toBe("E")
    expect(parseArticle("x.md", raw("Body", 'abstract: "A"\n')).abstract).toBe("A")
  })
})

describe("citedKeys", () => {
  it("orders sources by first use, figure sources included", () => {
    const body = "One [@parnas1972].\n\n```figure\nviz: sorting\ncaption: C\ncredit: adapted\nsource: brooks1987\n```\n\nAgain [@parnas1972]."
    expect(citedKeys(parseArticle("x.md", raw(body)))).toEqual(["parnas1972", "brooks1987"])
  })
})

describe("buildLibrary and getArticleView", () => {
  const lib = buildLibrary(
    input(
      {
        first: raw("Start [@parnas1972; @brooks1987]."),
        second: raw("Builds on [first](/articles/first) [@brooks1987]."),
        loose: raw("Not in a path."),
      },
      [topic("software", ["first", "second", "missing"])],
    ),
  )

  it("numbers references in order of first citation", () => {
    const view = getArticleView("first", lib)!
    expect(view.references.map((r) => [r.number, r.source.key])).toEqual([
      [1, "parnas1972"],
      [2, "brooks1987"],
    ])
  })

  it("records which articles link to which", () => {
    expect(getArticleView("first", lib)!.linkedFrom.map((p) => p.slug)).toEqual(["second"])
    expect(getArticleView("second", lib)!.linkPreviews.first.title).toBe("T")
  })

  it("places an article in its track, skipping listed slugs with no post", () => {
    expect(getArticleView("second", lib)!.position).toMatchObject({
      topic: "software",
      track: "main",
      trackTitle: "Main",
      part: 2,
      of: 2,
      previous: { slug: "first", part: 1 },
    })
    expect(getArticleView("loose", lib)!.position).toBeUndefined()
    expect(lib.tracks[0].listed).toEqual(["first", "second", "missing"])
  })

  it("returns nothing for an unknown slug", () => {
    expect(getArticleView("nope", lib)).toBeUndefined()
  })
})

describe("tracks", () => {
  const lib = buildLibrary(
    input({ a: raw("A."), b: raw("B."), c: raw("C.") }, [
      topic("software", [
        { slug: "series", title: "Series", description: "One.", articles: ["a", "b"] },
        { slug: "essays", title: "Essays", description: "Two.", articles: ["c"] },
      ]),
    ]),
  )

  it("numbers each track on its own and links neighbors only within it", () => {
    expect(getArticleView("b", lib)!.position).toMatchObject({ track: "series", part: 2, of: 2, previous: { slug: "a" } })
    expect(getArticleView("b", lib)!.position?.next).toBeUndefined()
    expect(getArticleView("c", lib)!.position).toMatchObject({ track: "essays", trackTitle: "Essays", part: 1, of: 1 })
  })

  it("lists a topic's tracks in order", () => {
    expect(getTopicTracks("software", lib).map((track) => [track.track, track.entries.map((e) => e.slug)])).toEqual([
      ["series", ["a", "b"]],
      ["essays", ["c"]],
    ])
    expect(getTopicTracks("physics", lib)).toEqual([])
  })
})

describe("reviewableProse", () => {
  it("drops code, figures, cited quotes, and citation markers", () => {
    const content = [
      "Own words [@brooks1987].",
      "",
      "> Their words. [@brooks1987]",
      "",
      '"one two three four five six seven eight" [@brooks1987] then mine.',
      "",
      "```ts\nconst code = 1\n```",
    ].join("\n")
    expect(reviewableProse({ content }).map((p) => p.text)).toEqual(["Own words .", "then mine."])
  })

  it("keeps uncited quotes so the review can catch them", () => {
    const content = '"one two three four five six seven eight" said nobody.'
    expect(reviewableProse({ content })[0].text).toContain("one two")
  })
})
