import { describe, expect, it } from "vitest"
import { groupByTrack } from "@/lib/article-groups"
import type { ArticleSummary } from "@/lib/data"
import type { Topic } from "@/lib/topics"

function article(slug: string): ArticleSummary {
  return { slug, title: slug, excerpt: "", date: "2026-01-01", readTime: "1 min", tags: [], topic: "software" }
}

function topic(slug: Topic["slug"], tracks: Record<string, string[]>): Topic {
  return {
    slug,
    title: slug,
    subtitle: "",
    description: "",
    tags: [],
    path: `/writing/${slug}`,
    tracks: Object.entries(tracks).map(([track, articles]) => ({ slug: track, title: track, description: "", articles })),
    hero: { tag: "", title: "", description: "", icon: (() => null) as never },
    metaDescription: "",
  }
}

const TOPICS = [
  topic("software", { series: ["one", "two", "three"], essays: ["essay"] }),
  topic("physics", { waves: ["wave"] }),
]

const names = (groups: ReturnType<typeof groupByTrack>) =>
  groups.tracks.map((group) => [group.track.slug, group.entries.map((entry) => entry.article.slug)])

describe("groupByTrack", () => {
  it("lists tracks in topic order, each in reading order whatever order the articles came in", () => {
    const groups = groupByTrack(["wave", "three", "essay", "one", "two"].map(article), TOPICS)
    expect(names(groups)).toEqual([
      ["series", ["one", "two", "three"]],
      ["essays", ["essay"]],
      ["waves", ["wave"]],
    ])
  })

  it("leaves out tracks with none of the articles", () => {
    expect(names(groupByTrack([article("wave")], TOPICS))).toEqual([["waves", ["wave"]]])
  })

  it("numbers parts across the whole track, so a filtered list keeps them", () => {
    const [series] = groupByTrack([article("three")], TOPICS).tracks
    expect(series.entries).toEqual([{ article: article("three"), part: 3, of: 3 }])
  })

  it("keeps articles no track lists apart", () => {
    const groups = groupByTrack([article("one"), article("stray")], TOPICS)
    expect(groups.other.map((a) => a.slug)).toEqual(["stray"])
  })
})
