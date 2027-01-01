import { describe, expect, it } from "vitest"
import { unified } from "unified"
import remarkParse from "remark-parse"
import type { Heading, Root } from "mdast"
import { articleOutline, headingSlug, remarkSections } from "@/components/article/remark-article"

function sections(markdown: string) {
  const tree: Root = unified().use(remarkParse).parse(markdown)
  remarkSections()(tree)
  return tree.children
    .filter((node): node is Heading => node.type === "heading")
    .map((node) => node.data?.hProperties as { id: string; dataSection?: string })
}

describe("headingSlug", () => {
  it("lowercases, drops punctuation and accents, and joins words with hyphens", () => {
    expect(headingSlug("What would an improvement look like?")).toBe("what-would-an-improvement-look-like")
    expect(headingSlug("Café — “quoted” `code`")).toBe("cafe-quoted-code")
  })
})

describe("remarkSections", () => {
  it("numbers ## headings and the ### headings under them", () => {
    expect(sections("## One\n\n## Two\n\n### A\n\n### B\n\n## Three")).toEqual([
      { id: "one", dataSection: "1" },
      { id: "two", dataSection: "2" },
      { id: "a", dataSection: "2.1" },
      { id: "b", dataSection: "2.2" },
      { id: "three", dataSection: "3" },
    ])
  })

  it("leaves a ### before any ## unnumbered", () => {
    expect(sections("### Early\n\n## First")).toEqual([{ id: "early" }, { id: "first", dataSection: "1" }])
  })

  it("keeps ids unique and away from the page's own ids", () => {
    expect(sections("## Notes\n\n## Notes\n\n## References").map((s) => s.id)).toEqual([
      "notes",
      "notes-2",
      "references-2",
    ])
  })

  it("uses the text of inline code and emphasis", () => {
    expect(sections("## The `figure` block *matters*")[0].id).toBe("the-figure-block-matters")
  })
})

describe("articleOutline", () => {
  it("lists ## and ### headings with the rendered ids and numbers", () => {
    expect(articleOutline("Intro\n\n## First [@ousterhout2018]\n\nText\n\n### Detail\n\n#### Too deep\n\n## Second")).toEqual([
      { id: "first", section: "1", title: "First", depth: 2 },
      { id: "detail", section: "1.1", title: "Detail", depth: 3 },
      { id: "second", section: "2", title: "Second", depth: 2 },
    ])
  })
})
