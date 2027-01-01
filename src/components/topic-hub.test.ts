import { describe, expect, it } from "vitest"
import { topicContents } from "@/components/topic-hub"

describe("topicContents", () => {
  it("counts a topic's articles", () => {
    expect(topicContents(16)).toBe("16 articles")
  })

  it("uses the singular for one", () => {
    expect(topicContents(1)).toBe("1 article")
  })

  it("says coming soon for a topic with no articles", () => {
    expect(topicContents(0)).toBe("Coming soon")
  })
})
