import { describe, expect, it } from "vitest"
import { NO_FILTER, filterArticles, isFiltered } from "@/lib/article-filter"
import type { ArticleSummary } from "@/lib/data"

function article(slug: string, overrides: Partial<ArticleSummary> = {}): ArticleSummary {
  return { slug, title: slug, excerpt: "", date: "2026-01-01", readTime: "1 min", tags: [], topic: "software", ...overrides }
}

const HTTP = article("example-article", { title: "How HTTP Works", tags: ["HTTP", "Web Platform"] })
const SORTS = article("sorting", { topic: "algorithms", excerpt: "Merge sort and friends", tags: ["Sorting"] })
const LOOSE = article("loose", { topic: undefined, tags: ["HTTP"] })
const ALL = [HTTP, SORTS, LOOSE]

const slugs = (articles: readonly ArticleSummary[]) => articles.map((a) => a.slug)

describe("filterArticles", () => {
  it("keeps everything with no filter", () => {
    expect(filterArticles(ALL, NO_FILTER)).toEqual(ALL)
  })

  it("narrows to one home topic", () => {
    expect(slugs(filterArticles(ALL, { ...NO_FILTER, topic: "algorithms" }))).toEqual(["sorting"])
  })

  it("matches the query against title, excerpt, and tags, ignoring case", () => {
    expect(slugs(filterArticles(ALL, { ...NO_FILTER, query: "http" }))).toEqual(["example-article", "loose"])
    expect(slugs(filterArticles(ALL, { ...NO_FILTER, query: "MERGE" }))).toEqual(["sorting"])
  })

  it("keeps articles with any selected tag", () => {
    expect(slugs(filterArticles(ALL, { ...NO_FILTER, tags: ["Sorting", "Web Platform"] }))).toEqual(["example-article", "sorting"])
  })

  it("requires every part of the filter to match", () => {
    expect(slugs(filterArticles(ALL, { query: "http", topic: "software", tags: ["HTTP"] }))).toEqual(["example-article"])
  })
})

describe("isFiltered", () => {
  it("is false only when nothing narrows the list", () => {
    expect(isFiltered(NO_FILTER)).toBe(false)
    expect(isFiltered({ ...NO_FILTER, query: "  " })).toBe(false)
    expect(isFiltered({ ...NO_FILTER, topic: "ai" })).toBe(true)
  })
})
