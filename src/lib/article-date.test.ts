import { describe, expect, it } from "vitest"
import { formatArticleDate } from "@/lib/article-date"

describe("formatArticleDate", () => {
  it("shows the front matter's calendar day in any time zone", () => {
    expect(formatArticleDate("2026-11-27")).toBe("Nov 27, 2026")
  })
})
