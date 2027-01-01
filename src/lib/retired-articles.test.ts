import { describe, expect, it } from "vitest"
import { getLibrary } from "@/lib/library"
import { replacementFor, retiredArticles } from "@/lib/retired-articles"

describe("replacementFor", () => {
  it("leaves any slug that isn't retired alone, inherited object keys included", () => {
    expect(replacementFor("not-retired")).toBeUndefined()
    expect(replacementFor("constructor")).toBeUndefined()
  })
})

describe("the retired articles", () => {
  const slugs = new Set(getLibrary().articles.map((article) => article.slug))

  it("no longer exist, and each redirects to an article that does", () => {
    for (const [retired, replacement] of retiredArticles()) {
      expect(replacementFor(retired)).toBe(replacement)
      expect(slugs.has(retired)).toBe(false)
      expect(slugs.has(replacement)).toBe(true)
    }
  })
})
