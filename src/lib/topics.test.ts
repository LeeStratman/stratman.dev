import { describe, expect, it } from "vitest"
import { homeTopicOf, topicArticles, topics } from "@/lib/topics"

describe("homeTopicOf", () => {
  it("names the topic whose tracks list the article", () => {
    for (const topic of topics) {
      for (const slug of topicArticles(topic)) expect(homeTopicOf(slug)).toBe(topic.slug)
    }
  })

  it("is undefined for an article no track lists", () => {
    expect(homeTopicOf("not-an-article")).toBeUndefined()
  })
})
