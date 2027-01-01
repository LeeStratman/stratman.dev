import { describe, expect, it } from "vitest"
import { getArticleSummaries, latestArticles } from "@/lib/data"
import type { ArticleSummary } from "@/lib/data"
import { homeTopicOf } from "@/lib/topics"

function summary(slug: string): ArticleSummary {
  return { slug, title: slug, excerpt: "", date: "2026-01-01", readTime: "1 min", tags: [], topic: undefined }
}

describe("latestArticles", () => {
  it("takes the first three articles of the newest-first collection", () => {
    const all = ["d", "c", "b", "a"].map(summary)
    expect(latestArticles(undefined, all).map((article) => article.slug)).toEqual(["d", "c", "b"])
  })

  it.each([0, 1, 2])("shows every article when only %i are published", (count) => {
    const all = ["c", "b"].slice(0, count).map(summary)
    expect(latestArticles(undefined, all)).toEqual(all)
  })

  it("reads the site's real articles by default", () => {
    expect(latestArticles()).toEqual(getArticleSummaries().slice(0, 3))
  })
})

describe("getArticleSummaries", () => {
  it("gives each article its home topic from the reading paths", () => {
    for (const article of getArticleSummaries()) {
      expect(article.topic).toBe(homeTopicOf(article.slug))
    }
  })

  it("leaves the markdown out of the summaries", () => {
    expect(getArticleSummaries().every((article) => !("content" in article))).toBe(true)
  })
})
